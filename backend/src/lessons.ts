import {day,fail,now,sign,stmt} from './core.ts'
import type {Env,Row,Student} from './core.ts'
import {ensureMilestones,getGameState,getLessonMtpcStats,getTotalXp,isFreshStartWeek,isSoftLaunchNoLossWeek,streakBonusPct,xpRules} from './game.ts'
import {isSecondarySubject,modeFor,subjectPriority,todaySchedule} from './schedule.ts'
import {allAcceptedTerms,containsForbiddenAnswer,safeRetryHint} from './answer-guard.ts'

export const shuffleSeed=(secret:string,instanceId:string)=>sign(secret,'shuffle:'+instanceId)

export const active = "published_at<=? AND retired_at IS NULL AND json_extract(public_json,'$.yearLevel')=?"
export function guard(db:D1Database,s:Student,instance?:string){
  // A stale revision or missing open row must abort the entire D1 batch.
  return stmt(db,`UPDATE students SET revision=CASE WHEN revision=? AND active=1
    AND (? IS NULL OR EXISTS(SELECT 1 FROM question_instances WHERE student_id=? AND instance_id=? AND closed_at IS NULL))
    THEN revision+1 ELSE -1 END WHERE student_id=?`,s.revision,instance??null,s.student_id,instance??null,s.student_id)
}
export function issue(db:D1Database,id:string,l:Row,q:Row,t:number,review:number|null,previous?:Row){
  const cycle=previous?previous.cycle+1:0
  const instance_id=crypto.randomUUID()
  const variant=cycle?q.retryVariants[cycle-1].variantId:null
  return {
    insert:stmt(db,'INSERT INTO question_instances VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NULL)',
      instance_id,id,l.lesson_id,l.version,l.skill_id,q.questionId,variant,cycle,previous?.instance_id??null,review,t,t+86400),
    row:{...l,instance_id,question_id:q.questionId,cycle,expires_at:t+86400}
  }
}
export function material(row:Row){
  const lesson=JSON.parse(row.public_json), rules=JSON.parse(row.private_json)
  const base=lesson.questions.find((q:Row)=>q.questionId===row.question_id)
  const key=rules.questions.find((q:Row)=>q.questionId===row.question_id)
  const variant=row.cycle?key.retryVariants[row.cycle-1]:null
  return {lesson,rules,base,key,variant}
}
function shuffleOptions(options:string[],seedHex:string){
  if(!/^[0-9a-f]{16,}$/i.test(seedHex)) fail(503,'TEMPORARILY_UNAVAILABLE')
  const choices=options.slice()
  for(let n=choices.length-1;n>0;n--){
    const j=parseInt(seedHex.slice(2*n,2*n+2),16)%(n+1)
    ;[choices[n],choices[j]]=[choices[j],choices[n]]
  }
  return choices
}
export function item(row:Row,hint:string|null,seedHex:string,lockedMode?:string|null){
  if(!/^[0-9a-f]{16,}$/i.test(seedHex)) fail(503,'TEMPORARILY_UNAVAILABLE')
  const {lesson:l,base,key,variant}=material(row)
  const {lessonId,version,curriculum,edition,yearLevel,subject,language,spCode,textbookRef,title,ui,widgets}=l
  const srcPrompt=variant?.prompt??base.prompt
  const {kind,text,options,clarification}=srcPrompt
  // Preserve language glossary + live TTS audio on retry variants without leaking mismatched cycle-0 guides/diagrams.
  const support=srcPrompt.support??(row.cycle>0 && base.prompt.support
    ? {audioText:text,glossary:base.prompt.support.glossary}
    : base.prompt.support)
  const visual=srcPrompt.visual??(row.cycle===0?base.prompt.visual:undefined)
  // Derive shuffle bytes from a server-keyed HMAC seed so reconnects keep the
  // same order while preventing client-side inversion from instanceId.
  const choices:string[]=options?shuffleOptions(options,seedHex):[]
  // R5: a question locked to Fill-in-the-Blank never ships its option list (it holds the correct answer).
  // A question that cannot be answered without its list is never typed, so it always ships it (see modeFor).
  const promptOut:Record<string,unknown>=kind==='choice' && modeFor(srcPrompt,lockedMode)!=='fitb'?{kind,text,options:choices}:{kind,text}
  // R5: on retries, extra prompt fields are checked against EVERY accepted answer and dropped when they reveal one.
  const retryTerms=Number(row.cycle)>0?allAcceptedTerms(key):[]
  const reveals=(v:unknown)=>retryTerms.length>0 && v!=null && containsForbiddenAnswer(typeof v==='string'?v:JSON.stringify(v),retryTerms)
  if(clarification && !reveals(clarification)) promptOut.clarification=clarification
  if(support){
    const out:Record<string,unknown>={}
    for(const [k,v] of Object.entries(support as Record<string,unknown>)){
      if(k==='audioText' && v===text){ out[k]=v; continue }          // the question itself, read aloud
      if(k==='glossary' && Array.isArray(v)){ const g=v.filter(e=>!reveals(e)); if(g.length) out[k]=g; continue }
      if(!reveals(v)) out[k]=v
    }
    if(Object.keys(out).length) promptOut.support=out
  }
  if(visual && !reveals(visual)) promptOut.visual=visual
  // P0-B (R4 fix-up): this builder serves every new retry, reload and replay, so it is the one gate.
  // Hints (incl. ones stored in receipts by older code) are re-checked against EVERY accepted answer,
  // and retry items carry no tutor notes or widgets (never displayed on retries; may name a later answer).
  const isRetry=Number(row.cycle)>0
  const safeHint=typeof hint==='string' && hint.trim()?safeRetryHint(hint,allAcceptedTerms(key)):null
  return {instanceId:row.instance_id,expiresAt:row.expires_at,
    lesson:{lessonId,version,curriculum,edition,yearLevel,subject,language,spCode,textbookRef,title,ui,widgets:isRetry?[]:widgets},
    questionId:base.questionId,role:base.role,preStep:isRetry?'':base.preStep,
    prompt:promptOut,hint:safeHint,cycle:row.cycle}
}
function planUnit(l:Row,past:Row[],skipped:Set<string>=new Set(),t=now()){
  const parsed=JSON.parse(l.public_json)
  const questions:Row[]=parsed.questions
  const diagPrac=['diagnostic','practice'].flatMap(role=>questions.filter(q=>q.role===role))
  const stretchQs=questions.filter(q=>q.role==='stretch')
  const transferQs=questions.filter(q=>q.role==='transfer')
  const retention=questions.filter(q=>q.role==='retention')
  // R18: a transfer question answered on its own still counts after a later slip on the SAME day (or a later day):
  // asking it again minutes later only tests memory. A slip on a later day (e.g. a failed review) still needs one fresh
  // transfer answer, which restores the provisional state and restarts the 3/7/14 reviews (mastery rules unchanged).
  const lastSlip=past.find(h=>!(h.correct && !h.cycle))
  const slipDay=lastSlip?day(lastSlip.submitted_at):''
  const isTransfer=(id:unknown)=>transferQs.some(q=>q.questionId===id)
  // R20: a quiz (transfer) question got right only with help also counts as done once the unit has a fresh
  // on-its-own transfer answer since the latest slip, so it can't come back again and again. If every transfer
  // needed help, one fresh on-its-own answer is still required (provisional state and 3/7/14 reviews unchanged).
  const guidedNow=['guided','needs_review'].includes(l.state)
  const freshTransfer=past.some(h=>isTransfer(h.question_id) && h.correct && !h.cycle && !h.review_day && day(h.submitted_at)>=slipDay)
  const passed=(q:Row)=>skipped.has(`${l.lesson_id}:${q.questionId}`) || past.some(h=>h.question_id===q.questionId && h.correct && !h.review_day &&
    (q.role!=='transfer' || (!h.cycle && (!guidedNow || day(h.submitted_at)>=slipDay)) || (!!h.cycle && freshTransfer)))
  const diagPracDone=diagPrac.filter(passed).length
  const firstTryOk=diagPrac.filter(q=>
    past.some(h=>h.question_id===q.questionId && h.correct && h.cycle===0 && !h.review_day) &&
    !past.some(h=>h.question_id===q.questionId && !h.correct && !h.review_day)
  ).length
  const stretchUnlocked=stretchQs.length>0 && diagPrac.length>0 && diagPracDone===diagPrac.length && (firstTryOk/diagPrac.length)>=0.75
  const sequence=[...diagPrac,...(stretchUnlocked?stretchQs:[]),...transferQs]
  // R18: a question missed three times today (last retry wrong) no longer ends the lesson. It moves behind every other
  // question, comes back once later today as a fresh question, and if it is missed three times again it waits for
  // another day, so the lesson can still finish. Order: untouched today -> tried today -> missed once (its one return).
  const today=day(t)
  const todays=past.filter(h=>!h.review_day && day(h.submitted_at)===today)
  const tripleMisses=(q:Row)=>todays.filter(h=>h.question_id===q.questionId && !h.correct && h.cycle===2).length
  // R20: each question is served fresh at most twice a day (its first go and one return); still not done after that,
  // it waits for another day. This also covers the R18 rule (missed three times twice).
  const tries=(q:Row)=>todays.filter(h=>h.question_id===q.questionId && h.cycle===0).length
  const open=sequence.filter(q=>!passed(q) && tries(q)<2)
  const laterDay=sequence.filter(q=>!passed(q) && tries(q)>=2)
  const next=open.find(q=>!tries(q)) ?? open.find(q=>!tripleMisses(q)) ?? open[0] ?? null
  return {parsed,sequence,retention,passed,stretchUnlocked,next,laterDay}
}
function buildBlocks(lessons:Row[],history:Row[],t:number,skipped:Set<string>=new Set()){
  const seen=new Set<string>()
  const blocks:{lessonId:string,subject:string,title:string,done:number,total:number,completed:boolean,stretchUnlocked:boolean,later:number,doneForToday:boolean}[]=[]
  for(const l of lessons){
    if(seen.has(l.skill_id)) continue
    seen.add(l.skill_id)
    const past=history.filter(h=>h.skill_id===l.skill_id)
    const {parsed,sequence,passed,stretchUnlocked,next,laterDay}=planUnit(l,past,skipped,t)
    const isDue=l.due_at!==null && l.due_at<=t
    // R16: a finished unit that later gained new questions (a longer chapter) is not "done" until those are passed too.
    const isScheduledLater=!isDue && (l.day_offset!==null || l.state==='mastered') && sequence.every(passed)
    const total=isDue?1:sequence.length
    const done=isDue?0:isScheduledLater?total:sequence.filter(passed).length
    blocks.push({
      lessonId:parsed.lessonId,
      subject:parsed.subject,
      title:parsed.title,
      done,
      total,
      completed:isScheduledLater || (!isDue && done>=total),
      stretchUnlocked,
      // R18: honest counts — questions saved for another day are not counted as done.
      later:isDue||isScheduledLater?0:laterDay.length,
      doneForToday:isScheduledLater || (!isDue && !next)
    })
  }
  return blocks
}
export async function daily(env:Env,s:Student,t=now()){
  const {DB:db,ATTEMPT_SECRET:secret}=env
  const id=s.student_id
  const open=await stmt(db,`SELECT i.*,l.public_json,l.private_json,l.retired_at,
    json_extract(a.acknowledged_json,'$.next.item.hint') hint FROM question_instances i
    JOIN lesson_versions l USING(lesson_id,version)
    LEFT JOIN attempts a ON a.instance_id=i.previous_instance_id
    WHERE i.student_id=? AND i.closed_at IS NULL`,id).first<Row>()
  const lessons=(await stmt(db,`SELECT l.*,m.state,r.day_offset,r.due_at FROM lesson_versions l
    LEFT JOIN skill_mastery m ON m.skill_id=l.skill_id AND m.student_id=?
    LEFT JOIN review_schedule r ON r.skill_id=l.skill_id AND r.student_id=? AND r.completed_at IS NULL
    WHERE ${active} ORDER BY r.due_at IS NULL,r.due_at,l.lesson_id,l.version DESC`,id,id,t,s.year_level).all<Row>()).results
  const history=(await stmt(db,`SELECT i.skill_id,i.question_id,i.cycle,i.review_day,a.correct,a.submitted_at,
    json_extract(a.acknowledged_json,'$.next') follow FROM attempts a JOIN question_instances i USING(instance_id)
    WHERE a.student_id=? ORDER BY a.rowid DESC`,id).all<Row>()).results
  // R22: the 3, 7 and 14 day reviews of a chapter can fall due together (its subject comes once a week). They ask the
  // same question, so once one is answered right the next one waits for another day instead of repeating at once.
  const reviewedToday=new Set(history.filter(h=>h.review_day && h.correct && day(h.submitted_at)===day(t)).map(h=>h.skill_id))
  const tomorrow=t-(t+28800)%86400+86400
  for(const r of lessons) if(r.due_at!==null && reviewedToday.has(r.skill_id)) r.due_at=Math.max(Number(r.due_at),tomorrow)
  const skippedRows=(await stmt(db,"SELECT lesson_id,question_id FROM tech_support_logs WHERE student_id=? AND safe_skip_used=1 AND status='OPEN'",id).all<Row>()).results
  const skipped=new Set<string>(skippedRows.map(r=>`${String(r.lesson_id)}:${String(r.question_id)}`))
  const schedule=todaySchedule(s.year_level,t)
  const isLife=(r:Row)=>JSON.parse(r.public_json).subject==='Life Quest'
  const dayTag=schedule.today.dow===6?'_life_sat_':schedule.today.dow===0?'_life_sun_':''
  const allMode=schedule.today.mode==='life-quest'
    ?(lessons.some(isLife)?lessons.filter(isLife):lessons)
    :(lessons.some(r=>!isLife(r))?lessons.filter(r=>!isLife(r)):lessons)
  // R20: chapters of one subject open in order. A chapter that was never started stays closed until every earlier
  // chapter is finished, and also for the rest of a day on which half or more of an earlier chapter was done.
  const pastOf=(r:Row)=>history.filter(h=>h.skill_id===r.skill_id)
  const chapterLeft=(r:Row)=>{const u=planUnit(r,pastOf(r),skipped,t);return u.sequence.filter(q=>!u.passed(q))}
  const holdsNext=(r:Row)=>{
    if(chapterLeft(r).length) return true
    const doneToday=new Set(pastOf(r).filter(h=>day(h.submitted_at)===day(t) && !h.review_day).map(h=>h.question_id))
    return doneToday.size*2>=planUnit(r,[],skipped,t).sequence.length
  }
  const modeLessons=allMode.filter(r=>isLife(r) || pastOf(r).length>0 || !allMode.some(e=>e.skill_id!==r.skill_id &&
    String(e.lesson_id)<String(r.lesson_id) && JSON.parse(e.public_json).subject===JSON.parse(r.public_json).subject && holdsNext(e)))
  let scoped=dayTag && modeLessons.some(r=>String(r.lesson_id).includes(dayTag))
    ?modeLessons.filter(r=>String(r.lesson_id).includes(dayTag))
    :modeLessons
  // R19: lessons are ranked by accuracy BEFORE today, so answering today can't make the app jump to another lesson.
  const today=day(t)
  const beforeToday=history.filter(h=>day(h.submitted_at)!==today)
  const firstToday=(r:Row)=>history.reduce((m,h)=>h.skill_id===r.skill_id && day(h.submitted_at)===today?Math.min(m,Number(h.submitted_at)):m,Infinity)
  const accuracyOf=(skillId:string)=>{
    const past=beforeToday.filter(h=>h.skill_id===skillId)
    if(!past.length) return 1
    return past.filter(h=>h.correct).length/past.length
  }
  if(schedule.today.mode==='weekday'){
    const chosen:Row[]=[]
    const chosenIds=new Set<string>()
    for(const blk of schedule.today.blocks){
      const matching=modeLessons.filter(r=>blk.matchSubjects.includes(JSON.parse(r.public_json).subject) && !chosenIds.has(String(r.lesson_id)))
      // R20: with several chapters, a finished one with no review due and no answers today is left out of today's plan.
      const current=matching.filter(r=>(r.due_at!==null && r.due_at<=t) || firstToday(r)<Infinity || chapterLeft(r).length>0)
      const direct=current.length?current:matching
      if(direct.length){
        for(const d of direct){chosen.push(d);chosenIds.add(String(d.lesson_id))}
      }else{
        // Slot has no published unit yet (e.g. Week 1 Tue/Thu) -> pick best same-tier fallback unit so student always gets a full 2-block session.
        const wantSecondary=blk.tier==='secondary'
        const pool=modeLessons.filter(r=>!chosenIds.has(String(r.lesson_id)) && isSecondarySubject(JSON.parse(r.public_json).subject)===wantSecondary)
        // R19: once a stand-in lesson has been started today it stays the stand-in for the rest of the day
        // (also after a reload or a new login), so the slot can't jump to another subject after each answer.
        const started=pool.filter(r=>firstToday(r)<Infinity).sort((a,b)=>firstToday(a)-firstToday(b))
        const rest=pool.filter(r=>!started.includes(r))
        rest.sort((a,b)=>{
          const aDue=a.due_at!==null && a.due_at<=t?0:1, bDue=b.due_at!==null && b.due_at<=t?0:1
          if(aDue!==bDue) return aDue-bDue
          const aDone=(a.day_offset!==null || a.state==='mastered')?1:0
          const bDone=(b.day_offset!==null || b.state==='mastered')?1:0
          if(aDone!==bDone) return aDone-bDone
          const accDiff=accuracyOf(a.skill_id)-accuracyOf(b.skill_id)
          if(Math.abs(accDiff)>0.001) return accDiff
          return String(a.lesson_id).localeCompare(String(b.lesson_id))
        })
        // R20: a stand-in that only has a review due gives a slot of one question, so the next stand-in with real
        // work is added after it. A stand-in started today for real work stays the only one (R19: no jumping).
        const hasWork=(r:Row)=>!!planUnit(r,pastOf(r),skipped,t).next
        const reviewOnlyToday=(r:Row)=>history.every(h=>h.skill_id!==r.skill_id || day(h.submitted_at)!==today || !!h.review_day)
        const isDueNow=(r:Row)=>r.due_at!==null && r.due_at<=t
        let picked=0
        for(const r of [...started,...rest]){
          const wasStarted=started.includes(r)
          if(!wasStarted && !isDueNow(r) && !hasWork(r)) continue
          chosen.push(r);chosenIds.add(String(r.lesson_id));picked++
          if(wasStarted?!reviewOnlyToday(r):hasWork(r)) break
          if(picked>=3) break
        }
      }
    }
    if(chosen.length) scoped=chosen
  }
  const target=history.length?JSON.parse(history[0].follow):null
  const forced=target?.kind==='prerequisite'?modeLessons.find(l=>l.lesson_id===target.lessonId && l.version===target.version):null
  if(forced && !forced.day_offset && forced.state!=='mastered' && !scoped.some(l=>l.lesson_id===forced.lesson_id && l.version===forced.version)){
    scoped=[forced,...scoped]
  }
  scoped.sort((a,b)=>{
    if(forced && a===forced) return -1
    if(forced && b===forced) return 1
    const aDue=a.due_at!==null && a.due_at<=t?0:1, bDue=b.due_at!==null && b.due_at<=t?0:1
    if(aDue!==bDue) return aDue-bDue
    const aSubj=JSON.parse(a.public_json).subject, bSubj=JSON.parse(b.public_json).subject
    if(schedule.today.mode==='booster'){
      const aSec=isSecondarySubject(aSubj)?1:0, bSec=isSecondarySubject(bSubj)?1:0
      if(aSec!==bSec) return aSec-bSec
      const accDiff=accuracyOf(a.skill_id)-accuracyOf(b.skill_id)
      if(Math.abs(accDiff)>0.001) return accDiff
    }
    const aSec=isSecondarySubject(aSubj)?1:0, bSec=isSecondarySubject(bSubj)?1:0
    if(aSec!==bSec) return aSec-bSec
    const pa=subjectPriority(aSubj,schedule.today)
    const pb=subjectPriority(bSubj,schedule.today)
    if(pa!==pb) return pa-pb
    return String(a.lesson_id).localeCompare(String(b.lesson_id))
  })
  const blocks=buildBlocks(scoped,history,t,skipped)

  async function enrichMeta(instRow:Row){
    const pub=JSON.parse(String(instRow.public_json)) as Row, {base,variant}=material(instRow)
    const [mRow,qLockRow,hRow,tbRow,stats]=await Promise.all([
      // R6 P2-3: same rule as grading — the question's own mode, else the mode inherited from the question it retries.
      stmt(db,'SELECT COALESCE((SELECT mode FROM instance_modes WHERE instance_id=?),(SELECT mode FROM instance_modes WHERE instance_id=?)) AS mode',instRow.instance_id,instRow.previous_instance_id??null).first<Row>().then(r=>r?.mode?r:null),
      stmt(db,'SELECT 1 AS locked FROM quiz_locks WHERE instance_id=?',instRow.instance_id).first<Row>(),
      stmt(db,"SELECT COUNT(*) AS n FROM integrity_signals WHERE student_id=? AND instance_id=? AND signal_code LIKE 'help:%'",id,instRow.instance_id).first<Row>(),
      stmt(db,"SELECT 1 AS passed FROM reading_teachbacks WHERE student_id=? AND lesson_id=? AND verdict='pass' LIMIT 1",id,instRow.lesson_id).first<Row>(),
      getLessonMtpcStats(db,id,String(instRow.lesson_id),pub)
    ])
    return {
      lockedMode:modeFor(variant?.prompt??base.prompt,mRow?.mode),
      quizLocked:!!qLockRow || !!mRow,
      teachbackPassed:!!tbRow,
      mtpcUsed:stats.mtpcUsed,
      mtpcCap:stats.mtpcCap,
      tutorUsed:Number(hRow?.n)||0
    }
  }

  const openInScope=!!open && scoped.some(l=>l.lesson_id===open.lesson_id && l.version===open.version)
  if(open && openInScope && open.expires_at>t && open.retired_at===null){
    const meta=await enrichMeta(open)
    const built=item(open,open.hint,await shuffleSeed(secret,open.instance_id),meta.lockedMode)
    // Enforce server-side quiz lock: never release tutor notes or intro animations once locked or on retries.
    if((meta.quizLocked || built.cycle>0) && built.role==='diagnostic' && built.prompt.kind!=='reflection'){
      built.preStep=''
      built.lesson={...built.lesson,widgets:[]}
    }
    return {day:day(t),item:built,blocks,schedule,...meta}
  }
  const actions=[guard(db,s)]
  if(open) actions.push(stmt(db,'UPDATE question_instances SET closed_at=? WHERE instance_id=?',t,open.instance_id))
  const seen=new Set<string>()
  for(const l of scoped){
    if(seen.has(l.skill_id)) continue
    seen.add(l.skill_id)
    const isDue=l.due_at!==null && l.due_at<=t
    const past=history.filter(h=>h.skill_id===l.skill_id)
    const {sequence,retention,passed,next:nextQ}=planUnit(l,past,skipped,t)
    // R16: a unit waiting for its next review still serves questions added after it was finished (new chapter parts).
    if(!isDue && (l.day_offset || l.state==='mastered') && sequence.every(passed)) continue
    if(isDue){
      const dueIdx=[3,7,14].indexOf(l.day_offset)
      const q=retention[(dueIdx>=0?dueIdx:0)%retention.length]
      // Defer due retention review if its question currently has an open Safe-Skip ticket.
      if(!q || skipped.has(`${String(l.lesson_id)}:${String(q.questionId)}`)) continue
      const next=issue(db,id,l,q,t,l.day_offset)
      await db.batch([...actions,next.insert])
      const meta=await enrichMeta(next.row)
      return {day:day(t),item:item(next.row,null,await shuffleSeed(secret,next.row.instance_id)),blocks,schedule,...meta}
    }
    if(sequence.every(passed) || !nextQ) continue
    const q=nextQ
    // R16: only a due review is a review; a new chapter question of a unit waiting for review is ordinary work.
    const next=issue(db,id,l,q,t,null)
    await db.batch([...actions,next.insert])
    const meta=await enrichMeta(next.row)
    return {day:day(t),item:item(next.row,null,await shuffleSeed(secret,next.row.instance_id)),blocks,schedule,...meta}
  }
  if(open) await db.batch(actions)
  return {day:day(t),item:null,blocks,schedule}
}
export async function summary(db:D1Database,s:Student,t=now()){
  const id=s.student_id,start=t-(t+28800)%86400
  const [counts,skills]=await db.batch([
    stmt(db,`SELECT COUNT(*) FILTER(WHERE submitted_at>=?) attemptsToday,
      COUNT(*) FILTER(WHERE submitted_at>=? AND correct=1) correctToday,
      (SELECT COUNT(*) FROM review_schedule WHERE student_id=? AND completed_at IS NULL AND due_at<=?) reviewsDue
      FROM attempts JOIN xp_ledger USING(attempt_id,student_id) WHERE student_id=?`,start,start,id,t,id),
    stmt(db,`SELECT l.skill_id skillId,COALESCE(m.state,'new') mastery,MIN(r.due_at) nextDueAt
      FROM lesson_versions l LEFT JOIN skill_mastery m ON m.skill_id=l.skill_id AND m.student_id=?
      LEFT JOIN review_schedule r ON r.skill_id=l.skill_id AND r.student_id=? AND r.completed_at IS NULL
      WHERE ${active} GROUP BY l.skill_id ORDER BY l.skill_id`,id,id,t,s.year_level)
  ])
  const [xpTotal,gs,milestones]=await Promise.all([
    getTotalXp(db,id,t),
    getGameState(db,id,t),
    ensureMilestones(db,id,s.year_level,t)
  ])
  const base=(counts.results[0] as Record<string,unknown>)
  return {
    day:day(t),
    xpTotal,
    attemptsToday:base.attemptsToday,
    correctToday:base.correctToday,
    reviewsDue:base.reviewsDue,
    streak:gs.streak,
    bestStreak:gs.bestStreak,
    nextStreakBonusPct:streakBonusPct(gs.streak+1,t),
    fraudWarningsUsed:gs.fraudWarningsUsed,
    softLaunchNoLoss:isSoftLaunchNoLossWeek(t),
    xpRules:xpRules(t),
    xpFreshStart:isFreshStartWeek(t),
    milestones:milestones.map(m=>({
      tier:Number(m.tier),
      tierName:String(m.tier_name),
      targetXp:Number(m.target_xp),
      rewardText:String(m.reward_text||''),
      claimedAt:m.claimed_at?Number(m.claimed_at):null
    })),
    skills:skills.results
  }
}
const roleOrder=['diagnostic','practice','stretch','transfer','retention']
export async function demoLessons(db:D1Database,secret:string,t=now()){
  const rows=(await stmt(db,`SELECT lesson_id,version,public_json FROM lesson_versions
    WHERE published_at<=? AND retired_at IS NULL ORDER BY lesson_id,version DESC`,t).all<Row>()).results
  const seen=new Set<string>()
  const lessons=[]
  for(const r of rows){
    if(seen.has(r.lesson_id)) continue
    seen.add(r.lesson_id)
    const l=JSON.parse(r.public_json)
    const {lessonId,version,curriculum,edition,yearLevel,subject,language,spCode,textbookRef,title,ui,widgets}=l
    const ordered=roleOrder.flatMap(role=>(l.questions as Row[]).filter(q=>q.role===role))
    const questions=await Promise.all(ordered.map(async q=>{
      const {kind,text,options,support,visual,clarification}=q.prompt
      const prompt:Record<string,unknown>=kind==='choice'
        ?{kind,text,options:shuffleOptions(options,await shuffleSeed(secret,'demo:'+lessonId+':'+q.questionId))}
        :{kind,text}
      if(clarification) prompt.clarification=clarification
      if(support) prompt.support=support
      if(visual) prompt.visual=visual
      return {questionId:q.questionId,role:q.role,preStep:q.preStep,prompt}
    }))
    lessons.push({lessonId,version,curriculum,edition,yearLevel,subject,language,spCode,textbookRef,title,ui,widgets,questions})
  }
  return {
    lessons,
    schedules:{
      'Standard 4':todaySchedule('Standard 4',t),
      'Tingkatan 1':todaySchedule('Tingkatan 1',t)
    }
  }
}
