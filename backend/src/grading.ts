import {day,equal,fail,now,shape,sign,stmt} from './core.ts'
import type {Env,Row,Student} from './core.ts'
import {allAcceptedTerms,checkFitbEquivalence,coachLifeQuest,coachWrongAnswer,safeRetryHint} from './ai.ts'
import {containsForbiddenAnswer,lessonAcceptedTerms,safeFoundationText} from './answer-guard.ts'
import {getGameState,isSoftLaunchNoLossWeek,levenshtein1,streakBonusPct,streakMultiplier} from './game.ts'
import {guard,issue,item,material,shuffleSeed} from './lessons.ts'
import {isFitbEligible,isSecondarySubject,modeFor} from './schedule.ts'
import {norm} from './json.ts'

/** Only typing differences: full-width forms, pinyin tone marks, spaces, apostrophes/hyphens, end punctuation. */
const foldChinese=(v:string)=>v.normalize('NFKD').replace(/[\u0300-\u036f\s'’\-]+/g,'').replace(/[。.!！]+$/,'').toLowerCase()

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
// P0-B (R4/R5): receipts stored by older code may hold unchecked retry content or a foundation card that
// names an answer. Replays rebuild the retry item through item() (the single gate, incl. locked-FITB option
// stripping) and re-check the foundation card against every answer in the lesson.
async function safeReceipt(env:Env,studentId:string,raw:unknown):Promise<Row>{
  const receipt=JSON.parse(String(raw)) as Row
  const next=receipt?.next as Row|undefined
  if(next?.kind==='foundation'){
    const row=typeof receipt.instanceId==='string'
      ?await stmt(env.DB,'SELECT l.private_json FROM question_instances i JOIN lesson_versions l USING(lesson_id,version) WHERE i.instance_id=? AND i.student_id=?',receipt.instanceId,studentId).first<Row>()
      :null
    const terms=row?lessonAcceptedTerms(JSON.parse(String(row.private_json))):[]
    const after=Object.values(THIRD_MISS_AFTER).includes(next.after)?{after:next.after}:{}
    const {after:_a,...rest}=next
    receipt.next={...rest,text:row?safeFoundationText(next.text,terms):safeFoundationText('',[]),...after}
    return receipt
  }
  const ri=next?.kind==='retry'?next.item:null
  if(!ri || typeof ri.instanceId!=='string') return receipt
  const row=await stmt(env.DB,'SELECT i.*,l.public_json,l.private_json,COALESCE(m.mode,pm.mode) locked_mode FROM question_instances i JOIN lesson_versions l USING(lesson_id,version) LEFT JOIN instance_modes m ON m.instance_id=i.instance_id LEFT JOIN instance_modes pm ON pm.instance_id=i.previous_instance_id WHERE i.instance_id=? AND i.student_id=?',ri.instanceId,studentId).first<Row>()
  if(!row){
    const {prompt:_p,...rest}=ri
    receipt.next={...next,item:{...rest,prompt:{kind:ri.prompt?.kind,text:ri.prompt?.text},hint:ri.hint?safeRetryHint('',[]):ri.hint,preStep:'',lesson:{...(ri.lesson??{}),widgets:[]}}}
    return receipt
  }
  const rebuilt=item(row,typeof ri.hint==='string'?ri.hint:null,await shuffleSeed(env.ATTEMPT_SECRET,row.instance_id),row.locked_mode)
  receipt.next={...next,item:rebuilt}
  return receipt
}

// R19: the two fixed closing lines after a third miss (no answer can be in them; they are never re-checked word by word).
export const THIRD_MISS_AFTER={
  laterToday:'Let\u2019s keep going with the next question. This one will come back later today for another try.',
  anotherDay:'We will try this question again on another day. Let\u2019s keep going with the next one.'
} as const
/** R19: the explanation after a third miss: the matching rescue tip and the lesson card, each checked against every answer. */
export function thirdMissText(rules:Row,key:Row,variant:Row|null,value:string):string{
  const lessonTerms=lessonAcceptedTerms(rules)
  const match=(variant?.misconceptions??key.rescueCards).find((c:Row)=>c.match.some((x:string)=>norm(x)===value))
  const card=key.rescueCards.find((c:Row)=>c.misconceptionId===(match?.misconceptionId??'default'))
  const tip=typeof card?.hint==='string' && card.hint.trim() && !containsForbiddenAnswer(card.hint,lessonTerms)?card.hint.trim():''
  const raw=rules.prerequisite?.foundationCard
  const base=typeof raw==='string' && raw.trim() && !containsForbiddenAnswer(raw,lessonTerms)?raw.trim():''
  return safeFoundationText([tip,base].filter(Boolean).join('\n\n'),lessonTerms)
}
export async function submit(env:Env,s:Student,b:Row,t=now()){
  const {DB:db}=env,id=s.student_id
  shape(b,'attemptId instanceId answer')
  const {attemptId,instanceId,answer}=b
  if(typeof attemptId!=='string'||!uuid.test(attemptId)||typeof instanceId!=='string'||typeof answer!=='string') fail(400,'INVALID_REQUEST')
  const hash=await sign(env.ATTEMPT_SECRET,JSON.stringify([id,instanceId,answer]))
  const old=await stmt(db,'SELECT * FROM attempts WHERE attempt_id=?',attemptId).first<Row>()
  if(old){
    if(old.student_id!==id || !equal(old.request_hash,hash)) fail(409,'ATTEMPT_CONFLICT')
    await stmt(db,"INSERT INTO integrity_signals VALUES(?,?,?,'replay',?) ON CONFLICT DO NOTHING",'replay-'+attemptId,id,instanceId,t).run().catch(()=>{})
    return safeReceipt(env,id,old.acknowledged_json)
  }
  const row=await stmt(db,'SELECT i.*,l.public_json,l.private_json,l.retired_at,a.attempt_id FROM question_instances i JOIN lesson_versions l USING(lesson_id,version) LEFT JOIN attempts a USING(instance_id) WHERE i.instance_id=? AND i.student_id=?',instanceId,id).first<Row>()
  if(!row) fail(404,'NOT_FOUND')
  if(row.attempt_id) {
    if(row.attempt_id===attemptId){
      const committed=await stmt(db,'SELECT request_hash,acknowledged_json FROM attempts WHERE attempt_id=? AND student_id=?',attemptId,id).first<Row>()
      if(committed && equal(committed.request_hash,hash)) return safeReceipt(env,id,committed.acknowledged_json)
      fail(409,'ATTEMPT_CONFLICT')
    }
    fail(409,'INSTANCE_USED')
  }
  if(row.closed_at!==null || row.expires_at<=t || row.retired_at!==null) fail(410,'INSTANCE_EXPIRED')
  const {rules,base,key,variant}=material(row)
  const {cycle,review_day:review,skill_id:skillId}=row
  const prompt=variant?.prompt??base.prompt, value=norm(answer)
  const isReflection=prompt.kind==='reflection'
  if(cycle===0 && base.role==='diagnostic' && !isReflection){
    const passedTb=await stmt(db,"SELECT 1 FROM reading_teachbacks WHERE student_id=? AND lesson_id=? AND verdict='pass' LIMIT 1",id,String(row.lesson_id)).first<Row>()
    if(!passedTb) fail(409,'TEACHBACK_REQUIRED')
  }

  const pub=JSON.parse(String(row.public_json)) as Row
  const modeRow=await stmt(db,'SELECT mode,typo_used FROM instance_modes WHERE instance_id=?',instanceId).first<Row>()
    ?? (row.previous_instance_id?await stmt(db,'SELECT mode,0 AS typo_used FROM instance_modes WHERE instance_id=?',row.previous_instance_id).first<Row>():null)
  let lockedMode:('fitb'|'mtpc'|null)=modeFor(prompt,modeRow?.mode)
  let autoLockNeeded=false

  if(!isReflection && !lockedMode){
    const secondary=isSecondarySubject(String(pub.subject??''))
    const fitbOk=isFitbEligible(prompt)
    if(!secondary && prompt.kind==='choice' && fitbOk && cycle===0){
      fail(409,'MODE_NOT_LOCKED')
    }
    lockedMode=prompt.kind==='choice'?'mtpc':'fitb'
    autoLockNeeded=true
  }

  if(!value || [...answer].length>500 || (isReflection && [...value].length<3) || (prompt.kind==='choice' && lockedMode!=='fitb' && !prompt.options.some((o:string)=>norm(o)===value))) fail(422,'INVALID_ANSWER')
  if((variant?.variantId??null)!==row.variant_id || (base.role==='retention')!==!!review) fail(410,'INSTANCE_EXPIRED')
  if(review && !cycle){
    const due=await stmt(db,'SELECT * FROM review_schedule WHERE student_id=? AND skill_id=? AND completed_at IS NULL ORDER BY due_at LIMIT 1',id,skillId).first<Row>()
    if(!due || due.day_offset!==review || due.due_at>t) fail(410,'INSTANCE_EXPIRED')
  }

  const acceptedStrings:string[]=(variant??key).acceptedAnswers.flatMap((a:string|Row)=>
    typeof a==='string'?[a]:a.reviewed===true?[a.simplified,a.traditional]:[])
  let correct:boolean=isReflection?true:acceptedStrings.some(x=>norm(x).toLowerCase()===value.toLowerCase())
  // R21: a typed Chinese answer is not marked wrong for tone marks, spacing or a full stop (shí sān = shi san = shisan).
  if(!correct && !isReflection && lockedMode==='fitb' && String(pub.language??'').startsWith('zh')){
    const typed=foldChinese(value)
    correct=!!typed && acceptedStrings.some(x=>foldChinese(x)===typed)
  }
  let spotOn=false, coachFeedback='', spotOnTip=''

  // Sat-Sun Life Quest: live Gemini coaching loop before awarding XP (+25 pass / +38 spot-on +50%)
  if(isReflection){
    const prevCoach=await stmt(db,"SELECT COUNT(*) AS n FROM integrity_signals WHERE student_id=? AND instance_id=? AND signal_code='lq_coach'",id,instanceId).first<Row>()
    const coachingAttempt=Number(prevCoach?.n)||0
    const lq=await coachLifeQuest(env,{
      yearLevel:s.year_level,
      question:String(prompt.text??''),
      clarification:typeof prompt.clarification==='string'?prompt.clarification:undefined,
      answer:answer.trim(),
      coachingAttempt
    })
    if(lq.verdict==='coach'){
      await stmt(db,'INSERT INTO integrity_signals VALUES(?,?,?,?,?)','lqc-'+crypto.randomUUID(),id,instanceId,'lq_coach',t).run()
      return {
        acknowledged:true,attemptId,instanceId,submittedAt:t,correct:false,xpDelta:0,
        reflection:true,reflectionCoaching:true,
        next:{kind:'coach',text:lq.feedback}
      }
    }
    spotOn=lq.verdict==='spot_on'
    coachFeedback=lq.feedback
    spotOnTip=lq.spotOnTip
  }

  // FITB 1-character typo grace (once per question instance, 0 XP lost)
  if(lockedMode==='fitb' && !isReflection && !correct && Number(modeRow?.typo_used||0)===0){
    const nearMiss=acceptedStrings.some(x=>levenshtein1(value,norm(x)))
    if(nearMiss){
      await stmt(db,'INSERT INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,1,?) ON CONFLICT(instance_id) DO UPDATE SET typo_used=1',instanceId,id,'fitb',t).run()
      return {
        acknowledged:true,attemptId,instanceId,submittedAt:t,correct:false,xpDelta:0,
        typoWarning:true,mode:'fitb',
        next:{kind:'typo',text:'Almost! Check your spelling — 0 XP lost. Try typing it carefully.'}
      }
    }
  }

  // Mon-Fri FITB semantic equivalence check via Gemini (prevents unfair -10 XP on valid equivalent answers)
  if(lockedMode==='fitb' && !isReflection && !correct && env.GEMINI_API_KEY){
    const eq=await checkFitbEquivalence(env,{
      yearLevel:s.year_level,subject:String(pub.subject??''),language:String(pub.language??'en'),
      question:String(prompt.text??''),acceptedAnswers:acceptedStrings,studentAnswer:answer.trim()
    })
    if(eq) correct=true
  }

  const independent=correct && cycle===0
  // Prevent infinite XP farming on transfer/retry loops: check ANY prior positive xp_ledger payout for this question/review_day.
  const paid=!!(await stmt(db,`SELECT 1 FROM xp_ledger l
    JOIN attempts a USING(attempt_id,student_id)
    JOIN question_instances i USING(instance_id,student_id)
    WHERE l.student_id=? AND i.skill_id=? AND i.question_id=? AND i.review_day IS ? AND l.delta>0
    LIMIT 1`,id,skillId,row.question_id,review).first())

  let xpDelta=0, ledgerDelta=0, adjDelta=0, streakOut:number|undefined, streakBonusOut:number|undefined
  const actions:D1PreparedStatement[]=[guard(db,s,instanceId),stmt(db,'UPDATE question_instances SET closed_at=? WHERE instance_id=?',t,instanceId)]
  if(autoLockNeeded && lockedMode){
    actions.push(stmt(db,'INSERT OR IGNORE INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,0,?)',instanceId,id,lockedMode,t))
  }

  // Saved as typed by the older rule, but answered from its list: keep the record in step with how it was scored.
  if(lockedMode==='mtpc' && modeRow?.mode==='fitb'){
    actions.push(stmt(db,"UPDATE instance_modes SET mode='mtpc' WHERE instance_id=?",instanceId))
  }

  const noLoss=isSoftLaunchNoLossWeek(t)
  if(!isReflection && lockedMode){
    const gs=await getGameState(db,id,t)
    let nextStreak=gs.streak
    let nextBest=gs.bestStreak
    if(cycle===0 && correct){
      nextStreak=gs.streak+1
      nextBest=Math.max(nextBest,nextStreak)
      const baseXp=lockedMode==='fitb'?40:20
      const mult=streakMultiplier(nextStreak)
      ledgerDelta=!paid?Math.round(baseXp*mult):0
      xpDelta=ledgerDelta
      streakBonusOut=streakBonusPct(nextStreak)
    }else if(cycle===0 && !correct){
      nextStreak=0
      adjDelta=noLoss?0:(lockedMode==='fitb'?-10:-5)
      xpDelta=adjDelta
      streakBonusOut=0
    }else if(cycle===1 && correct){
      nextStreak=0
      ledgerDelta=!paid?(lockedMode==='fitb'?25:10):0
      xpDelta=ledgerDelta
      streakBonusOut=0
    }else if(cycle===1 && !correct){
      nextStreak=0
      adjDelta=noLoss?0:(lockedMode==='fitb'?-15:-10)
      xpDelta=adjDelta
      streakBonusOut=0
    }else{
      nextStreak=0
      streakBonusOut=0
    }
    streakOut=nextStreak
    actions.push(stmt(db,`INSERT INTO student_game_state(student_id,streak,best_streak,fraud_warn_week,fraud_warnings_used,updated_at)
      VALUES(?,?,?,?,?,?) ON CONFLICT(student_id) DO UPDATE SET streak=excluded.streak,best_streak=excluded.best_streak,updated_at=excluded.updated_at`,
      id,nextStreak,nextBest,gs.fraudWarnWeek,gs.fraudWarningsUsed,t))
    if(adjDelta<0){
      actions.push(stmt(db,'INSERT INTO xp_adjustments VALUES(?,?,?,?,?,?)',
        'wpen-'+attemptId,id,adjDelta,`Wrong answer (${lockedMode.toUpperCase()} try ${cycle+1}: ${row.lesson_id}/${row.question_id})`,'wrong_penalty',t))
    }
  }else{
    const baseXp=spotOn?Math.ceil((rules.mastery.xpPerIndependentCorrect||25)*1.5):(rules.mastery.xpPerIndependentCorrect||25)
    ledgerDelta=independent && !paid?baseXp:0
    xpDelta=ledgerDelta
  }

  const curMasteryRow=await stmt(db,'SELECT state FROM skill_mastery WHERE student_id=? AND skill_id=?',id,skillId).first<Row>()
  const curState=String(curMasteryRow?.state??'new')
  const transfer=independent && base.role==='transfer'
  let mastery='learning'
  if(!independent) mastery=review || (!correct && cycle===2)?'needs_review':'guided'
  else if(review) mastery=review===14?'mastered':'retained'
  else if(transfer) mastery='provisional'
  else if(['provisional','retained','mastered'].includes(curState)) mastery=curState

  let next:Row={kind:'daily'}
  if(!correct && cycle<2){
    const match=(variant?.misconceptions??key.rescueCards).find((c:Row)=>c.match.some((x:string)=>norm(x)===value))
    const card=key.rescueCards.find((c:Row)=>c.misconceptionId===(match?.misconceptionId??'default'))
    const retry=issue(db,id,row,key,t,review,row)
    actions.push(retry.insert)
    actions.push(stmt(db,'INSERT OR IGNORE INTO quiz_locks(instance_id,student_id,locked_at) VALUES(?,?,?)',retry.row.instance_id,id,t))
    // The retry keeps the mode of the first try, unless its own question needs its list.
    const retryMode=modeFor(key.retryVariants[cycle].prompt,lockedMode)
    if(retryMode){
      actions.push(stmt(db,'INSERT OR IGNORE INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,0,?)',retry.row.instance_id,id,retryMode,t))
    }
    // P0-B: every retry path (Gemini, static/no-key, later cycles, reflection) passes through safeRetryHint
    // against ALL accepted answers for this question (base + every retry variant).
    const forbiddenAnswers=[...new Set([...acceptedStrings,...allAcceptedTerms(key)])]
    const coachedHint=(cycle===0 && !isReflection && env.GEMINI_API_KEY)
      ?await coachWrongAnswer(env,{yearLevel:s.year_level,subject:String(pub.subject??''),language:String(pub.language??'en'),question:String(prompt.text??''),studentAnswer:answer.trim(),defaultHint:String(card?.hint??''),acceptedAnswers:forbiddenAnswers})
      :safeRetryHint(card?.hint,forbiddenAnswers)
    const retryItem=item(retry.row,coachedHint,await shuffleSeed(env.ATTEMPT_SECRET,retry.row.instance_id),retryMode)
    if(base.role==='diagnostic' && !isReflection){
      retryItem.preStep=''
      retryItem.lesson={...retryItem.lesson,widgets:[]}
    }
    next={kind:'retry',item:retryItem}
  } else if(!correct){
    const p=rules.prerequisite
    if(p.lessonId) next={kind:'prerequisite',lessonId:p.lessonId,version:p.version}
    else{
      // R18/R19: after the last retry the lesson goes on. The explanation (this question's own rescue tip plus the
      // lesson's summary card) is checked against every answer of the lesson; the fixed closing line is added AFTER
      // that check as its own field, so a short answer like "s" or "1" can no longer wipe out the explanation.
      let after=''
      if(!review){
        const dayStart=Date.parse(day(t)+'T00:00:00Z')/1000-28800
        const before=await stmt(db,`SELECT COUNT(*) AS n FROM attempts a JOIN question_instances i USING(instance_id)
          WHERE a.student_id=? AND i.skill_id=? AND i.question_id=? AND i.cycle=2 AND i.review_day IS NULL AND a.correct=0 AND a.submitted_at>=?`,
          id,skillId,row.question_id,dayStart).first<Row>()
        after=Number(before?.n)?THIRD_MISS_AFTER.anotherDay:THIRD_MISS_AFTER.laterToday
      }
      next={kind:'foundation',text:thirdMissText(rules,key,variant,value),...(after?{after}:{})}
    }
  }

  const receipt={
    acknowledged:true,attemptId,instanceId,submittedAt:t,correct,xpDelta,skillId,mastery,next,
    submittedAnswer:answer.trim(),
    ...(isReflection?{reflection:true,spotOn,coachFeedback,spotOnTip}:{}),
    ...(lockedMode?{mode:lockedMode,streak:streakOut,streakBonusPct:streakBonusOut,softLaunchNoLoss:noLoss}:{})
  }
  actions.push(
    stmt(db,'INSERT INTO attempts VALUES(?,?,?,?,?,?,?)',attemptId,id,instanceId,hash,+correct,JSON.stringify(receipt),t),
    stmt(db,'INSERT INTO xp_ledger VALUES(?,?,?,?)',attemptId,id,ledgerDelta,t),
    stmt(db,'INSERT INTO skill_mastery VALUES(?,?,?,?) ON CONFLICT(student_id,skill_id) DO UPDATE SET state=excluded.state,updated_at=excluded.updated_at',id,skillId,mastery,t)
  )
  if(t-row.issued_at<2) actions.push(stmt(db,"INSERT INTO integrity_signals VALUES(?,?,?,'fast',?)",crypto.randomUUID(),id,instanceId,t))
  if(transfer || (review && !correct)){
    actions.push(stmt(db,'DELETE FROM review_schedule WHERE student_id=? AND skill_id=? AND completed_at IS NULL',id,skillId))
  }
  if(transfer) for(const d of rules.mastery.reviewDays){
    actions.push(stmt(db,'INSERT OR REPLACE INTO review_schedule VALUES(?,?,?,?,?,NULL)',id,skillId,t,d,t+d*86400))
  }
  if(independent && review) actions.push(stmt(db,'UPDATE review_schedule SET completed_at=? WHERE student_id=? AND skill_id=? AND day_offset=?',t,id,skillId,review))
  const archiveRow=isReflection
    ?[attemptId,id,t,row.lesson_id,row.version,row.question_id,cycle,correct,xpDelta,answer.trim()]
    :[attemptId,id,t,row.lesson_id,row.version,row.question_id,cycle,correct,xpDelta]
  actions.push(
    stmt(db,`INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at)
      SELECT ?,'Parent Tracker 2027',json_array(?,?,?,?,MAX(0,COALESCE((SELECT SUM(delta) FROM xp_ledger WHERE student_id=?),0)+COALESCE((SELECT SUM(delta) FROM xp_adjustments WHERE student_id=?),0)),COALESCE((SELECT MIN(due_at) FROM review_schedule WHERE student_id=? AND skill_id=? AND completed_at IS NULL),'')),?`,
      attemptId,id,t,skillId,mastery,id,id,id,skillId,t),
    stmt(db,"INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at) VALUES(?,'Attempt Archive 2027',?,?)",attemptId,JSON.stringify(archiveRow),t)
  )
  await db.batch(actions)
  return receipt
}
