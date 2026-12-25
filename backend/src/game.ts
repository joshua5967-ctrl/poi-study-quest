import {day,fail,json,now,shape,stmt} from './core.ts'
import type {Row,Student} from './core.ts'
import {isFitbEligible,isSecondarySubject,modeFor} from './schedule.ts'

export function isSoftLaunchNoLossWeek(t=now()):boolean{
  const d=day(t)
  return d>='2026-12-21' && d<='2026-12-27'
}

// Fresh start: Monday 28 Dec 2026, 00:00 Malaysia time. From this moment the new XP amounts apply, and only XP and
// streaks dated from this moment count. Older rows are never changed or deleted: they still show that a question was paid.
export const XP_RESET_AT=1798387200

// Totals and streaks count from here (0 = everything, before the fresh start).
export function xpSince(t:number):number{
  return t>=XP_RESET_AT?XP_RESET_AT:0
}

// The XP rules in force at `t`. The app writes its rules text from these same numbers.
export function xpRules(t:number){
  const fresh=t>=XP_RESET_AT, noLoss=isSoftLaunchNoLossWeek(t)
  return fresh
    ?{fitb:{first:20,second:5,firstLoss:10,secondLoss:0},mtpc:{first:10,second:2,firstLoss:5,secondLoss:0},streakFrom:10,streakTopPct:20}
    :{fitb:{first:40,second:25,firstLoss:noLoss?0:10,secondLoss:noLoss?0:15},mtpc:{first:20,second:10,firstLoss:noLoss?0:5,secondLoss:noLoss?0:10},streakFrom:4,streakTopPct:50}
}

// The "XP starts fresh" line is shown during the first week, 28 Dec to 3 Jan.
export function isFreshStartWeek(t:number):boolean{
  return t>=XP_RESET_AT && t<XP_RESET_AT+7*86400
}

export const DEFAULT_MILESTONES_JOHN=[
  {tier:1,tierName:'Starter Spark',targetXp:800,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:2,tierName:'Steady Climber',targetXp:1600,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:3,tierName:'Pilot Champion',targetXp:3200,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:4,tierName:'Term Warrior',targetXp:6500,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:5,tierName:'Semester Master',targetXp:10000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:6,tierName:'Half-Year Legend',targetXp:20000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:7,tierName:'2027 Grand Scholar',targetXp:36000,rewardText:'??? Mystery Grand Reward (Revealed by Mom & Dad)'}
]

export const DEFAULT_MILESTONES_JOSEPH=[
  {tier:1,tierName:'Starter Spark',targetXp:1000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:2,tierName:'Steady Climber',targetXp:2000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:3,tierName:'Pilot Champion',targetXp:4000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:4,tierName:'Term Warrior',targetXp:8000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:5,tierName:'Semester Master',targetXp:12000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:6,tierName:'Half-Year Legend',targetXp:24000,rewardText:'??? Mystery Reward (Revealed by Mom & Dad)'},
  {tier:7,tierName:'2027 Grand Scholar',targetXp:44000,rewardText:'??? Mystery Grand Reward (Revealed by Mom & Dad)'}
]

// +10% on the first bonus answer, then +10% more for each one after it, up to the top.
export function streakBonusPct(streakAfter:number,t:number):number{
  const {streakFrom,streakTopPct}=xpRules(t)
  return streakAfter<streakFrom?0:Math.min(streakTopPct,10*(streakAfter-streakFrom+1))
}

export function isoWeek(epochSec:number):string{
  const d=new Date((epochSec+28800)*1000)
  const date=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()))
  const dayNum=date.getUTCDay()||7
  date.setUTCDate(date.getUTCDate()+4-dayNum)
  const yearStart=new Date(Date.UTC(date.getUTCFullYear(),0,1))
  const weekNo=Math.ceil((((date.getTime()-yearStart.getTime())/86400000)+1)/7)
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2,'0')}`
}

export function levenshtein1(a:string,b:string):boolean{
  if(a===b) return false
  if(Math.abs(a.length-b.length)>1) return false
  if(a.length<4 || b.length<4) return false
  if(/^[0-9.,/\-+\s]+$/.test(a) || /^[0-9.,/\-+\s]+$/.test(b)) return false
  // A different number or sign is a wrong answer, not a spelling slip ("36 cm" for "32 cm", "9 m" for "-9 m").
  const numbers=(v:string)=>(v.match(/[-+]?\d+/g)??[]).join(' ')
  if(numbers(a)!==numbers(b)) return false
  let i=0,j=0,edits=0
  while(i<a.length && j<b.length){
    if(a[i]===b[j]){i++;j++;continue}
    edits++
    if(edits>1) return false
    if(a.length>b.length) i++
    else if(b.length>a.length) j++
    else {i++;j++}
  }
  if(i<a.length || j<b.length) edits++
  return edits===1
}

export async function ensureMilestones(db:D1Database,studentId:string,yearLevel:string,t=now()){
  const existing=(await stmt(db,'SELECT tier,tier_name,target_xp,reward_text,claimed_at,updated_at FROM reward_milestones WHERE student_id=? ORDER BY tier',studentId).all<Row>()).results
  if(existing.length>=7) return existing
  const defaults=yearLevel==='Tingkatan 1'?DEFAULT_MILESTONES_JOSEPH:DEFAULT_MILESTONES_JOHN
  await db.batch(defaults.map(m=>stmt(db,
    'INSERT OR IGNORE INTO reward_milestones(student_id,tier,tier_name,target_xp,reward_text,claimed_at,updated_at) VALUES(?,?,?,?,?,NULL,?)',
    studentId,m.tier,m.tierName,m.targetXp,m.rewardText,t
  )))
  return (await stmt(db,'SELECT tier,tier_name,target_xp,reward_text,claimed_at,updated_at FROM reward_milestones WHERE student_id=? ORDER BY tier',studentId).all<Row>()).results
}

export async function getGameState(db:D1Database,studentId:string,t=now()){
  const week=isoWeek(t)
  const row=await stmt(db,'SELECT streak,best_streak,fraud_warn_week,fraud_warnings_used,updated_at FROM student_game_state WHERE student_id=?',studentId).first<Row>()
  if(!row) return {streak:0,bestStreak:0,fraudWarnWeek:week,fraudWarningsUsed:0}
  const sameWeek=row.fraud_warn_week===week
  const old=Number(row.updated_at)<xpSince(t)
  return {
    streak:old?0:Number(row.streak)||0,
    bestStreak:old?0:Number(row.best_streak)||0,
    fraudWarnWeek:week,
    fraudWarningsUsed:sameWeek?(Number(row.fraud_warnings_used)||0):0
  }
}

// The one XP total: used by the student page, the parent page and the Parent Tracker sheet.
// Bind student, xpSince, student, xpSince.
export const TOTAL_XP_SQL=`MAX(0,
    COALESCE((SELECT SUM(delta) FROM xp_ledger WHERE student_id=? AND awarded_at>=?),0) +
    COALESCE((SELECT SUM(delta) FROM xp_adjustments WHERE student_id=? AND created_at>=?),0))`

export async function getTotalXp(db:D1Database,studentId:string,t:number):Promise<number>{
  const since=xpSince(t)
  const row=await stmt(db,`SELECT ${TOTAL_XP_SQL} AS total`,studentId,since,studentId,since).first<Row>()
  return Number(row?.total)||0
}

export async function getLessonMtpcStats(db:D1Database,studentId:string,lessonId:string,pub:Row){
  const questions=Array.isArray(pub.questions)?(pub.questions as Row[]):[]
  const eligibleIds=new Set<string>()
  let fitbPool=0
  for(const q of questions){
    if(q.role==='retention' || q.role==='stretch') continue
    if(q.prompt?.kind==='text'){
      fitbPool++
    }else if(isFitbEligible(q.prompt)){
      fitbPool++
      eligibleIds.add(String(q.questionId))
    }
  }
  const mtpcCap=Math.max(1,Math.floor(eligibleIds.size/2))
  // First tries only: a retry that has to show its list must not use up one of the pupil's own Multiple Choice picks.
  const rows=(await stmt(db,`SELECT DISTINCT i.question_id FROM instance_modes m
    JOIN question_instances i USING(instance_id)
    WHERE m.student_id=? AND i.lesson_id=? AND m.mode='mtpc' AND i.cycle=0`,studentId,lessonId).all<Row>()).results
  let mtpcUsed=0
  for(const r of rows){
    if(eligibleIds.has(String(r.question_id))) mtpcUsed++
  }
  return {mtpcUsed,mtpcCap}
}

export async function lockMode(db:D1Database,s:Student,b:Row,t=now()){
  shape(b,'instanceId mode')
  const {instanceId,mode}=b
  if(typeof instanceId!=='string' || (mode!=='fitb' && mode!=='mtpc')) fail(400,'INVALID_REQUEST')
  const inst=await stmt(db,`SELECT i.instance_id,i.lesson_id,i.question_id,i.cycle,i.closed_at,v.public_json,v.private_json
    FROM question_instances i JOIN lesson_versions v USING(lesson_id,version)
    WHERE i.instance_id=? AND i.student_id=?`,instanceId,s.student_id).first<Row>()
  if(!inst || inst.closed_at!==null) fail(404,'NOT_FOUND')
  const pub=JSON.parse(String(inst.public_json)) as Row
  const {mtpcUsed,mtpcCap}=await getLessonMtpcStats(db,s.student_id,String(inst.lesson_id),pub)

  const baseQ=(pub.questions as Row[]).find(x=>x.questionId===inst.question_id)
  const priv=JSON.parse(String(inst.private_json)) as Row
  const keyQ=(priv.questions as Row[]).find(x=>x.questionId===inst.question_id)
  const srcPrompt=Number(inst.cycle)>0 && keyQ?.retryVariants?.[Number(inst.cycle)-1]?.prompt
    ?keyQ.retryVariants[Number(inst.cycle)-1].prompt
    :baseQ?.prompt
  const existing=await stmt(db,'SELECT mode FROM instance_modes WHERE instance_id=?',instanceId).first<Row>()
  if(existing) return json({instanceId,mode:modeFor(srcPrompt,existing.mode),locked:true,alreadyLocked:true,mtpcUsed,mtpcCap})
  const secondary=isSecondarySubject(String(pub.subject??''))
  const fitbOk=isFitbEligible(srcPrompt)

  const needsTeachback=Number(inst.cycle)===0 && baseQ?.role==='diagnostic' && baseQ?.prompt?.kind!=='reflection'
  if(needsTeachback){
    const passedTb=await stmt(db,
      "SELECT 1 FROM reading_teachbacks WHERE student_id=? AND lesson_id=? AND verdict='pass' LIMIT 1",
      s.student_id,String(inst.lesson_id)).first<Row>()
    if(!passedTb) fail(409,'TEACHBACK_REQUIRED')
  }

  let finalMode:'fitb'|'mtpc'=mode
  if(srcPrompt?.kind==='text'){
    finalMode='fitb'
  }else if(srcPrompt?.kind==='choice' && !fitbOk){
    finalMode='mtpc'
  }else if(secondary && srcPrompt?.kind==='choice'){
    finalMode='mtpc'
  }else if(finalMode==='mtpc' && !secondary && fitbOk && mtpcUsed>=mtpcCap){
    fail(409,'MTPC_CAP_REACHED')
  }

  await db.batch([
    stmt(db,'INSERT OR IGNORE INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,0,?)',instanceId,s.student_id,finalMode,t),
    stmt(db,'INSERT OR IGNORE INTO quiz_locks(instance_id,student_id,locked_at) VALUES(?,?,?)',instanceId,s.student_id,t)
  ])
  const committed=await stmt(db,'SELECT mode FROM instance_modes WHERE instance_id=?',instanceId).first<Row>()
  const winningMode=(committed?.mode==='fitb' || committed?.mode==='mtpc')?committed.mode:finalMode
  const refreshed=await getLessonMtpcStats(db,s.student_id,String(inst.lesson_id),pub)
  return json({instanceId,mode:winningMode,locked:true,alreadyLocked:winningMode!==finalMode,mtpcUsed:refreshed.mtpcUsed,mtpcCap:refreshed.mtpcCap})
}

export async function lockQuiz(db:D1Database,s:Student,b:Row,t=now()){
  shape(b,'instanceId')
  const {instanceId}=b
  if(typeof instanceId!=='string' || !instanceId) fail(400,'INVALID_REQUEST')
  const inst=await stmt(db,`SELECT i.instance_id,i.lesson_id,i.question_id,i.cycle,i.closed_at,v.public_json
    FROM question_instances i JOIN lesson_versions v USING(lesson_id,version)
    WHERE i.instance_id=? AND i.student_id=?`,instanceId,s.student_id).first<Row>()
  if(!inst || inst.closed_at!==null) fail(404,'NOT_FOUND')
  const pub=JSON.parse(String(inst.public_json)) as Row
  const baseQ=(pub.questions as Row[]|undefined)?.find(x=>x.questionId===inst.question_id)
  const needsTeachback=Number(inst.cycle)===0 && baseQ?.role==='diagnostic' && baseQ?.prompt?.kind!=='reflection'
  if(needsTeachback){
    const passedTb=await stmt(db,
      "SELECT 1 FROM reading_teachbacks WHERE student_id=? AND lesson_id=? AND verdict='pass' LIMIT 1",
      s.student_id,String(inst.lesson_id)).first<Row>()
    if(!passedTb) fail(409,'TEACHBACK_REQUIRED')
  }
  await stmt(db,'INSERT OR IGNORE INTO quiz_locks(instance_id,student_id,locked_at) VALUES(?,?,?)',instanceId,s.student_id,t).run()
  return json({instanceId,quizLocked:true,lockedAt:t})
}

export async function reportFraud(db:D1Database,s:Student,b:Row,t=now()){
  shape(b,'instanceId signal')
  const {instanceId,signal}=b
  if(typeof instanceId!=='string' || typeof signal!=='string' || signal.length>64) fail(400,'INVALID_REQUEST')
  const gs=await getGameState(db,s.student_id,t)
  const nextCount=gs.fraudWarningsUsed+1
  const codePrefix=gs.fraudWarningsUsed===0?'fraud_warn:':'fraud_review:'
  await db.batch([
    stmt(db,'INSERT INTO integrity_signals VALUES(?,?,?,?,?)',(gs.fraudWarningsUsed===0?'fwarn-':'frev-')+crypto.randomUUID(),s.student_id,instanceId,codePrefix+signal,t),
    stmt(db,`INSERT INTO student_game_state(student_id,streak,best_streak,fraud_warn_week,fraud_warnings_used,updated_at)
      VALUES(?,?,?,?,?,?) ON CONFLICT(student_id) DO UPDATE SET fraud_warn_week=excluded.fraud_warn_week,fraud_warnings_used=excluded.fraud_warnings_used,updated_at=excluded.updated_at,
        streak=CASE WHEN student_game_state.updated_at<? THEN 0 ELSE student_game_state.streak END,
        best_streak=CASE WHEN student_game_state.updated_at<? THEN 0 ELSE student_game_state.best_streak END`,
      s.student_id,gs.streak,gs.bestStreak,gs.fraudWarnWeek,nextCount,t,xpSince(t),xpSince(t))
  ])
  if(gs.fraudWarningsUsed===0){
    return json({
      action:'warning',
      warningsUsed:1,
      penaltyXp:0,
      requiresParentApproval:true,
      message:'⚠️ Fair-Play Reminder (1 of 1 this week): Focus stayed away from the quiz. Please answer honestly in your own words — Mum & Dad can review repeated alerts.'
    })
  }
  return json({
    action:'flagged',
    warningsUsed:nextCount,
    penaltyXp:0,
    requiresParentApproval:true,
    message:'🔎 Fair-Play Flag Logged for Mum & Dad: No XP was deducted automatically. Parents will review this alert before deciding on any penalty.'
  })
}

export async function updateLiveState(db:D1Database,s:Student,b:Row,t=now()){
  shape(b,'instanceId stage draftAnswer')
  const {instanceId,stage,draftAnswer}=b
  if(typeof instanceId!=='string' || typeof stage!=='string' || typeof draftAnswer!=='string') fail(400,'INVALID_REQUEST')
  if(!['tutor','confirm','quiz','idle'].includes(stage)) fail(400,'INVALID_REQUEST')
  const safeDraft=[...draftAnswer].slice(0,500).join('')
  let lessonId='',subject='',questionId='',questionText='',optionsJson='[]',mode=''
  if(instanceId){
    const inst=await stmt(db,`SELECT i.lesson_id,i.question_id,i.cycle,v.public_json,v.private_json,m.mode
      FROM question_instances i
      JOIN lesson_versions v USING(lesson_id,version)
      LEFT JOIN instance_modes m USING(instance_id)
      WHERE i.instance_id=? AND i.student_id=?`,instanceId,s.student_id).first<Row>()
    if(inst){
      lessonId=String(inst.lesson_id??'')
      questionId=String(inst.question_id??'')
      mode=String(inst.mode??'')
      const pub=JSON.parse(String(inst.public_json)) as Row
      subject=String(pub.subject??'')
      const baseQ=(pub.questions as Row[]|undefined)?.find(x=>x.questionId===inst.question_id)
      let srcPrompt=baseQ?.prompt as Row|undefined
      if(Number(inst.cycle)>0 && inst.private_json){
        const priv=JSON.parse(String(inst.private_json)) as Row
        const keyQ=(priv.questions as Row[]|undefined)?.find(x=>x.questionId===inst.question_id)
        const rv=keyQ?.retryVariants?.[Number(inst.cycle)-1]?.prompt as Row|undefined
        if(rv) srcPrompt=rv
      }
      mode=modeFor(srcPrompt,mode)??''
      questionText=String(srcPrompt?.text??'')
      if(Array.isArray(srcPrompt?.options)) optionsJson=JSON.stringify(srcPrompt.options)
    }
  }
  await stmt(db,`INSERT INTO student_live_state(student_id,instance_id,lesson_id,subject,question_id,question_text,options_json,stage,mode,draft_answer,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(student_id) DO UPDATE SET
      instance_id=excluded.instance_id,lesson_id=excluded.lesson_id,subject=excluded.subject,
      question_id=excluded.question_id,question_text=excluded.question_text,options_json=excluded.options_json,
      stage=excluded.stage,mode=excluded.mode,draft_answer=excluded.draft_answer,updated_at=excluded.updated_at`,
    s.student_id,instanceId,lessonId,subject,questionId,questionText,optionsJson,stage,mode,safeDraft,t).run()
  return json({ok:true,updatedAt:t})
}
