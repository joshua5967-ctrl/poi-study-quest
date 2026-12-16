import {digest,equal,fail,json,now,random,shape,sign,stmt} from './core.ts'
import type {Env,Row} from './core.ts'

const parentCookie=(r:Request)=>r.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-poi-parent=([0-9]+\.[a-f0-9]{16}\.[a-f0-9]{64})(?:;|$)/)?.[1]??''

async function verifyParentCookie(env:Env,r:Request){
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
  const [studentsRes,masteryRes,reviewsRes,outboxStatsRes,attemptsRes,lessonsRes]=await Promise.all([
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
    stmt(db,'SELECT lesson_id,skill_id,public_json FROM lesson_versions WHERE retired_at IS NULL ORDER BY lesson_id').all<Row>()
  ])

  const studentById=new Map<string,string>()
  const students=studentsRes.results.map(s=>{
    const key=String(s.login_name||'').toLowerCase()
    studentById.set(String(s.student_id),key)
    return {studentId:s.student_id,loginName:key,yearLevel:s.year_level}
  })

  const units=lessonsRes.results.map(l=>{
    const pub=JSON.parse(String(l.public_json)) as Row
    const lid=String(l.lesson_id)
    const student=lid.startsWith('s_')?'joseph':'john'
    const qCount=Array.isArray(pub.questions)?pub.questions.length:0
    return {
      student,
      lessonId:lid,
      skillId:String(l.skill_id),
      subject:String(pub.subject||''),
      title:String(pub.title||''),
      tier:lid.includes('_life_')?'Open Reflection':(pub.secondary?'Secondary MCQ':(lid.includes('_zh_')?'Prime + Verbal/Writing':'Prime')),
      questions:qCount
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

  return json({
    students,
    units,
    mastery,
    reviewsDue,
    outbox:outboxStatsRes.results,
    attempts,
    fetchedAt:t
  })
}
