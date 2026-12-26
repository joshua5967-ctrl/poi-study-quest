import {authenticate,login,logout} from './auth.ts'
import {digest,equal,fail,json,shape} from './core.ts'
import type {Env,Row} from './core.ts'
import {parseUnique} from './json.ts'
import {daily,demoLessons,summary} from './lessons.ts'
import {lockMode,lockQuiz,reportFraud,updateLiveState} from './game.ts'
import {readingExample,submitTeachback,tutorHelp} from './ai.ts'
import {libraryFor} from './library.ts'
import {parentAdjustXp,parentArchive,parentLogin,parentLogout,parentOverview,parentProgress,parentSaveRewards,verifyParentCookie} from './parent.ts'
import {parentResolveTechLog,reportTechIssue,safeSkipQuestion} from './support.ts'
import {submit} from './grading.ts'
import {sync} from './sync.ts'

async function read(r:Request):Promise<Row>{
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(r.headers.get('Content-Type')??'')) fail(415,'UNSUPPORTED_MEDIA_TYPE')
  const reader=r.body?.getReader()
  if(!reader) fail(400,'INVALID_REQUEST')
  const bytes=new Uint8Array(8192)
  let length=0
  while(true){
    const {done,value}=await reader.read()
    if(done) break
    if(length+value.length>8192) fail(413,'TOO_LARGE')
    bytes.set(value,length)
    length+=value.length
  }
  try{
    const body=parseUnique(new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(bytes.subarray(0,length)))
    if(body && typeof body==='object' && !Array.isArray(body)) return body
  }catch {}
  fail(400,'INVALID_REQUEST')
}
const routes=['/api/auth/login','/api/session/daily','/api/attempt/submit','/api/dashboard/summary','/api/sync/sheets','/api/auth/logout','/api/demo/lessons','/api/library/reference','/api/parent/login','/api/parent/logout','/api/parent/overview','/api/attempt/mode','/api/attempt/fraud','/api/parent/rewards','/api/parent/penalty','/api/tutor/help','/api/session/live','/api/support/report','/api/support/safe-skip','/api/parent/tech-resolve','/api/session/lock-quiz','/api/tutor/teachback','/api/tutor/reading-example','/api/parent/archive','/api/parent/progress']
async function handle(r:Request,env:Env){
  const url=new URL(r.url), route=routes.indexOf(url.pathname)
  const local=env.LOCAL_DEMO==='true' && ['localhost','127.0.0.1'].includes(url.hostname)
  if(!local && (url.protocol!=='https:' || url.origin!==env.APP_ORIGIN)) fail(403,'FORBIDDEN')
  if(r.url.includes('?')) fail(400,'INVALID_REQUEST')
  if(route<0 || (route===6 && env.ALLOW_DEMO_PREVIEW!=='true')) fail(404,'NOT_FOUND')
  const Allow=(route===3 || route===6 || route===7 || route===10 || route===23 || route===24)?'GET':'POST'
  if(r.method!==Allow) fail(405,'METHOD_NOT_ALLOWED',{Allow})
  const origin=r.headers.get('Origin')
  if(route===6){
    if(origin!==null && origin!==env.APP_ORIGIN) fail(403,'FORBIDDEN')
    await verifyParentCookie(env,r)
    return json(await demoLessons(env.DB,env.ATTEMPT_SECRET))
  }
  if(route===4){
    if(origin!==null || r.headers.has('Cookie')) fail(403,'FORBIDDEN')
    if(!env.SYNC_TOKEN || env.SYNC_TOKEN.length<32 || !equal(await digest(r.headers.get('Authorization')??''),await digest('Bearer '+env.SYNC_TOKEN))) fail(401,'UNAUTHENTICATED')
    if(env.SYNC_SCOPE!=='sheets:sync') fail(403,'FORBIDDEN')
    const b=await read(r)
    shape(b,'limit')
    if(!Number.isInteger(b.limit)||b.limit<1||b.limit>100) fail(400,'INVALID_REQUEST')
    return json(await sync(env,b.limit))
  }
  if((Allow==='POST'||origin!==null) && origin!==env.APP_ORIGIN) fail(403,'FORBIDDEN')
  if(route===8) return parentLogin(env,r,await read(r))
  if(route===9){
    shape(await read(r),'')
    return parentLogout()
  }
  if(route===10) return parentOverview(env,r)
  if(route===23) return parentArchive(env,r)
  if(route===24) return parentProgress(env,r)
  if(route===13) return parentSaveRewards(env,r,await read(r))
  if(route===14) return parentAdjustXp(env,r,await read(r))
  if(route===19) return parentResolveTechLog(env,r,await read(r))
  if(route===0) return login(env.DB,r,await read(r))
  if(route===5){
    shape(await read(r),'')
    return logout(env.DB,r)
  }
  let s=await authenticate(env.DB,r)
  // This optional header can only reject a stale tab, never select an account.
  const expected=r.headers.get('X-Poi-Student')
  if(expected!==null && expected!==s.student_id) fail(401,'UNAUTHENTICATED')
  if(route===3) return json(await summary(env.DB,s))
  if(route===7){
    const locked=await env.DB.prepare(`SELECT 1 FROM question_instances i
      LEFT JOIN quiz_locks q USING(instance_id)
      LEFT JOIN instance_modes m USING(instance_id)
      WHERE i.student_id=? AND i.closed_at IS NULL AND (q.instance_id IS NOT NULL OR m.instance_id IS NOT NULL OR i.cycle>0)
      LIMIT 1`).bind(s.student_id).first()
    if(locked) fail(403,'QUIZ_LOCKED')
    return json(libraryFor(s.year_level))
  }
  const body=await read(r)
  if(route===11) return lockMode(env.DB,s,body)
  if(route===12) return reportFraud(env.DB,s,body)
  if(route===15) return tutorHelp(env,s,body)
  if(route===16) return updateLiveState(env.DB,s,body)
  if(route===17) return reportTechIssue(env,s,body)
  if(route===18) return safeSkipQuestion(env,s,body)
  if(route===20) return lockQuiz(env.DB,s,body)
  if(route===21) return submitTeachback(env,s,body)
  if(route===22) return readingExample(env,s,body)
  if(route===1) shape(body,'')
  for(let n=0;n<2;n++){
    try {return json(route===1?await daily(env,s):await submit(env,s,body))}
    catch(e){
      if(e instanceof Response || !/constraint/i.test(String(e))) throw e
      s=await authenticate(env.DB,r)
    }
  }
  fail(503,'TEMPORARILY_UNAVAILABLE')
}
export default {
  async fetch(r:Request,env:Env){
    try{return await handle(r,env)}
    catch(e){return e instanceof Response?e:json({error:{code:'INTERNAL_ERROR'}},{},500)}
  },
  async scheduled(_event:unknown,env:Env){await sync(env,100)}
}
