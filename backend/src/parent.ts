import {digest,equal,fail,json,now,random,shape,sign,stmt} from './core.ts'
import type {Env,Row} from './core.ts'
import {ensureMilestones,getGameState,getTotalXp,streakBonusPct,xpSince} from './game.ts'
import {isSecondarySubject} from './schedule.ts'

const parentCookie=(r:Request)=>r.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-poi-parent=([0-9]+\.[a-f0-9]{16}\.[a-f0-9]{64})(?:;|$)/)?.[1]??''

export async function verifyParentCookie(env:Env,r:Request){
  const raw=parentCookie(r)
  if(!raw) fail(401,'UNAUTHENTICATED')
  const parts=raw.split('.')
  if(parts.length!==3) fail(401,'UNAUTHENTICATED')
  const exp=Number(parts[0])
  if(!Number.isInteger(exp) || exp<=now()) fail(401,'UNAUTHENTICATED')
  const expected=await sign(env.ATTEMPT_SECRET,'parent:'+parts[0]+'.'+parts[1])
  if(!equal(parts[2],expected)) fail(401,'UNAUTHENTICATED')
}

export async function parentLogin(env:Env,r:Request,b:Row){
  shape(b,'passcode')
  const {passcode}=b
  if(typeof passcode!=='string' || !passcode || [...passcode].length>64) fail(401,'INVALID_LOGIN')
  if(!env.PARENT_PASSCODE || env.PARENT_PASSCODE.length<4) fail(503,'TEMPORARILY_UNAVAILABLE')
  const t=now(), end=t+600
  const buckets=await Promise.all(['parent:global','net:'+(r.headers.get('CF-Connecting-IP')??'local')].map(digest))
  const limits=await env.DB.batch<{hits:number,until_at:number}>([
    stmt(env.DB,'DELETE FROM login_limits WHERE until_at<=?',t),
    ...buckets.map(k=>stmt(env.DB,'INSERT INTO login_limits VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits,until_at',k,end))
  ])
  for(const [i,limit] of [12,60].entries()){
    const row=limits[i+1].results[0]
    if(row.hits>limit) fail(429,'RATE_LIMITED',{'Retry-After':String(row.until_at-t)})
  }
  const ok=equal(await digest(passcode),await digest(env.PARENT_PASSCODE))
  if(!ok) fail(401,'INVALID_LOGIN')
  const exp=t+43200, nonce=random().slice(0,16)
  const sig=await sign(env.ATTEMPT_SECRET,'parent:'+exp+'.'+nonce)
  return json({authenticated:true,expiresAt:exp},{
    'Set-Cookie':'__Host-poi-parent='+exp+'.'+nonce+'.'+sig+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'
  })
}

export function parentLogout(){
  return json({loggedOut:true},{
    'Set-Cookie':'__Host-poi-parent=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
  })
}

export async function parentOverview(env:Env,r:Request){
  await verifyParentCookie(env,r)
  const db=env.DB, t=now()
  const [studentsRes,masteryRes,reviewsRes,outboxStatsRes,attemptsRes,lessonsRes,signalsRes,adjustmentsRes,liveRes,recentAttRes,techLogsRes,teachbacksRes]=await Promise.all([
    stmt(db,'SELECT student_id,login_name,year_level FROM students WHERE active=1 ORDER BY login_name').all<Row>(),
    stmt(db,'SELECT student_id,skill_id,state,updated_at FROM skill_mastery ORDER BY updated_at DESC').all<Row>(),
    stmt(db,'SELECT student_id,skill_id,day_offset,due_at,completed_at FROM review_schedule WHERE completed_at IS NULL ORDER BY due_at').all<Row>(),
    stmt(db,`SELECT destination,COUNT(*) AS total,
      SUM(CASE WHEN sent_at IS NOT NULL THEN 1 ELSE 0 END) AS sent,
      SUM(CASE WHEN sent_at IS NULL THEN 1 ELSE 0 END) AS unsent,
      MAX(sent_at) AS last_sent_at,
      GROUP_CONCAT(DISTINCT last_error_code) AS errors
      FROM sheets_sync_outbox GROUP BY destination`).all<Row>(),
    stmt(db,`SELECT payload_json FROM sheets_sync_outbox
      WHERE destination='Attempt Archive 2027' ORDER BY row_id DESC LIMIT 200`).all<Row>(),
    stmt(db,'SELECT lesson_id,skill_id,public_json FROM lesson_versions WHERE retired_at IS NULL ORDER BY lesson_id').all<Row>(),
    stmt(db,'SELECT signal_id,student_id,instance_id,signal_code,observed_at FROM integrity_signals ORDER BY observed_at DESC LIMIT 30').all<Row>(),
    stmt(db,'SELECT adjustment_id,student_id,delta,reason,category,created_at FROM xp_adjustments ORDER BY created_at DESC LIMIT 30').all<Row>(),
    stmt(db,'SELECT student_id,instance_id,lesson_id,subject,question_id,question_text,options_json,stage,mode,draft_answer,updated_at FROM student_live_state').all<Row>(),
    stmt(db,`SELECT a.attempt_id,a.student_id,a.instance_id,a.submitted_at,a.correct,a.acknowledged_json,i.lesson_id,i.question_id,i.cycle
      FROM attempts a JOIN question_instances i USING(instance_id)
      ORDER BY a.submitted_at DESC LIMIT 60`).all<Row>(),
    stmt(db,`SELECT log_id,student_id,instance_id,lesson_id,subject,question_id,question_text,issue_category,student_note,
      diagnostics_json,triage_type,kid_message,parent_diagnosis,safe_skip_used,status,parent_note,created_at,resolved_at
      FROM tech_support_logs ORDER BY created_at DESC LIMIT 60`).all<Row>(),
    stmt(db,`SELECT teachback_id,student_id,lesson_id,subject,lesson_title,summary_text,verdict,feedback,xp_awarded,created_at
      FROM reading_teachbacks ORDER BY created_at DESC LIMIT 40`).all<Row>()
  ])

  const studentById=new Map<string,string>()
  const students=studentsRes.results.map(s=>{
    const key=String(s.login_name||'').toLowerCase()
    studentById.set(String(s.student_id),key)
    return {studentId:String(s.student_id),loginName:key,yearLevel:String(s.year_level)}
  })

  const milestones:Row[]=[]
  const gameStates:Record<string,Row>={}
  for(const st of students){
    const [ms,gs,xpTotal]=await Promise.all([
      ensureMilestones(db,st.studentId,st.yearLevel,t),
      getGameState(db,st.studentId,t),
      getTotalXp(db,st.studentId,t)
    ])
    for(const m of ms){
      milestones.push({
        student:st.loginName,
        studentId:st.studentId,
        tier:Number(m.tier),
        tierName:String(m.tier_name),
        targetXp:Number(m.target_xp),
        rewardText:String(m.reward_text),
        claimedAt:m.claimed_at==null?null:Number(m.claimed_at),
        updatedAt:Number(m.updated_at)||0
      })
    }
    gameStates[st.loginName]={
      xpTotal,
      streak:gs.streak,
      bestStreak:gs.bestStreak,
      nextStreakBonusPct:streakBonusPct(gs.streak+1,t),
      fraudWarningsUsed:gs.fraudWarningsUsed
    }
  }

  const lessonMeta=new Map<string,{subject:string,questions:Map<string,string>}>()
  const units=lessonsRes.results.map(l=>{
    const pub=JSON.parse(String(l.public_json)) as Row
    const lid=String(l.lesson_id)
    const student=lid.startsWith('s_')?'joseph':'john'
    const qList=Array.isArray(pub.questions)?(pub.questions as Row[]):[]
    const qMap=new Map<string,string>()
    for(const q of qList){
      qMap.set(String(q.questionId??''),String((q.prompt as Row|undefined)?.text??''))
    }
    lessonMeta.set(lid,{subject:String(pub.subject||''),questions:qMap})
    return {
      student,
      lessonId:lid,
      skillId:String(l.skill_id),
      subject:String(pub.subject||''),
      title:String(pub.title||''),
      tier:lid.includes('_life_')?'Open Reflection':(isSecondarySubject(String(pub.subject||''))?'Secondary MCQ':(lid.includes('_zh_')?'Prime + Verbal/Writing':'Prime')),
      questions:qList.length
    }
  })

  const mastery=masteryRes.results.map(m=>({
    student:studentById.get(String(m.student_id))??'john',
    skillId:String(m.skill_id),
    state:String(m.state),
    updatedAt:Number(m.updated_at)||0
  }))

  const reviewsDue=reviewsRes.results.map(rv=>({
    student:studentById.get(String(rv.student_id))??'john',
    skillId:String(rv.skill_id),
    dayOffset:Number(rv.day_offset)||0,
    dueAt:Number(rv.due_at)||0,
    overdue:Number(rv.due_at)<=t
  }))

  const attempts=attemptsRes.results.map(row=>{
    const vals=JSON.parse(String(row.payload_json)) as unknown[]
    const sid=String(vals[1]??'')
    const lid=String(vals[3]??'')
    return {
      attemptId:String(vals[0]??''),
      student:studentById.get(sid)??(lid.startsWith('s_')?'joseph':'john'),
      ts:Number(vals[2])||0,
      lessonId:lid,
      version:Number(vals[4])||1,
      questionId:String(vals[5]??''),
      cycle:Number(vals[6])||0,
      correct:Boolean(vals[7]),
      xp:Number(vals[8])||0,
      reflection:typeof vals[9]==='string'?vals[9]:''
    }
  })

  const integritySignals=signalsRes.results.map(sg=>({
    signalId:String(sg.signal_id),
    student:studentById.get(String(sg.student_id))??'john',
    instanceId:String(sg.instance_id??''),
    kind:String(sg.signal_code),
    createdAt:Number(sg.observed_at)||0
  }))

  const adjustments=adjustmentsRes.results.map(ad=>({
    adjustmentId:String(ad.adjustment_id),
    student:studentById.get(String(ad.student_id))??'john',
    delta:Number(ad.delta)||0,
    reason:String(ad.reason),
    kind:String(ad.category),
    createdAt:Number(ad.created_at)||0
  }))

  const liveStates:Record<string,Row>={}
  for(const lv of liveRes.results){
    const key=studentById.get(String(lv.student_id))??'john'
    let options:string[]=[]
    try{const parsed=JSON.parse(String(lv.options_json||'[]'));if(Array.isArray(parsed)) options=parsed.map(String)}catch{}
    liveStates[key]={
      instanceId:String(lv.instance_id??''),
      lessonId:String(lv.lesson_id??''),
      subject:String(lv.subject??''),
      questionId:String(lv.question_id??''),
      questionText:String(lv.question_text??''),
      options,
      stage:String(lv.stage??'idle'),
      mode:String(lv.mode??''),
      draftAnswer:String(lv.draft_answer??''),
      updatedAt:Number(lv.updated_at)||0
    }
  }

  const liveAttempts=recentAttRes.results.map(a=>{
    let rec:Row={}
    try{rec=JSON.parse(String(a.acknowledged_json||'{}')) as Row}catch{}
    const lid=String(a.lesson_id??'')
    const qid=String(a.question_id??'')
    const meta=lessonMeta.get(lid)
    const baseText=meta?.questions.get(qid)??''
    const cycle=Number(a.cycle)||0
    return {
      attemptId:String(a.attempt_id??''),
      student:studentById.get(String(a.student_id))??(lid.startsWith('s_')?'joseph':'john'),
      submittedAt:Number(a.submitted_at)||0,
      lessonId:lid,
      subject:meta?.subject??lid,
      questionId:qid,
      questionText:baseText?(cycle>0?`${baseText} (Retry ${cycle})`:baseText):qid,
      submittedAnswer:typeof rec.submittedAnswer==='string'?rec.submittedAnswer:'',
      correct:Boolean(a.correct),
      xpDelta:Number(rec.xpDelta)||0,
      mode:typeof rec.mode==='string'?rec.mode:(rec.reflection?'reflection':''),
      cycle
    }
  })

  const techLogs=techLogsRes.results.map(lg=>({
    logId:String(lg.log_id??''),
    student:studentById.get(String(lg.student_id))??'john',
    instanceId:String(lg.instance_id??''),
    lessonId:String(lg.lesson_id??''),
    subject:String(lg.subject??''),
    questionId:String(lg.question_id??''),
    questionText:String(lg.question_text??''),
    category:String(lg.issue_category??'other'),
    studentNote:String(lg.student_note??''),
    diagnosticsJson:String(lg.diagnostics_json??'{}'),
    triageType:String(lg.triage_type??'needs_parent_review'),
    kidMessage:String(lg.kid_message??''),
    parentDiagnosis:String(lg.parent_diagnosis??''),
    safeSkipUsed:Boolean(lg.safe_skip_used),
    status:String(lg.status??'OPEN'),
    parentNote:String(lg.parent_note??''),
    createdAt:Number(lg.created_at)||0,
    resolvedAt:lg.resolved_at==null?null:Number(lg.resolved_at)
  }))

  const teachbacks=teachbacksRes.results.map(tb=>({
    teachbackId:String(tb.teachback_id??''),
    student:studentById.get(String(tb.student_id))??'john',
    lessonId:String(tb.lesson_id??''),
    subject:String(tb.subject??''),
    lessonTitle:String(tb.lesson_title??''),
    summaryText:String(tb.summary_text??''),
    verdict:String(tb.verdict??'pass'),
    feedback:String(tb.feedback??''),
    xpAwarded:Number(tb.xp_awarded)||0,
    createdAt:Number(tb.created_at)||0
  }))

  return json({
    students,
    units,
    mastery,
    reviewsDue,
    outbox:outboxStatsRes.results,
    attempts,
    milestones,
    gameStates,
    xpCountsFrom:xpSince(t),
    integritySignals,
    adjustments,
    liveStates,
    liveAttempts,
    techLogs,
    teachbacks,
    openTechLogCount:techLogs.filter(x=>x.status==='OPEN').length,
    links:{
      parentSheet:'https://docs.google.com/spreadsheets/d/1Qr-UL_ewUK3HSuo5dGrWCjeh9ydhvI7I-cVlnlQvDRc/edit',
      archiveSheet:'https://docs.google.com/spreadsheets/d/1PL5HMCGCxI6aDjrQwmG8cYHKDFKo67SlBjy14hkMQjU/edit',
      textbookVault:'https://drive.google.com/drive/folders/1WUfzIOUIk8lxd1FiP8kpyjOl3K7BpgcZ'
    },
    fetchedAt:t
  })
}

// The archive tab lists this many of the newest answers. Own-words answers are read separately, so they never drop off.
export const ARCHIVE_ANSWERS=1000

/** Saved answers for the archive tab, each with the question as it was worded in the lesson version and try he answered.
 *  Only question wording is read from the private half of a lesson: SQL picks it out, so no answer key is ever loaded. */
export async function parentArchive(env:Env,r:Request){
  await verifyParentCookie(env,r)
  const db=env.DB, FROM="SELECT payload_json FROM sheets_sync_outbox WHERE destination='Attempt Archive 2027' AND json_array_length(payload_json)"
  const [studentsRes,markedRes,ownRes]=await Promise.all([
    stmt(db,'SELECT student_id,login_name FROM students').all<Row>(),
    stmt(db,`${FROM}<=9 ORDER BY row_id DESC LIMIT ?`,ARCHIVE_ANSWERS).all<Row>(),
    stmt(db,`${FROM}>9 ORDER BY row_id DESC`).all<Row>()
  ])
  const boys=new Map(studentsRes.results.map(s=>[String(s.student_id),String(s.login_name).toLowerCase()]))
  const all=[...markedRes.results.map(x=>({x,ownWords:false})),...ownRes.results.map(x=>({x,ownWords:true}))].map(({x,ownWords})=>{
    const v=JSON.parse(String(x.payload_json)) as unknown[]
    return {attemptId:String(v[0]),student:boys.get(String(v[1]))??(String(v[3]).startsWith('s_')?'joseph':'john'),ts:Number(v[2])||0,
      lessonId:String(v[3]),version:Number(v[4])||1,questionId:String(v[5]),cycle:Number(v[6])||0,correct:Boolean(v[7]),xp:Number(v[8])||0,
      ownWords,answer:ownWords?String(v[9]):''}
  })
  // A full list may stop in the middle of its oldest day (Malaysia time). That day is left out, so no day shows a part count.
  const full=markedRes.results.length===ARCHIVE_ANSWERS, day=(ts:number)=>Math.floor((ts+28800)/86400)
  const oldest=full?Math.min(...all.filter(a=>!a.ownWords).map(a=>day(a.ts))):-1
  const rows=all.filter(a=>a.ownWords || day(a.ts)>oldest)
  const used=JSON.stringify([...new Set(rows.map(a=>JSON.stringify([a.lessonId,a.version])))].map(x=>JSON.parse(x)))
  const USED='(v.lesson_id,v.version) IN (SELECT json_extract(value,\'$[0]\'),json_extract(value,\'$[1]\') FROM json_each(?))'
  const [lessonsRes,textsRes]=await Promise.all([
    stmt(db,`SELECT v.lesson_id,v.version,json_extract(v.public_json,'$.subject') AS subject,json_extract(v.public_json,'$.title') AS title
      FROM lesson_versions v WHERE ${USED}`,used).all<Row>(),
    stmt(db,`SELECT v.lesson_id,v.version,json_extract(q.value,'$.questionId') AS question_id,0 AS cycle,json_extract(q.value,'$.prompt.text') AS text
      FROM lesson_versions v,json_each(v.public_json,'$.questions') q WHERE ${USED}
      UNION ALL SELECT v.lesson_id,v.version,json_extract(q.value,'$.questionId'),n.key+1,json_extract(n.value,'$.prompt.text')
      FROM lesson_versions v,json_each(v.private_json,'$.questions') q,json_each(q.value,'$.retryVariants') n WHERE ${USED}`,used,used).all<Row>()
  ])
  const lessons=new Map(lessonsRes.results.map(l=>[`${l.lesson_id}|${l.version}`,l]))
  const texts=new Map(textsRes.results.map(q=>[`${q.lesson_id}|${q.version}|${q.question_id}|${q.cycle}`,String(q.text??'')]))
  return json({
    answers:rows.map(({version,questionId,...a})=>{
      const l=lessons.get(`${a.lessonId}|${version}`)
      return {...a,subject:String(l?.subject??''),lessonTitle:String(l?.title??a.lessonId),questionText:texts.get(`${a.lessonId}|${version}|${questionId}|${a.cycle}`)??''}
    }),
    olderLeftOut:full
  })
}

// These five needed their list of choices, but some pupils had to type them until the fix went live. Answers from before
// then were not a fair test, so they count as done but not as right or wrong.
const LIST_FIXED_AT=Date.parse('2026-12-26T06:11:00Z')/1000   // 2:11pm in Malaysia
const HIDDEN_LIST=['j_math_01|pb4','s_math_01|wu2','s_bm_01|pb1','s_bm_01|pb2','s_bm_01|qz3']

/** Per-lesson counts for the overview chart, from every saved answer. "First try" is the first ever answer to a question;
 *  review-day repeats and the review-day question itself are left out. */
export async function parentProgress(env:Env,r:Request){
  await verifyParentCookie(env,r)
  const db=env.DB, t=now(), DAY='(a.submitted_at+28800)/86400', today=Math.floor((t+28800)/86400)
  const [studentsRes,lessonsRes,firstRes,totalsRes,daysRes]=await Promise.all([
    stmt(db,'SELECT student_id,login_name FROM students WHERE active=1').all<Row>(),
    // The newest version of each lesson. One that was withdrawn still counts for a boy who answered it.
    stmt(db,`SELECT lesson_id,MAX(version) AS version,retired_at,json_extract(public_json,'$.subject') AS subject,
      (SELECT COUNT(*) FROM json_each(public_json,'$.questions') q WHERE json_extract(q.value,'$.role')<>'retention') AS questions
      FROM lesson_versions GROUP BY lesson_id`).all<Row>(),
    stmt(db,`WITH ranked AS (SELECT a.student_id,i.lesson_id,i.question_id,a.correct,a.submitted_at,
        ROW_NUMBER() OVER (PARTITION BY a.student_id,i.lesson_id,i.question_id ORDER BY a.submitted_at,i.cycle) AS n
        FROM attempts a JOIN question_instances i USING(instance_id) WHERE i.review_day IS NULL),
      firsts AS (SELECT *,NOT (submitted_at<? AND lesson_id||'|'||question_id IN (SELECT value FROM json_each(?))) AS fair FROM ranked WHERE n=1)
      SELECT student_id,lesson_id,COUNT(*) AS done,SUM(fair) AS marked,SUM(fair AND correct) AS right FROM firsts GROUP BY student_id,lesson_id`,
      LIST_FIXED_AT,JSON.stringify(HIDDEN_LIST)).all<Row>(),
    stmt(db,`SELECT json_extract(payload_json,'$[1]') AS student_id,json_extract(payload_json,'$[3]') AS lesson_id,COUNT(*) AS answers,
      SUM(CASE WHEN json_extract(payload_json,'$[2]')>=? THEN json_extract(payload_json,'$[8]') ELSE 0 END) AS xp
      FROM sheets_sync_outbox WHERE destination='Attempt Archive 2027' GROUP BY 1,2`,xpSince(t)).all<Row>(),
    stmt(db,`SELECT a.student_id,${DAY} AS day,COUNT(DISTINCT i.lesson_id||'|'||i.question_id) AS questions
      FROM attempts a JOIN question_instances i USING(instance_id) WHERE a.submitted_at>=? GROUP BY 1,2`,(today-6)*86400-28800).all<Row>()
  ])
  const boys=new Map(studentsRes.results.map(s=>[String(s.student_id),String(s.login_name).toLowerCase()]))
  const key=(x:Row)=>`${boys.get(String(x.student_id))}|${x.lesson_id}`
  const firsts=new Map(firstRes.results.map(x=>[key(x),x])), totals=new Map(totalsRes.results.map(x=>[key(x),x]))
  return json({
    lessons:lessonsRes.results.map(l=>{
      const lessonId=String(l.lesson_id), student=lessonId.startsWith('s_')?'joseph':'john', k=`${student}|${lessonId}`
      const f=firsts.get(k), n=totals.get(k), questions=Number(l.questions)||0
      return {student,lessonId,subject:String(l.subject??''),lifeQuest:lessonId.includes('_life_'),questions,
        done:Math.min(Number(f?.done)||0,questions),marked:Number(f?.marked)||0,right:Number(f?.right)||0,
        answers:Number(n?.answers)||0,xp:Number(n?.xp)||0,withdrawn:l.retired_at!=null}
    }).filter(l=>!l.withdrawn || l.done>0).map(({withdrawn:_,...l})=>l),
    days:daysRes.results.filter(d=>boys.has(String(d.student_id))).map(d=>({student:boys.get(String(d.student_id)),day:Number(d.day),questions:Number(d.questions)})),
    today
  })
}

export async function parentSaveRewards(env:Env,r:Request,b:Row){
  await verifyParentCookie(env,r)
  shape(b,'studentId milestones')
  const {studentId,milestones}=b
  if(typeof studentId!=='string' || !Array.isArray(milestones) || milestones.length<1 || milestones.length>7) fail(400,'INVALID_REQUEST')
  const st=await stmt(env.DB,'SELECT student_id,year_level FROM students WHERE student_id=? AND active=1',studentId).first<Row>()
  if(!st) fail(404,'NOT_FOUND')
  const t=now()
  await ensureMilestones(env.DB,studentId,String(st.year_level),t)
  const ops:D1PreparedStatement[]=[]
  for(const m of milestones){
    if(!m || typeof m!=='object') fail(400,'INVALID_REQUEST')
    const tier=Number(m.tier), targetXp=Number(m.targetXp)
    const rewardText=typeof m.rewardText==='string'?m.rewardText.trim():''
    const claimed=Boolean(m.claimed)
    if(!Number.isInteger(tier) || tier<1 || tier>7) fail(400,'INVALID_REQUEST')
    if(!Number.isInteger(targetXp) || targetXp<100 || targetXp>500000) fail(400,'INVALID_REQUEST')
    if(!rewardText || [...rewardText].length>200) fail(400,'INVALID_REQUEST')
    ops.push(stmt(env.DB,
      `UPDATE reward_milestones SET target_xp=?,reward_text=?,claimed_at=CASE WHEN ? THEN COALESCE(claimed_at,?) ELSE NULL END,updated_at=? WHERE student_id=? AND tier=?`,
      targetXp,rewardText,claimed?1:0,t,t,studentId,tier
    ))
  }
  await env.DB.batch(ops)
  const updated=await ensureMilestones(env.DB,studentId,String(st.year_level),t)
  return json({
    saved:true,
    milestones:updated.map(m=>({
      tier:Number(m.tier),tierName:String(m.tier_name),targetXp:Number(m.target_xp),
      rewardText:String(m.reward_text),claimedAt:m.claimed_at==null?null:Number(m.claimed_at)
    }))
  })
}

export async function parentAdjustXp(env:Env,r:Request,b:Row){
  await verifyParentCookie(env,r)
  shape(b,'studentId delta reason kind')
  const {studentId,delta,reason,kind}=b
  if(typeof studentId!=='string' || typeof delta!=='number' || !Number.isInteger(delta) || delta===0 || delta<-2500 || delta>500) fail(400,'INVALID_REQUEST')
  if(typeof reason!=='string' || reason.trim().length<2 || [...reason.trim()].length>200) fail(400,'INVALID_REQUEST')
  if(kind!=='fraud_penalty' && kind!=='parent_bonus' && kind!=='parent_penalty') fail(400,'INVALID_REQUEST')
  const st=await stmt(env.DB,'SELECT student_id FROM students WHERE student_id=? AND active=1',studentId).first<Row>()
  if(!st) fail(404,'NOT_FOUND')
  const t=now()
  const ops:D1PreparedStatement[]=[
    stmt(env.DB,'INSERT INTO xp_adjustments VALUES(?,?,?,?,?,?)',crypto.randomUUID(),studentId,delta,reason.trim(),kind,t)
  ]
  if(kind==='fraud_penalty' && delta<0){
    const gs=await getGameState(env.DB,studentId,t)
    ops.push(stmt(env.DB,`INSERT INTO student_game_state(student_id,streak,best_streak,fraud_warn_week,fraud_warnings_used,updated_at)
      VALUES(?,0,?,?,?,?) ON CONFLICT(student_id) DO UPDATE SET streak=0,updated_at=excluded.updated_at,
        best_streak=CASE WHEN student_game_state.updated_at<? THEN 0 ELSE student_game_state.best_streak END`,
      studentId,gs.bestStreak,gs.fraudWarnWeek,gs.fraudWarningsUsed,t,xpSince(t)))
  }
  await env.DB.batch(ops)
  const xpTotal=await getTotalXp(env.DB,studentId,t)
  return json({adjusted:true,studentId,delta,xpTotal})
}
