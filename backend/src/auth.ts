import {digest,equal,fail,json,now,passwordHash,random,shape,stmt} from './core.ts'
import type {Row,Student} from './core.ts'
const cookie=(r:Request)=>r.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-poi=([a-f0-9]{64})(?:;|$)/)?.[1]??''
export async function authenticate(db:D1Database,r:Request){
  const s=await stmt(db,'SELECT s.student_id,s.year_level,s.revision FROM students s JOIN auth_sessions a USING(student_id) WHERE token_hash=? AND active=1 AND revoked_at IS NULL AND expires_at>?',await digest(cookie(r)),now()).first<Student>()
  if(!s) fail(401,'UNAUTHENTICATED')
  return s
}
export async function login(db:D1Database,r:Request,b:Row){
  shape(b,'loginName password')
  const {loginName,password}=b
  if(typeof loginName!=='string'||typeof password!=='string') fail(400,'INVALID_REQUEST')
  if(!loginName||!password||[...loginName].length>64||[...password].length>256) fail(401,'INVALID_LOGIN')
  const t=now(), end=t+600
  const buckets=await Promise.all(['user:'+loginName,'net:'+(r.headers.get('CF-Connecting-IP')??'local')].map(digest))
  const limits=await db.batch<{hits:number,until_at:number}>([
    stmt(db,'DELETE FROM login_limits WHERE until_at<=?',t),
    ...buckets.map(k=>stmt(db,'INSERT INTO login_limits VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits,until_at',k,end))
  ])
  for(const [i,limit] of [12,60].entries()){
    const row=limits[i+1].results[0]
    if(row.hits>limit) fail(429,'RATE_LIMITED',{'Retry-After':String(row.until_at-t)})
  }
  const s=await stmt(db,'SELECT * FROM students WHERE login_name=? AND active=1',loginName).first<Row>()
  const computed=await passwordHash(password,s?.password_hash.split(':')[0])
  if(!s || !equal(computed,s.password_hash)) fail(401,'INVALID_LOGIN')
  const token=random(),expiresAt=t+43200
  await db.batch([
    stmt(db,'UPDATE auth_sessions SET revoked_at=? WHERE token_hash=?',t,await digest(cookie(r))),
    stmt(db,'INSERT INTO auth_sessions VALUES(?,?,?,?,NULL)',await digest(token),s.student_id,t,expiresAt)
  ])
  return json({studentId:s.student_id,expiresAt},{'Set-Cookie':'__Host-poi='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'})
}
export async function logout(db:D1Database,r:Request){
  const token=cookie(r)
  if(token) await stmt(db,'UPDATE auth_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL',now(),await digest(token)).run()
  return json({loggedOut:true},{'Set-Cookie':'__Host-poi=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})
}
