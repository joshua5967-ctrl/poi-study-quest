import {fail,json,now,shape,stmt} from './core.ts'
import type {Row,Student} from './core.ts'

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

export async function lockMode(db:D1Database,s:Student,b:Row,t=now()){
  shape(b,'instanceId mode')
  const {instanceId,mode}=b
  if(typeof instanceId!=='string' || (mode!=='fitb' && mode!=='mtpc')) fail(400,'INVALID_REQUEST')
  const inst=await stmt(db,'SELECT instance_id,closed_at FROM question_instances WHERE instance_id=? AND student_id=?',instanceId,s.student_id).first<Row>()
  if(!inst || inst.closed_at!==null) fail(404,'NOT_FOUND')
  const existing=await stmt(db,'SELECT mode FROM instance_modes WHERE instance_id=?',instanceId).first<Row>()
  if(existing) return json({instanceId,mode:String(existing.mode),locked:true,alreadyLocked:true})
  await stmt(db,'INSERT OR IGNORE INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,0,?)',instanceId,s.student_id,mode,t).run()
  return json({instanceId,mode,locked:true,alreadyLocked:false})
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
