import {fail,json,now,shape,stmt} from './core.ts'
import type {Row,Student} from './core.ts'
import {isFitbEligible,isSecondarySubject} from './schedule.ts'

export const DEFAULT_MILESTONES_JOHN=[
  {tier:1,tierName:'Starter Spark',targetXp:800,rewardText:'Pick weekend dessert or +30 min hobby time'},
  {tier:2,tierName:'Steady Climber',targetXp:1600,rewardText:'Choose Sunday family meal or RM 25 book/stationery credit'},
  {tier:3,tierName:'Pilot Champion',targetXp:3200,rewardText:'Movie outing or RM 50 toy / Lego fund'},
  {tier:4,tierName:'Term Warrior',targetXp:6500,rewardText:'Special activity outing or RM 100 wish-list item'},
  {tier:5,tierName:'Semester Master',targetXp:10000,rewardText:'Major milestone gift (RM 150) + celebration dinner'},
  {tier:6,tierName:'Half-Year Legend',targetXp:20000,rewardText:'Big family experience or hobby upgrade'},
  {tier:7,tierName:'2027 Grand Scholar',targetXp:36000,rewardText:'Year-end grand reward (fill in Mom & Dad target!)'}
]

export const DEFAULT_MILESTONES_JOSEPH=[
  {tier:1,tierName:'Starter Spark',targetXp:1000,rewardText:'Pick weekend dessert or +30 min hobby time'},
  {tier:2,tierName:'Steady Climber',targetXp:2000,rewardText:'Choose Sunday family meal or RM 30 book/hobby credit'},
  {tier:3,tierName:'Pilot Champion',targetXp:4000,rewardText:'Movie outing or RM 60 coding / Lego / book fund'},
  {tier:4,tierName:'Term Warrior',targetXp:8000,rewardText:'Special activity outing or RM 100 wish-list item'},
  {tier:5,tierName:'Semester Master',targetXp:12000,rewardText:'Major milestone gift (RM 180) + celebration dinner'},
  {tier:6,tierName:'Half-Year Legend',targetXp:24000,rewardText:'Big family experience or tech/hobby upgrade'},
  {tier:7,tierName:'2027 Grand Scholar',targetXp:44000,rewardText:'Year-end grand reward (fill in Mom & Dad target!)'}
]

export function streakMultiplier(streakAfter:number):number{
  if(streakAfter<=3) return 1.0
  return Math.min(1.5,Number((1.0+0.1*(streakAfter-3)).toFixed(1)))
}

export function streakBonusPct(streakAfter:number):number{
  return Math.round((streakMultiplier(streakAfter)-1)*100)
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
  const row=await stmt(db,'SELECT streak,best_streak,fraud_warn_week,fraud_warnings_used FROM student_game_state WHERE student_id=?',studentId).first<Row>()
  if(!row) return {streak:0,bestStreak:0,fraudWarnWeek:week,fraudWarningsUsed:0}
  const sameWeek=row.fraud_warn_week===week
  return {
    streak:Number(row.streak)||0,
    bestStreak:Number(row.best_streak)||0,
    fraudWarnWeek:week,
    fraudWarningsUsed:sameWeek?(Number(row.fraud_warnings_used)||0):0
  }
}

export async function getTotalXp(db:D1Database,studentId:string):Promise<number>{
  const row=await stmt(db,`SELECT MAX(0,
    COALESCE((SELECT SUM(delta) FROM xp_ledger WHERE student_id=?),0) +
    COALESCE((SELECT SUM(delta) FROM xp_adjustments WHERE student_id=?),0)
  ) AS total`,studentId,studentId).first<Row>()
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
  const rows=(await stmt(db,`SELECT DISTINCT i.question_id FROM instance_modes m
    JOIN question_instances i USING(instance_id)
    WHERE m.student_id=? AND i.lesson_id=? AND m.mode='mtpc'`,studentId,lessonId).all<Row>()).results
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
  const existing=await stmt(db,'SELECT mode FROM instance_modes WHERE instance_id=?',instanceId).first<Row>()
  if(existing) return json({instanceId,mode:String(existing.mode),locked:true,alreadyLocked:true,mtpcUsed,mtpcCap})

  const baseQ=(pub.questions as Row[]).find(x=>x.questionId===inst.question_id)
  const priv=JSON.parse(String(inst.private_json)) as Row
  const keyQ=(priv.questions as Row[]).find(x=>x.questionId===inst.question_id)
  const srcPrompt=Number(inst.cycle)>0 && keyQ?.retryVariants?.[Number(inst.cycle)-1]?.prompt
    ?keyQ.retryVariants[Number(inst.cycle)-1].prompt
    :baseQ?.prompt
  const secondary=isSecondarySubject(String(pub.subject??''))
  const fitbOk=isFitbEligible(srcPrompt)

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

  await stmt(db,'INSERT OR IGNORE INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,0,?)',instanceId,s.student_id,finalMode,t).run()
  const countsTowardCap=!secondary && fitbOk && baseQ?.role!=='stretch' && baseQ?.role!=='retention'
  const nextUsed=(finalMode==='mtpc' && countsTowardCap)?mtpcUsed+1:mtpcUsed
  return json({instanceId,mode:finalMode,locked:true,alreadyLocked:false,mtpcUsed:nextUsed,mtpcCap})
}

export async function reportFraud(db:D1Database,s:Student,b:Row,t=now()){
  shape(b,'instanceId signal')
  const {instanceId,signal}=b
  if(typeof instanceId!=='string' || typeof signal!=='string' || signal.length>64) fail(400,'INVALID_REQUEST')
  const gs=await getGameState(db,s.student_id,t)
  if(gs.fraudWarningsUsed===0){
    await db.batch([
      stmt(db,'INSERT INTO integrity_signals VALUES(?,?,?,?,?)','fwarn-'+crypto.randomUUID(),s.student_id,instanceId,'fraud_warn:'+signal,t),
      stmt(db,`INSERT INTO student_game_state(student_id,streak,best_streak,fraud_warn_week,fraud_warnings_used,updated_at)
        VALUES(?,?,?,?,1,?) ON CONFLICT(student_id) DO UPDATE SET fraud_warn_week=excluded.fraud_warn_week,fraud_warnings_used=1,updated_at=excluded.updated_at`,
        s.student_id,gs.streak,gs.bestStreak,gs.fraudWarnWeek,t)
    ])
    return json({
      action:'warning',
      warningsUsed:1,
      penaltyXp:0,
      nextPenaltyXp:150,
      message:'⚠️ Fair-Play Warning (1 of 1 this week): Suspicious activity detected. Cheating on 1 question costs −150 XP (up to 1 full week of XP for confirmed fraud). Please answer honestly!'
    })
  }
  const penalty=-150
  await db.batch([
    stmt(db,'INSERT INTO integrity_signals VALUES(?,?,?,?,?)','fded-'+crypto.randomUUID(),s.student_id,instanceId,'fraud_deduct:'+signal,t),
    stmt(db,'INSERT INTO xp_adjustments VALUES(?,?,?,?,?,?)',crypto.randomUUID(),s.student_id,penalty,'Auto fraud deduction (1 question: '+signal+')','fraud_penalty',t),
    stmt(db,`INSERT INTO student_game_state(student_id,streak,best_streak,fraud_warn_week,fraud_warnings_used,updated_at)
      VALUES(?,0,?,?,?,?) ON CONFLICT(student_id) DO UPDATE SET streak=0,fraud_warn_week=excluded.fraud_warn_week,fraud_warnings_used=excluded.fraud_warnings_used,updated_at=excluded.updated_at`,
      s.student_id,gs.bestStreak,gs.fraudWarnWeek,gs.fraudWarningsUsed+1,t)
  ])
  const xpTotal=await getTotalXp(db,s.student_id)
  return json({
    action:'deducted',
    warningsUsed:gs.fraudWarningsUsed+1,
    penaltyXp:150,
    xpTotal,
    streak:0,
    message:'🚨 Fair-Play Penalty: −150 XP deducted for repeated suspicious activity this week. Your winning streak has been reset to 0.'
  })
}
