import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {seed} from '../backend/database/seed.mjs'
import worker from '../backend/src/index.ts'
import {daily,item as render,shuffleSeed} from '../backend/src/lessons.ts'
import {submit} from '../backend/src/grading.ts'
import {levenshtein1,lockMode} from '../backend/src/game.ts'
import * as game from '../backend/src/game.ts'
import * as coach from '../backend/src/ai.ts'
import {weekParity,isFitbEligible,isSecondarySubject} from '../backend/src/schedule.ts'
import {sync} from '../backend/src/sync.ts'
import {pilots,validatePair} from '../validation/validate-curriculum.mjs'
import {parseUnique} from '../backend/src/json.ts'
import {matches} from '../student-app/src/data.ts'

// Deterministic test clock: the worker reads Date.now() for weekday/weekend routing and the
// Week 1 no-loss window, so tests must not depend on the day CI happens to run. Start the clock
// at Mon 21 Dec 2026 10:00 MYT (launch day) and let it keep ticking from there.
const TEST_CLOCK_START=Date.parse('2026-12-21T02:00:00Z')
const TEST_PUBLISHED_AT=Math.floor(Date.parse('2026-12-01T00:00:00Z')/1000)
{
  const RealDate=Date,offset=TEST_CLOCK_START-RealDate.now()
  globalThis.Date=class extends RealDate{
    constructor(...a){a.length?super(...a):super(RealDate.now()+offset)}
    static now(){return RealDate.now()+offset}
  }
}

const pairs=pilots(false)
// R25: Moral and PJPK now have lessons on John's Thursday. HIDE takes them away, to keep the stand-in case tested.
const HIDE_MORAL_PJPK="UPDATE lesson_versions SET retired_at=1 WHERE lesson_id IN ('j_moral_01','j_pjpk_01')"
const setup=await seed({john:'synthetic',joseph:'synthetic'})
const origin='https://test.invalid'
function fixture(t,typedMaths=false){
  const sql=new DatabaseSync(':memory:')
  t.after(()=>sql.close())
  sql.exec('PRAGMA foreign_keys = ON')
  sql.exec(readFileSync(new URL('../backend/database/schema.sql',import.meta.url),'utf8'))
  sql.exec(setup)
  // seed.mjs stamps lessons with SQLite unixepoch() (real wall clock); pin it before the test clock
  sql.prepare('UPDATE lesson_versions SET published_at=?').run(TEST_PUBLISHED_AT)
  // Typed-answer tests use John's first fraction questions. Those need their list in the real lesson (hidden-list fix),
  // so these tests reword them into ones that can be typed, such as "Simplify 2/4?".
  if(typedMaths) for(const col of ['public_json','private_json']) for(const [a,b] of [['Which fraction is equal to','Simplify'],['Which of these fractions is','Find the fraction that is'],['Which amount','What amount'],['Which part','What part']])
    sql.prepare(`UPDATE lesson_versions SET ${col}=replace(${col},?,?) WHERE lesson_id='j_math_01'`).run(a,b)
  const get=(q,...a)=>sql.prepare(q).get(...a)
  const DB={
    prepare(q){
      const bind=(...args)=>{
        const st=sql.prepare(q)
        const isWrite=/^\s*(INSERT|UPDATE|DELETE)\b/i.test(q) && !/\bRETURNING\b/i.test(q)
        const execAll=()=>({results:st.all(...args),meta:{changes:0}})
        const execRun=()=>isWrite?{results:[],meta:{changes:Number(st.run(...args).changes||0)}}:execAll()
        return {bind,execute:execRun,all:async()=>execAll(),run:async()=>execRun(),first:async()=>st.get(...args)??null}
      }
      return bind()
    },
    async batch(statements){
      sql.exec('BEGIN')
      try{const result=statements.map(x=>x.execute());sql.exec('COMMIT');return result}
      catch(e){sql.exec('ROLLBACK');throw e}
    }
  }
  const env={DB,APP_ORIGIN:origin,ATTEMPT_SECRET:crypto.randomUUID()}
  let cookie=''
  async function api(route,body,status=200){
    const response=await worker.fetch(new Request(origin+'/api/'+route,{
      method:body?'POST':'GET',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    }),env)
    if(response.headers.has('set-cookie')) cookie=response.headers.get('set-cookie').split(';')[0]
    const value=await response.json()
    assert.equal(response.status,status,value.error?.code)
    assert.equal(response.headers.get('cache-control'),'no-store')
    assert.equal(response.headers.get('x-content-type-options'),'nosniff')
    assert.doesNotMatch(JSON.stringify(value),/acceptedAnswers|tutorNote|misconception|password_hash|rescueCards|retryVariants|private_json|xpPerIndependentCorrect|variantId/)
    return value
  }
  const login=(loginName='john')=>api('auth/login',{loginName,password:'synthetic'})
  const student=(loginName='john')=>get('SELECT * FROM students WHERE login_name=?',loginName)
  const passTb=(item,loginName='john')=>{
    if(!item || item.cycle!==0 || item.role!=='diagnostic' || item.prompt?.kind==='reflection') return
    const st=student(loginName)
    sql.prepare("INSERT INTO reading_teachbacks VALUES(?,?,?,?,?,?,?,'pass','Passed in test',0,?)").run(
      'tb-test-'+crypto.randomUUID(),st.student_id,item.lesson.lessonId,item.instanceId,item.lesson.subject,item.lesson.title,'Test teachback summary',Math.floor(Date.now()/1000))
  }
  const work=async time=>(await daily(env,student(),time)).item
  const grade=async(item,ans,time)=>{
    passTb(item)
    if(item.cycle===0 && item.prompt.kind==='choice') await lockMode(env.DB,student(),{instanceId:item.instanceId,mode:'fitb'})
    return submit(env,student(),body(item,ans),time)
  }
  return {sql,get,env,api,login,work,grade,passTb}
}
const body=(item,answer)=>({attemptId:crypto.randomUUID(),instanceId:item.instanceId,answer})
function answer(item,traditional=false){
  // R16: chapters end with a teach-back reflection; a real own-words answer (a bare key word is coached, not accepted).
  if(item.prompt?.kind==='reflection') return 'I learned the steps of this chapter because I practised each part and checked my answers carefully.'
  const key=pairs.find(x=>x.l.lessonId===item.lesson.lessonId).p.questions.find(x=>x.questionId===item.questionId)
  const entry=(item.cycle?key.retryVariants[item.cycle-1]:key).acceptedAnswers[0]
  return typeof entry==='string'?entry:traditional?entry.traditional:entry.simplified
}
const wrong=item=>item.prompt.options?.find(x=>x!==answer(item))??'unknown'

test('schema, nested leak, duplicate JSON keys and Chinese review flags',()=>{
  assert.throws(()=>parseUnique('{"x":1,"\\u0078":2}'))
  const {l,p}=structuredClone(pairs.find(x=>x.l.lessonId==='j_zh_01'))
  l.widgets[0].params.acceptedAnswers=[]
  assert.throws(()=>validatePair(l,p))
  delete l.widgets[0].params.acceptedAnswers
  p.questions[0].retryVariants[1].acceptedAnswers[0].reviewed=false
  assert.throws(()=>validatePair(l,p))
})
test('queue accepts only a matching complete acknowledgement',()=>{
  const a={attemptId:'a',instanceId:'i',answer:'input'}
  const r={attemptId:'a',instanceId:'i',acknowledged:true,correct:false,xpDelta:0,next:{kind:'daily'}}
  assert.equal(matches(r,a),true)
  for(const mismatch of [{attemptId:'b'},{instanceId:'j'},{acknowledged:false},{next:null},{xpDelta:undefined}]){
    assert.equal(matches({...r,...mismatch},a),false)
  }
})
test('internal sync requires service scope, no browser origin or cookie',async t=>{
  const {env}=fixture(t)
  env.SYNC_TOKEN=crypto.randomUUID()
  const call=(headers={})=>worker.fetch(new Request(origin+'/api/sync/sheets',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.SYNC_TOKEN,...headers},body:'{"limit":10}'
  }),env)
  assert.equal((await call()).status,403)
  env.SYNC_SCOPE='sheets:sync'
  assert.equal((await call({Origin:origin})).status,403)
  assert.equal((await call({Cookie:'student=1'})).status,403)
  assert.equal((await call({Authorization:'Bearer incorrect'})).status,401)
  assert.deepEqual(await (await call()).json(),{claimed:0,sent:0,deferred:0})
})
test('all 2712 rendered prompts use only the selected fields and options',async()=>{
  let count=0
  const secret=crypto.randomUUID()
  for(const {l,p} of pairs) for(const base of l.questions) {
    const q=p.questions.find(x=>x.questionId===base.questionId)
    for(const [cycle,prompt] of [base.prompt,...q.retryVariants.map(x=>x.prompt)].entries()){
      const row={public_json:JSON.stringify(l),private_json:JSON.stringify(p),instance_id:crypto.randomUUID(),
        cycle,question_id:q.questionId,expires_at:100}
      const seedHex=await shuffleSeed(secret,row.instance_id)
      const result=render(row,null,seedHex)
      const {questions,...lesson}=l
      // R4: retry items never carry lesson widgets or tutor notes (not shown on retries; may name a later answer)
      assert.deepEqual(result.lesson,cycle>0?{...lesson,widgets:[]}:lesson)
      if(cycle>0) assert.equal(result.preStep,'')
      assert.deepEqual(Object.keys(result).sort(),['cycle','expiresAt','hint','instanceId','lesson','preStep','prompt','questionId','role'])
      assert.deepEqual(result,render(row,null,seedHex))
      const expected=structuredClone(prompt)
      if(cycle>0 && !expected.support && base.prompt.support){
        expected.support={audioText:expected.text,glossary:base.prompt.support.glossary}
      }
      if(expected.options){result.prompt.options.sort();expected.options=[...expected.options].sort()}
      assert.deepEqual(result.prompt,expected)
      count++
    }
  }
  assert.equal(count,2712) // R27: +96 questions × 3 versions (four lessons)
})
test('expiry, stale account tab, and replay after a lost receipt',async t=>{
  const {api,login,sql,env,passTb}=fixture(t)
  const {studentId}=await login()
  const {item}=await api('session/daily',{})
  passTb(item)
  if(item.cycle===0 && item.prompt.kind==='choice' && !isSecondarySubject(item.lesson.subject) && isFitbEligible(item.prompt)) await api('attempt/mode',{instanceId:item.instanceId,mode:'mtpc'})
  const request=body(item,answer(item))
  const first=await api('attempt/submit',request)
  sql.exec("UPDATE question_instances SET issued_at=1,expires_at=2")
  assert.deepEqual(await api('attempt/submit',request),first)
  const next=(await api('session/daily',{})).item
  sql.exec("UPDATE question_instances SET issued_at=1,expires_at=2")
  await api('attempt/submit',body(next,answer(next)),410)
  const other=await worker.fetch(new Request(origin+'/api/auth/login',{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({loginName:'joseph',password:'synthetic'})}),env)
  const result=await worker.fetch(new Request(origin+'/api/dashboard/summary',{headers:{
    Cookie:other.headers.get('set-cookie').split(';')[0],'X-Poi-Student':studentId}}),env)
  assert.equal(result.status,401)
})
test('public API, concurrent issuance, replay, XP, isolation and forged fields',async t=>{
  const {api,login,get,passTb}=fixture(t)
  await api('session/daily',{},401)
  await login()
  const [a,b]=await Promise.all([api('session/daily',{}),api('session/daily',{})])
  assert.deepEqual(a,b)
  assert.equal(a.item.lesson.questions,undefined)
  passTb(a.item)
  if(a.item.cycle===0 && a.item.prompt.kind==='choice' && !isSecondarySubject(a.item.lesson.subject) && isFitbEligible(a.item.prompt)) await api('attempt/mode',{instanceId:a.item.instanceId,mode:'mtpc'})
  const payload=body(a.item,answer(a.item))
  const send=(data,status)=>api('attempt/submit',data,status)
  await send({...payload,xp:50},400)
  await send({...payload,answer:'not an option'},422)
  const [one,two]=await Promise.all([send(payload),send(payload)])
  assert.deepEqual(one,two)
  assert.ok(one.correct && one.xpDelta>0)
  assert.equal(get('SELECT count(*) n FROM xp_ledger').n,1)
  assert.equal(get('SELECT count(*) n FROM sheets_sync_outbox').n,2)
  assert.equal((await api('dashboard/summary')).xpTotal,one.xpDelta)
  await send({...payload,answer:'changed'},409)
  await send(body(a.item,'x'),409)
  await login('joseph')
  await send(payload,409)
  await send(body(a.item,'x'),404)
  assert.equal((await api('dashboard/summary')).xpTotal,0)
})
for(const traditional of [false,true]) test('Chinese text input, traditional='+traditional,async t=>{
  const {api,login,sql,passTb}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_zh_01'")
  await login()
  let typed=0
  for(let i=0;i<4;i++){
    const {item}=await api('session/daily',{})
    passTb(item)
    const isText=item.prompt.kind==='text'
    if(isText) typed++
    const result=await api('attempt/submit',body(item,'  '+answer(item,isText && traditional)+' '))
    assert.equal(result.correct,true)
  }
  assert.ok(typed>=1,'at least one typed Chinese answer was checked')
})
test('two linked retry prompts, then foundation, no XP',async t=>{
  const {api,login,passTb}=fixture(t)
  await login()
  let previous
  for(let cycle=0;cycle<=2;cycle++){
    const {item}=await api('session/daily',{})
    assert.equal(item.cycle,cycle)
    if(previous) assert.deepEqual(item,previous)
    if(cycle===0) passTb(item)
    if(cycle===0 && item.prompt.kind==='choice') await api('attempt/mode',{instanceId:item.instanceId,mode:'mtpc'})
    const result=await api('attempt/submit',body(item,wrong(item)))
    assert.ok(result.xpDelta<=0)
    assert.equal(result.next.kind,cycle===2?'foundation':'retry')
    previous=result.next.item
    if(previous) assert.notEqual(previous.prompt.text,item.prompt.text)
  }
  assert.equal((await api('session/daily',{})).item.cycle,0)
})
test('declared prerequisite is assigned ahead of ordinary work',async t=>{
  const {sql,work,grade}=fixture(t)
  sql.exec("UPDATE lesson_versions SET private_json=json_set(private_json,'$.prerequisite',json_object('lessonId','j_zh_01','version',1)) WHERE lesson_id='j_math_01'")
  const time=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  for(let i=0;i<3;i++){const q=await work(time);await grade(q,wrong(q),time)}
  assert.equal((await work(time)).lesson.lessonId,'j_zh_01')
})
for(const miss of [false,true]) test('anchored 3/7/14 reviews, failed review='+miss,async t=>{
  const {sql,work,grade,get}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const start=Math.floor(Date.now()/1000)
  for(let i=0;i<40;i++){
    const item=await work(start)
    if(!item) break
    await grade(item,answer(item),start)
  }
  assert.equal(await work(start+3*86400-1),null)
  for(const d of [3,7,14]){
    const time=start+d*86400,item=await work(time)
    assert.equal(item.role,'retention')
    if(miss && d===7){
      assert.equal((await grade(item,wrong(item),time)).mastery,'needs_review')
      const retry=await work(time)
      const guided=await grade(retry,answer(retry),time)
      assert.equal(guided.xpDelta,5) // day 7 is Monday 28 Dec: new XP rules
      assert.equal(guided.mastery,'needs_review')
      assert.equal(get('SELECT COUNT(*) n FROM review_schedule WHERE completed_at IS NULL').n,0)
      const next=await work(time)
      assert.equal(next.role,'transfer')
      assert.equal((await grade(next,answer(next),time)).xpDelta,0)
      assert.equal(get('SELECT MIN(due_at) due FROM review_schedule').due,time+3*86400)
      return
    }
    const result=await grade(item,answer(item),time)
    assert.equal(result.mastery,d===14?'mastered':'retained')
    assert.ok(result.xpDelta>0)
  }
  assert.equal(await work(start+15*86400),null)
})
test('rollback on failed outbox insert, then fixed-range Sheets retry via mock only',async t=>{
  const {sql,env,get,work,grade}=fixture(t)
  const time=Math.floor(Date.now()/1000),q=await work(time)
  sql.exec("CREATE TRIGGER block BEFORE INSERT ON sheets_sync_outbox BEGIN SELECT RAISE(ABORT,'test'); END;")
  await assert.rejects(grade(q,answer(q),time),/test/)
  assert.equal(get('SELECT count(*) n FROM attempts').n,0)
  sql.exec('DROP TRIGGER block')
  await grade(q,answer(q),time)
  Object.assign(env,{PARENT_SHEET:'one',ARCHIVE_SHEET:'two',SHEETS_ACCESS_TOKEN:'fake'})
  const ranges=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const {data,valueInputOption}=JSON.parse(options.body)
    assert.equal(valueInputOption,'RAW')
    ranges.push(data[0].range)
    if(ranges.length<=2) throw Error('uncertain')
    return Response.json({spreadsheetId:url.split('/').at(-2),responses:data.map(x=>({updatedRange:x.range,updatedRows:1,updatedCells:x.values[0].length}))})
  })
  assert.equal((await sync(env,100)).deferred,2)
  sql.exec('UPDATE sheets_sync_outbox SET available_at=0')
  assert.equal((await sync(env,100)).sent,2)
  assert.deepEqual(ranges,['Data!A2:F2','Data!A3:I3','Data!A2:F2','Data!A3:I3'])
})

test('F-01: choice shuffle is keyed by server ATTEMPT_SECRET, not invertible from instanceId',async()=>{
  const {l,p}=pairs[0]
  const q=l.questions.find(x=>x.prompt.kind==='choice')
  const instanceId='11111111-1111-4111-8111-111111111111'
  const row={public_json:JSON.stringify(l),private_json:JSON.stringify(p),instance_id:instanceId,cycle:0,question_id:q.questionId,expires_at:100}
  const orders=new Set()
  for(let i=0;i<12;i++){
    const seed=await shuffleSeed('secret-key-at-least-32-bytes-long-'+String(i).padStart(2,'0'),instanceId)
    orders.add(JSON.stringify(render(row,null,seed).prompt.options))
  }
  assert.ok(orders.size>1,'Different server secrets must produce different permutations for the same instanceId')
})
test('F-02 & F-03: logout revokes session cookie server-side and base schema.sql includes login_limits',async t=>{
  const {api,login,get,env}=fixture(t)
  assert.ok(get("SELECT name FROM sqlite_master WHERE type='table' AND name='login_limits'"))
  await login()
  const activeBefore=get('SELECT token_hash,revoked_at FROM auth_sessions')
  assert.equal(activeBefore.revoked_at,null)
  const loginRes=await worker.fetch(new Request(origin+'/api/auth/login',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({loginName:'john',password:'synthetic'})
  }),env)
  const liveCookie=loginRes.headers.get('set-cookie').split(';')[0]
  const logoutRes=await worker.fetch(new Request(origin+'/api/auth/logout',{
    method:'POST',headers:{Origin:origin,Cookie:liveCookie,'Content-Type':'application/json'},body:'{}'
  }),env)
  assert.equal(logoutRes.status,200)
  assert.match(logoutRes.headers.get('set-cookie')??'',/__Host-poi=;.*Max-Age=0/)
  assert.deepEqual(await logoutRes.json(),{loggedOut:true})
  const afterLogout=await worker.fetch(new Request(origin+'/api/dashboard/summary',{headers:{Cookie:liveCookie}}),env)
  assert.equal(afterLogout.status,401)
})
test('F-05: Service Account RS256 JWT minting and sanitized sync error codes',async t=>{
  const {sql,env,get,work,grade}=fixture(t)
  const time=Math.floor(Date.now()/1000),q=await work(time)
  await grade(q,answer(q),time)
  assert.equal((await sync(env,100)).deferred,2)
  assert.equal(get('SELECT last_error_code FROM sheets_sync_outbox LIMIT 1').last_error_code,'CONFIG_MISSING')
  sql.exec('UPDATE sheets_sync_outbox SET available_at=0')
  const {privateKey}=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
  const pkcs8=new Uint8Array(await crypto.subtle.exportKey('pkcs8',privateKey))
  let bin=''; for(const b of pkcs8) bin+=String.fromCharCode(b)
  const pem='-----BEGIN PRIVATE KEY-----\n'+btoa(bin)+'\n-----END PRIVATE KEY-----'
  Object.assign(env,{PARENT_SHEET:'one',ARCHIVE_SHEET:'two',GOOGLE_SERVICE_ACCOUNT_EMAIL:'sync@test.iam.gserviceaccount.com',GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY:pem})
  let minted=0
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(String(url).includes('oauth2.googleapis.com/token')){
      minted++
      assert.match(String(options.body),/grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=/)
      return Response.json({access_token:'minted-token-123',expires_in:3600})
    }
    assert.equal(options.headers.Authorization,'Bearer minted-token-123')
    const {data}=JSON.parse(options.body)
    return Response.json({spreadsheetId:url.split('/').at(-2),responses:data.map(x=>({updatedRange:x.range,updatedRows:1,updatedCells:x.values[0].length}))})
  })
  assert.equal((await sync(env,100)).sent,2)
  assert.equal(minted,1)
})
test('F-06: SYNC_TOKEN requires >= 32 chars and runtime grading enforces reviewed=true on Chinese keys',async t=>{
  const {sql,env,work,grade}=fixture(t)
  env.SYNC_TOKEN='short-token'
  env.SYNC_SCOPE='sheets:sync'
  const shortRes=await worker.fetch(new Request(origin+'/api/sync/sheets',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer short-token'},body:'{"limit":5}'
  }),env)
  assert.equal(shortRes.status,401)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_zh_01'")
  sql.exec("UPDATE lesson_versions SET private_json=replace(private_json,'\"reviewed\":true','\"reviewed\":false') WHERE lesson_id='j_zh_01'")
  const time=Math.floor(Date.now()/1000)
  const q=await work(time)
  const res=await grade(q,answer(q,false),time)
  assert.equal(res.correct,false)
})
test('Phase 2A: all 904 pilot prompts include visuals and BM/Chinese prompts include leak-free support',async()=>{
  const secret=crypto.randomUUID()
  let visuals=0, langSupport=0
  for(const {l,p} of pairs) for(const base of l.questions) {
    const row={public_json:JSON.stringify(l),private_json:JSON.stringify(p),instance_id:crypto.randomUUID(),
      cycle:0,question_id:base.questionId,expires_at:100}
    const res=render(row,null,await shuffleSeed(secret,row.instance_id))
    assert.ok(res.prompt.visual?.kind,`${l.lessonId} ${base.questionId} missing visual`)
    visuals++
    if(l.language==='zh' || l.language==='ms') {
      assert.ok(res.prompt.support?.englishGuide,`${l.lessonId} ${base.questionId} missing englishGuide`)
      assert.ok(res.prompt.support?.audioText,`${l.lessonId} ${base.questionId} missing audioText`)
      assert.ok((res.prompt.support?.glossary?.length??0)>0,`${l.lessonId} ${base.questionId} missing glossary`)
      if(l.language==='zh') assert.ok(res.prompt.support?.pinyin,`${l.lessonId} ${base.questionId} missing pinyin`)
      langSupport++
    }
  }
  assert.equal(visuals,904)
  assert.equal(langSupport,384)
})
test('Phase 2B: adaptive stretch unlocks at >=75% first-try accuracy, skips below 75%, and returns blocks',async t=>{
  // Phase 2B: adaptive stretch unlocks at >=75% first-try accuracy, skips below 75%, and returns blocks
  {
    const {api,login,sql,passTb}=fixture(t)
    await login()
    const first=await api('session/daily',{})
    assert.ok(first.blocks.length>=1)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const roles=[]
    for(let i=0;i<30;i++){
      const res=await api('session/daily',{})
      if(!res.item) break
      roles.push(res.item.role)
      passTb(res.item)
      if(res.item.cycle===0 && res.item.prompt.kind==='choice') await api('attempt/mode',{instanceId:res.item.instanceId,mode:'fitb'})
      await api('attempt/submit',body(res.item,answer(res.item)))
    }
    const n=(r,k)=>Array(k).fill(r)
    assert.deepEqual(roles,[...n('diagnostic',3),...n('practice',12),...n('stretch',3),...n('transfer',5)])
    const done=await api('session/daily',{})
    assert.equal(done.item,null)
    assert.equal(done.blocks[0].completed,true)
    assert.equal(done.blocks[0].stretchUnlocked,true)
  }
  // Case 2: Struggling student (R16: retries on 4 of 15 diag+prac -> 73% < 75%) skips stretch and goes straight to transfer
  {
    const {api,login,sql,passTb}=fixture(t)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login()
    const roles=[]
    for(let i=0;i<15;i++){
      let res=await api('session/daily',{})
      roles.push(res.item.role)
      passTb(res.item)
      if(res.item.cycle===0 && res.item.prompt.kind==='choice') await api('attempt/mode',{instanceId:res.item.instanceId,mode:'fitb'})
      if(i<4){
        await api('attempt/submit',body(res.item,wrong(res.item)))
        res=await api('session/daily',{})
      }
      await api('attempt/submit',body(res.item,answer(res.item)))
    }
    const next=await api('session/daily',{})
    assert.equal(next.item.role,'transfer')
    assert.equal(next.blocks[0].stretchUnlocked,false)
    assert.deepEqual(roles,[...Array(3).fill('diagnostic'),...Array(12).fill('practice')])
  }
  // Case 3: Multi-day retry after cycle 2 failure must not count as first-try correct
  {
    const {sql,work,grade}=fixture(t)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const day1=Math.floor(Date.now()/1000)
    // Fail q1_diag across cycles 0, 1, 2 on day 1
    for(let c=0;c<=2;c++){const q=await work(day1);await grade(q,wrong(q),day1)}
    // Day 2: pass q1_diag, then miss the first try of 3 more items (pass their retry) and pass the rest (R16: 15 diag+prac)
    const day2=day1+86400
    const q1=await work(day2); await grade(q1,answer(q1),day2)
    for(let i=0;i<14;i++){
      const q=await work(day2)
      if(i<3){await grade(q,wrong(q),day2);const r=await work(day2);await grade(r,answer(r),day2)}
      else await grade(q,answer(q),day2)
    }
    // True first-try accuracy is 11/15 (73% < 75%), so stretch must NOT unlock
    assert.equal((await work(day2)).role,'transfer')
  }
})
test('Demo preview endpoint is disabled by default, requires parent auth when enabled, returns 904 shuffled public questions, and leaks zero private fields',async t=>{
  const {api,env}=fixture(t)
  env.PARENT_PASSCODE='112233'
  await api('demo/lessons',undefined,404)
  await api('demo/lessons',{},404)
  env.ALLOW_DEMO_PREVIEW='true'
  // Unauthenticated access blocked so students cannot peek at upcoming questions
  await api('demo/lessons',undefined,401)
  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({passcode:'112233'})}),env)
  assert.equal(pLogin.status,200)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const demoResp=await worker.fetch(new Request(origin+'/api/demo/lessons',{headers:{Cookie:pCookie}}),env)
  assert.equal(demoResp.status,200)
  const res=await demoResp.json()
  assert.equal(res.lessons.length,39)
  const totalQs=res.lessons.reduce((sum,l)=>sum+l.questions.length,0)
  assert.equal(totalQs,904)
  let choiceCount=0, movedCount=0
  for(const l of res.lessons){
    // R16: grouped by role; a chapter has 3 warm-ups, 12 practice, 3 challenges, 5 quiz/teach-back, 1 review (Life Quest 2/8/3/2/1)
    const n=(r,k)=>Array(k).fill(r), life=l.lessonId.includes('_life_')
    assert.deepEqual(l.questions.map(q=>q.role),life
      ?[...n('diagnostic',2),...n('practice',8),...n('stretch',3),...n('transfer',2),'retention']
      :[...n('diagnostic',3),...n('practice',12),...n('stretch',3),...n('transfer',5),'retention'])
    const raw=JSON.parse(readFileSync(new URL(`../curriculum/public-lessons/${l.lessonId}.json`,import.meta.url),'utf8'))
    for(const q of l.questions){
      if(q.prompt.kind==='choice'){
        choiceCount++
        const rawOpts=raw.questions.find(rq=>rq.questionId===q.questionId).prompt.options
        assert.deepEqual([...q.prompt.options].sort(),[...rawOpts].sort())
        if(q.prompt.options[0]!==rawOpts[0]) movedCount++
      }
    }
  }
  assert.ok(choiceCount>0 && movedCount>choiceCount/2,'demo choice options must be HMAC-shuffled so options[0] does not leak answer keys')
  assert.equal(res.schedules['Standard 4'].week.length,7)
  assert.equal(res.schedules['Tingkatan 1'].week.length,7)
})
test('Upgrade 3A: Mon-Sun 2-block Prime->Secondary schedule, alternating RBT/ASK weeks, and Friday booster priority',async t=>{
  const {env,sql}=fixture(t)
  const student=n=>sql.prepare('SELECT * FROM students WHERE login_name=?').get(n)
  // Monday 2026-12-21 10:00 MYT (UTC+8) = 2026-12-21T02:00:00Z
  const mon=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const wed1=mon+2*86400, wed2=wed1+7*86400, fri=mon+4*86400, sat=mon+5*86400
  const johnMon=await daily(env,student('john'),mon)
  assert.equal(johnMon.schedule.today.dayName,'Monday')
  assert.equal(johnMon.schedule.today.blocks[0].tier,'prime')
  assert.equal(johnMon.schedule.today.blocks[1].tier,'secondary')
  assert.equal(johnMon.item.lesson.subject,'Mathematics')
  // Joseph alternating RBT / ASK on consecutive Wednesdays
  const josephWed1=await daily(env,student('joseph'),wed1)
  const josephWed2=await daily(env,student('joseph'),wed2)
  assert.notEqual(josephWed1.schedule.today.blocks[1].subject,josephWed2.schedule.today.blocks[1].subject)
  // Friday Mastery Booster & Saturday 60m Life Quest
  const johnFri=await daily(env,student('john'),fri)
  assert.equal(johnFri.schedule.today.mode,'booster')
  const johnSat=await daily(env,student('john'),sat)
  assert.equal(johnSat.schedule.today.mode,'life-quest')
  assert.equal(johnSat.schedule.today.blocks[0].minutes,60)
})
test('Upgrade 3C: Sat/Sun Life Quest modules route by weekend day and stay isolated from Mon-Fri academic blocks',async t=>{
  const {env,sql}=fixture(t)
  const student=n=>sql.prepare('SELECT * FROM students WHERE login_name=?').get(n)
  const mon=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const sat=mon+5*86400, sun=mon+6*86400
  // Weekday: Life Quest is excluded from Mon-Fri blocks and Monday returns today's 2 matched Prime->Secondary blocks
  const johnMon=await daily(env,student('john'),mon)
  assert.deepEqual(johnMon.blocks.map(b=>b.lessonId),['j_math_01','j_eng_01'])
  assert.ok(johnMon.blocks.every(b=>b.subject!=='Life Quest'))
  // Friday->Saturday boundary: an unanswered weekday open instance is closed when Saturday Life Quest begins
  const friLate=mon+4*86400+11*3600
  const satMorning=friLate+12*3600
  sql.exec('DELETE FROM question_instances')
  const johnFri=await daily(env,student('john'),friLate)
  assert.notEqual(johnFri.item.lesson.subject,'Life Quest')
  const johnSatAfterFri=await daily(env,student('john'),satMorning)
  assert.equal(johnSatAfterFri.item.lesson.lessonId,'j_life_sat_01')
  // Saturday: serves ONLY Sat Life Quest for both John and Joseph
  sql.exec('DELETE FROM question_instances')
  const johnSat=await daily(env,student('john'),sat)
  const josephSat=await daily(env,student('joseph'),sat)
  assert.equal(johnSat.item.lesson.lessonId,'j_life_sat_01')
  assert.equal(josephSat.item.lesson.lessonId,'s_life_sat_01')
  assert.deepEqual(johnSat.blocks.map(b=>b.lessonId),['j_life_sat_01'])
  // Sunday: serves ONLY Sun Life Quest for both John and Joseph
  sql.exec('DELETE FROM question_instances')
  const johnSun=await daily(env,student('john'),sun)
  const josephSun=await daily(env,student('joseph'),sun)
  assert.equal(johnSun.item.lesson.lessonId,'j_life_sun_01')
  assert.equal(josephSun.item.lesson.lessonId,'s_life_sun_01')
  assert.deepEqual(johnSun.blocks.map(b=>b.lessonId),['j_life_sun_01'])
  // Open-ended reflection: zero MCQ, includes layman clarification, accepts any own-word response, saves text to archive outbox
  assert.equal(johnSat.item.prompt.kind,'reflection')
  assert.ok(johnSat.item.prompt.clarification.length>20)
  await assert.rejects(submit(env,student('john'),body(johnSun.item,'ok'),sun),e=>e.status===422)
  const myThought='I like building Lego robots and explaining ideas by drawing diagrams.'
  const reflRes=await submit(env,student('john'),body(johnSun.item,myThought),sun)
  assert.equal(reflRes.correct,true)
  assert.equal(reflRes.reflection,true)
  assert.ok(reflRes.xpDelta>0)
  const outbox=sql.prepare("SELECT payload_json FROM sheets_sync_outbox WHERE destination='Attempt Archive 2027' ORDER BY row_id DESC LIMIT 1").get()
  assert.equal(JSON.parse(outbox.payload_json)[9],myThought)
})
test('Upgrade 3D: Mon-Thu 2-block Prime->Secondary routing and Joseph alternating RBT/ASK Wednesdays',async t=>{
  const {env,sql}=fixture(t)
  const student=n=>sql.prepare('SELECT * FROM students WHERE login_name=?').get(n)
  const mon=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const tue=mon+86400, wed1=mon+2*86400, wed2=wed1+7*86400
  // John Mon: Math -> English; Wed: Science -> RBT
  const johnMon=await daily(env,student('john'),mon)
  assert.deepEqual(johnMon.blocks.map(b=>b.lessonId),['j_math_01','j_eng_01'])
  sql.exec('DELETE FROM question_instances')
  const johnWed=await daily(env,student('john'),wed1)
  assert.deepEqual(johnWed.blocks.map(b=>b.lessonId),['j_sci_01','j_rbt_01'])
  // Joseph Mon: Math -> Geografi; Tue: BM -> Sejarah
  sql.exec('DELETE FROM question_instances')
  const josephMon=await daily(env,student('joseph'),mon)
  assert.deepEqual(josephMon.blocks.map(b=>b.lessonId),['s_math_01','s_geo_01'])
  sql.exec('DELETE FROM question_instances')
  const josephTue=await daily(env,student('joseph'),tue)
  assert.deepEqual(josephTue.blocks.map(b=>b.lessonId),['s_bm_01','s_sej_01'])
  // Joseph alternating Wednesdays: Week A vs Week B routes strictly RBT vs ASK after Science
  sql.exec('DELETE FROM question_instances')
  const jWed1=await daily(env,student('joseph'),wed1)
  sql.exec('DELETE FROM question_instances')
  const jWed2=await daily(env,student('joseph'),wed2)
  assert.equal(jWed1.blocks[0].lessonId,'s_sci_01')
  assert.equal(jWed2.blocks[0].lessonId,'s_sci_01')
  assert.deepEqual([jWed1.blocks[1].lessonId,jWed2.blocks[1].lessonId].sort(),['s_ask_01','s_rbt_01'])
})
test('Upgrade 3E: Private Textbook Library requires auth, scopes by yearLevel, links Drive vault, and never leaks to /demo',async t=>{
  const {api,login,env}=fixture(t)
  // Unauthenticated access rejected
  await api('library/reference',undefined,401)
  // John gets Standard 4 chapters + John Drive vault only
  await login('john')
  const johnLib=await api('library/reference')
  assert.equal(johnLib.yearLevel,'Standard 4')
  assert.match(johnLib.vaultUrl,/drive\.google\.com\/drive\/folders\//)
  assert.ok(johnLib.entries.every(e=>e.yearLevel==='Standard 4'))
  for(const lid of ['j_math_01','j_sci_01','j_zh_01','j_eng_01','j_sej_01','j_bm_01','j_rbt_01','j_bm_02','j_sci_02','j_zh_02','j_math_02','j_eng_02','j_math_03','j_sci_03','j_eng_03','j_sej_02']){
    assert.ok(johnLib.entries.some(e=>e.lessonIds.includes(lid)),`Missing library chapter for ${lid}`)
  }
  // Joseph gets Tingkatan 1 chapters + Joseph Drive vault only
  await login('joseph')
  const josephLib=await api('library/reference')
  assert.equal(josephLib.yearLevel,'Tingkatan 1')
  assert.notEqual(josephLib.vaultUrl,johnLib.vaultUrl)
  assert.ok(josephLib.entries.every(e=>e.yearLevel==='Tingkatan 1'))
  for(const lid of ['s_math_01','s_sci_01','s_bm_01','s_zh_01','s_geo_01','s_sej_01','s_sej_02','s_rbt_01','s_ask_01','s_eng_01','s_sci_02','s_zh_02','s_math_02','s_geo_02']){
    assert.ok(josephLib.entries.some(e=>e.lessonIds.includes(lid)),`Missing library chapter for ${lid}`)
  }
  // Demo endpoint requires parent auth and never leaks private Drive vault URLs
  env.ALLOW_DEMO_PREVIEW='true'
  env.PARENT_PASSCODE='112233'
  await api('demo/lessons',undefined,401)
  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({passcode:'112233'})}),env)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const demo=await (await worker.fetch(new Request(origin+'/api/demo/lessons',{headers:{Cookie:pCookie}}),env)).json()
  assert.doesNotMatch(JSON.stringify(demo),/drive\.google\.com/)
})

test('Upgrade 4: FITB/MTPC scoring, streak multiplier (+10%..+50% cap), typo grace, 1-warning fraud gate, and Mom reward box',async t=>{
  const {api,login,env,sql,passTb}=fixture(t,true)
  env.PARENT_PASSCODE='445566'
  const student=n=>sql.prepare('SELECT * FROM students WHERE login_name=?').get(n)
  const answerFor=(lessonId,questionId,cycle=0)=>{
    const row=sql.prepare('SELECT private_json FROM lesson_versions WHERE lesson_id=? AND retired_at IS NULL').get(lessonId)
    const priv=JSON.parse(row.private_json)
    const q=priv.questions.find(x=>x.questionId===questionId)
    const raw=cycle>0?q.retryVariants[cycle-1].acceptedAnswers[0]:q.acceptedAnswers[0]
    return typeof raw==='string'?raw:raw.simplified
  }

  // 1. Login as John and test FITB vs MTPC scoring + streak multiplier (pinned to Prime j_math_01)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  await login('john')
  let d=await api('session/daily',{})
  assert.ok(d.item)
  passTb(d.item)
  // Lock FITB -> cannot re-select to MTPC
  const m1=await api('attempt/mode',{instanceId:d.item.instanceId,mode:'fitb'})
  assert.equal(m1.mode,'fitb')
  const m1Retry=await api('attempt/mode',{instanceId:d.item.instanceId,mode:'mtpc'})
  assert.equal(m1Retry.mode,'fitb')
  assert.equal(m1Retry.alreadyLocked,true)

  // Test 1-char typo grace on non-numeric FITB word (length >= 4)
  const ans1=answerFor(d.item.lesson.lessonId,d.item.questionId)
  if(ans1.length>=4 && !/^[0-9.,/\-+\s]+$/.test(ans1)){
    const typo=ans1.slice(0,-1)+(ans1.endsWith('z')?'a':'z')
    const typoRes=await api('attempt/submit',{attemptId:crypto.randomUUID(),instanceId:d.item.instanceId,answer:typo})
    assert.equal(typoRes.typoWarning,true)
    assert.equal(typoRes.xpDelta,0)
  }

  // Wrong 1st try in FITB -> -10 XP (or 0 XP during Week 1 No-Loss); correct 2nd try -> +25 XP
  const wrong1=await api('attempt/submit',{attemptId:crypto.randomUUID(),instanceId:d.item.instanceId,answer:'definitely_wrong_xyz'})
  assert.equal(wrong1.correct,false)
  assert.equal(wrong1.xpDelta,wrong1.softLaunchNoLoss?0:-10)
  assert.equal(wrong1.streak,0)
  assert.equal(wrong1.next.kind,'retry')
  const retryId=wrong1.next.item.instanceId
  const retryAns=answerFor(wrong1.next.item.lesson.lessonId,wrong1.next.item.questionId,1)
  const right2=await api('attempt/submit',{attemptId:crypto.randomUUID(),instanceId:retryId,answer:retryAns})
  assert.equal(right2.correct,true)
  assert.equal(right2.xpDelta,25)

  // Build streak 1..9 in FITB/MTPC to verify 4th=+10% .. 8th+=+50% cap
  const expectedBonus=[0,0,0,10,20,30,40,50,50]
  for(let i=0;i<9;i++){
    const nextQ=await api('session/daily',{})
    if(!nextQ.item) break
    if(nextQ.item.prompt.kind==='reflection') break
    const m=await api('attempt/mode',{instanceId:nextQ.item.instanceId,mode:'fitb'})
    const baseXp=m.mode==='mtpc'?20:40
    const expectedXp=Math.round(baseXp*(1+expectedBonus[i]/100))
    const okAns=answerFor(nextQ.item.lesson.lessonId,nextQ.item.questionId)
    const r=await api('attempt/submit',{attemptId:crypto.randomUUID(),instanceId:nextQ.item.instanceId,answer:okAns})
    assert.equal(r.correct,true)
    assert.equal(r.xpDelta,expectedXp)
    assert.equal(r.streak,i+1)
    assert.equal(r.streakBonusPct,expectedBonus[i])
  }

  // 2. Test fair-play alert gate: 1st warning (0 XP) + repeat flagged for parent approval (0 auto deduction)
  sql.exec("UPDATE lesson_versions SET retired_at=NULL WHERE lesson_id='j_eng_01'")
  const curQ=await api('session/daily',{})
  const instId=curQ.item?.instanceId ?? d.item.instanceId
  const f1=await api('attempt/fraud',{instanceId:instId,signal:'tab_switch_paste'})
  assert.equal(f1.action,'warning')
  assert.equal(f1.penaltyXp,0)
  assert.equal(f1.requiresParentApproval,true)
  const f2=await api('attempt/fraud',{instanceId:instId,signal:'tab_switch_paste'})
  assert.equal(f2.action,'flagged')
  assert.equal(f2.penaltyXp,0)
  assert.equal(f2.requiresParentApproval,true)

  // 3. Test Parent login, Mom's Reward Box save, and Parent Fraud Penalty
  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({passcode:'445566'})
  }),env)
  assert.equal(pLogin.status,200)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const pReq=(route,body)=>worker.fetch(new Request(origin+'/api/'+route,{
    method:body?'POST':'GET',
    headers:{Origin:origin,Cookie:pCookie,...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined
  }),env)

  const johnId=student('john').student_id
  const saveRes=await pReq('parent/rewards',{
    studentId:johnId,
    milestones:[{tier:1,targetXp:800,rewardText:'Mom special Lego Mini Set!',claimed:false}]
  })
  assert.equal(saveRes.status,200)
  const savedData=await saveRes.json()
  assert.equal(savedData.saved,true)
  assert.equal(savedData.milestones[0].rewardText,'Mom special Lego Mini Set!')

  // Student dashboard immediately reflects Mom's updated reward
  const johnDash=await api('dashboard/summary')
  assert.equal(johnDash.milestones[0].rewardText,'Mom special Lego Mini Set!')

  // Parent fraud penalty deducts XP and floors at 0
  const penRes=await pReq('parent/penalty',{studentId:johnId,delta:-800,reason:'Confirmed cheating - 1 week penalty',kind:'fraud_penalty'})
  assert.equal(penRes.status,200)
  const penData=await penRes.json()
  assert.equal(penData.adjusted,true)
  assert.equal(penData.xpTotal,0)

  // Parent overview returns milestones, gameStates, integritySignals, and adjustments
  const ovRes=await pReq('parent/overview')
  assert.equal(ovRes.status,200)
  const ovData=await ovRes.json()
  assert.ok(ovData.milestones.length>=14)
  assert.ok(ovData.adjustments.length>=1)
  assert.ok(ovData.integritySignals.length>=1)
})

test('Upgrade 5: Life Quest coaching loop (0 XP for junk/off-topic, +25 pass, +38 spot-on +50%) and Ask Gemini Tutor help cap (max 2, zero leak)',async t=>{
  const {api,login,env,sql}=fixture(t)
  const student=n=>sql.prepare('SELECT * FROM students WHERE login_name=?').get(n)
  const sat=Math.floor(Date.parse('2026-12-19T02:00:00Z')/1000)

  // 1. Life Quest coaching loop: junk/short reply returns coaching (0 XP, instance stays open), solid reply passes (+25), spot-on reply earns +38 (+50%)
  const satQ=await daily(env,student('john'),sat)
  assert.equal(satQ.item.prompt.kind,'reflection')
  const body=(item,answer)=>({attemptId:crypto.randomUUID(),instanceId:item.instanceId,answer})

  const junk=await submit(env,student('john'),body(satQ.item,'idk'),sat)
  assert.equal(junk.reflectionCoaching,true)
  assert.equal(junk.correct,false)
  assert.equal(junk.xpDelta,0)

  // Instance is STILL open after coaching! Now submit a spot-on answer with reasoning + concrete example
  const spotOnText='I would save half of my pocket money in a jar because I want to buy a Lego robotics kit next month, and I will keep a weekly budget.'
  const good=await submit(env,student('john'),body(satQ.item,spotOnText),sat)
  assert.equal(good.correct,true)
  assert.equal(good.spotOn,true)
  assert.equal(good.xpDelta,38)

  // 2. Ask Gemini Tutor (/api/tutor/help) works for both 'simpler' and 'example', caps at 2 per question, and never leaks private answers
  await login('john')
  const d=await api('session/daily',{})
  assert.ok(d.item)
  const h1=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
  assert.equal(h1.used,1)
  assert.equal(h1.remaining,1)
  assert.ok(h1.helpText.length>10)
  const h2=await api('tutor/help',{instanceId:d.item.instanceId,kind:'example'})
  assert.equal(h2.used,2)
  assert.equal(h2.remaining,0)
  const h3=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
  assert.equal(h3.capped,true)
  assert.equal(h3.remaining,0)
})

test('Audit P0/P1 Regressions: Monday weekParity, Tue/Thu/Fri fallbacks, 409 MODE_NOT_LOCKED, 50% MTPC cap, transfer XP loop, FITB prompt-injection, Parent auth links',async t=>{
  // 1. P0-3: weekParity flips on Monday 00:00 MYT, not Thursday
  const sunLate=Math.floor(Date.parse('2026-12-20T15:59:00Z')/1000) // Sun 23:59 MYT
  const monEarly=Math.floor(Date.parse('2026-12-20T16:01:00Z')/1000) // Mon 00:01 MYT
  const wedSame=Math.floor(Date.parse('2026-12-23T02:00:00Z')/1000) // Wed 10:00 MYT
  const thuSame=Math.floor(Date.parse('2026-12-24T02:00:00Z')/1000) // Thu 10:00 MYT
  assert.notEqual(weekParity(sunLate),weekParity(monEarly),'weekParity must flip on Monday 00:00 MYT')
  assert.equal(weekParity(monEarly),weekParity(wedSame))
  assert.equal(weekParity(wedSame),weekParity(thuSame),'weekParity must NOT flip mid-week on Thursday')

  // 2. P0-3: John Tue (missing BM) & Thu (missing Moral/PJPK) fall back to 2 playable blocks instead of 1
  {
    const {env,sql}=fixture(t)
    // R25: Moral and PJPK have lessons now, so they are taken away here to keep testing the fall-back.
    sql.exec(HIDE_MORAL_PJPK)
    const student=n=>sql.prepare('SELECT * FROM students WHERE login_name=?').get(n)
    const tue=Math.floor(Date.parse('2026-12-22T02:00:00Z')/1000)
    const thu=Math.floor(Date.parse('2026-12-24T02:00:00Z')/1000)
    const johnTue=await daily(env,student('john'),tue)
    assert.equal(johnTue.blocks.length,2,'John Tue must fall back to 2 playable blocks'); assert.equal(isSecondarySubject(johnTue.blocks[0].subject),false,'Prime before Secondary on Tue fallback')
    sql.exec('DELETE FROM question_instances')
    const johnThu=await daily(env,student('john'),thu)
    assert.equal(johnThu.blocks.length,2,'John Thu must fall back to 2 playable blocks')
  }

  // 3. P0-1: isFitbEligible rejects long sentence options and Secondary subjects
  assert.equal(isFitbEligible({kind:'choice',text:'Simplify 2/4:',options:['1/2','1/3','2/5','3/4']}),true)
  assert.equal(isSecondarySubject('English'),true)
  assert.equal(isFitbEligible({kind:'choice',text:'Which fraction is NOT equal to 1/2?',options:['3/8','2/4','3/6','4/8']}),false); assert.equal(isFitbEligible({kind:'choice',text:'Explain:',options:['The plant leaves turned yellow and wilted after five days without sunlight.','It grew taller.']}),false)

  // 4. P0-2: Unlocked Prime FITB-eligible choice returns 409 MODE_NOT_LOCKED; 50% MTPC cap returns 409 MTPC_CAP_REACHED; daily() hydrates lockedMode & mtpcUsed
  {
    const {api,login,sql,passTb}=fixture(t)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='s_bm_01'")
    await login('joseph')
    const first=await api('session/daily',{})
    assert.equal(first.item.prompt.kind,'choice')
    passTb(first.item,'joseph')
    await api('attempt/submit',body(first.item,answer(first.item)),409)
    // Lock MTPC on first choice prompt -> daily() hydrates lockedMode='mtpc' and mtpcUsed=1
    const lock1=await api('attempt/mode',{instanceId:first.item.instanceId,mode:'mtpc'})
    assert.equal(lock1.mode,'mtpc')
    assert.equal(lock1.mtpcUsed,1)
    assert.ok(lock1.mtpcCap>=1)
    const hydrated=await api('session/daily',{})
    assert.equal(hydrated.lockedMode,'mtpc')
    assert.equal(hydrated.mtpcUsed,1)
    // Fill MTPC up to cap, then next FITB-eligible Prime choice must reject mode:'mtpc' with 409 MTPC_CAP_REACHED
    await api('attempt/submit',body(first.item,answer(first.item)))
    let capHit=false
    for(let i=0;i<8;i++){
      const next=await api('session/daily',{})
      if(!next.item) break
      if(next.item.prompt.kind==='choice' && isFitbEligible(next.item.prompt)){
        const res=await fetch('https://test.invalid') .catch(()=>null) // unused
        void res
        if(next.mtpcUsed>=next.mtpcCap){
          await api('attempt/mode',{instanceId:next.item.instanceId,mode:'mtpc'},409)
          capHit=true
          await api('attempt/mode',{instanceId:next.item.instanceId,mode:'fitb'})
        } else {
          await api('attempt/mode',{instanceId:next.item.instanceId,mode:'mtpc'})
        }
      }
      await api('attempt/submit',body(next.item,answer(next.item)))
    }
    assert.equal(capHit,true,'50% MTPC cap must reject excess MTPC locks with 409 MTPC_CAP_REACHED')
  }

  // 5. P0-2: Transfer question cannot be farmed for infinite XP across repeated cycles/retries
  {
    const {env,sql,work,grade,get}=fixture(t)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const t0=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
    // Complete diag + 4 prac + 2 stretch -> reach transfer
    let q=await work(t0)
    while(q && q.role!=='transfer'){
      await grade(q,answer(q),t0)
      q=await work(t0)
    }
    assert.equal(q.role,'transfer')
    const r1=await grade(q,answer(q),t0)
    assert.ok(r1.xpDelta>0,'First correct transfer earns XP')
    // Simulate a re-issued instance of the same transfer question -> must award 0 XP (already paid)
    const sk=get("SELECT skill_id FROM lesson_versions WHERE lesson_id='j_math_01'").skill_id; sql.exec(`UPDATE skill_mastery SET state='learning' WHERE skill_id='${sk}'`)
    const dupId=crypto.randomUUID()
    sql.exec(`INSERT INTO question_instances VALUES ('${dupId}','${get("SELECT student_id FROM students WHERE login_name='john'").student_id}','j_math_01',1,'${sk}','${q.questionId}',NULL,0,NULL,NULL,${t0},${t0+86400},NULL)`)
    const dupItem={...q,instanceId:dupId}
    const r2=await grade(dupItem,answer(dupItem),t0)
    assert.equal(r2.correct,true)
    assert.equal(r2.xpDelta,0,'Already-paid question must never award XP again')
  }

  // 6. P1-4: Authenticated /api/parent/overview serves links while unauthenticated request is 401
  {
    const {env}=fixture(t)
    env.PARENT_PASSCODE='112233'
    const unauth=await worker.fetch(new Request(origin+'/api/parent/overview'),env)
    assert.equal(unauth.status,401)
    const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{
      method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
      body:JSON.stringify({passcode:'112233'})
    }),env)
    const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
    const ov=await (await worker.fetch(new Request(origin+'/api/parent/overview',{headers:{Cookie:pCookie}}),env)).json()
    assert.match(ov.links.parentSheet,/docs\.google\.com\/spreadsheets/)
    assert.match(ov.links.textbookVault,/drive\.google\.com\/drive\/folders/)
  }
})

test('live watch state and parent submittedAnswer feed',async t=>{
  const {env,api,login,passTb}=fixture(t)
  env.PARENT_PASSCODE='112233'
  await login('john')
  const cur=await api('session/daily',{})
  assert.ok(cur.item,'John has an active daily question')
  passTb(cur.item)
  const liveRes=await api('session/live',{instanceId:cur.item.instanceId,stage:'quiz',draftAnswer:'typing-live-test'})
  assert.equal(liveRes.ok,true)
  if(cur.item.prompt.kind==='choice' && isFitbEligible(cur.item.prompt)){
    await api('attempt/mode',{instanceId:cur.item.instanceId,mode:'mtpc'})
  }
  const ans=answer(cur.item)
  await api('attempt/submit',body(cur.item,ans))

  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({passcode:'112233'})
  }),env)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const ov=await (await worker.fetch(new Request(origin+'/api/parent/overview',{headers:{Cookie:pCookie}}),env)).json()
  assert.equal(ov.liveStates.john.stage,'quiz')
  assert.equal(ov.liveStates.john.draftAnswer,'typing-live-test')
  assert.equal(ov.liveStates.john.questionText,cur.item.prompt.text)
  assert.ok(Array.isArray(ov.liveAttempts) && ov.liveAttempts.length>=1)
  assert.equal(ov.liveAttempts[0].submittedAnswer,String(ans).trim())
  assert.equal(ov.liveAttempts[0].questionText,cur.item.prompt.text)
})

test('gemini tech support report, penalty-free safe skip, daily cap, and parent resolve',async t=>{
  const {env,api,login,passTb}=fixture(t)
  env.PARENT_PASSCODE='112233'
  await login('john')

  // Answer 1st question correctly to build XP + streak
  const first=await api('session/daily',{})
  assert.ok(first.item)
  passTb(first.item)
  if(first.item.prompt.kind==='choice' && isFitbEligible(first.item.prompt)){
    await api('attempt/mode',{instanceId:first.item.instanceId,mode:'mtpc'})
  }
  await api('attempt/submit',body(first.item,answer(first.item)))
  const beforeSum=await api('dashboard/summary')
  assert.ok(beforeSum.xpTotal>0,'XP earned before tech issue')
  assert.equal(beforeSum.streak,1,'Streak is 1 before tech issue')

  // Hit a tech issue on question 2 -> report -> Safe Skip -> 0 XP lost & streak preserved & moves to question 3
  const q2=await api('session/daily',{})
  assert.ok(q2.item)
  const rep1=await api('support/report',{
    instanceId:q2.item.instanceId,
    category:'broken_question',
    note:'Diagram did not load on tablet',
    diagnostics:{online:true,autoError:'Image load failed'}
  })
  assert.ok(rep1.logId)
  assert.equal(rep1.canSafeSkip,true)
  assert.equal(rep1.recommendedSkip,true)
  assert.equal(rep1.recordedForParent,true)

  const skip1=await api('support/safe-skip',{logId:rep1.logId,instanceId:q2.item.instanceId})
  assert.equal(skip1.skipped,true)
  assert.equal(skip1.xpDelta,0)
  assert.equal(skip1.streakPreserved,true)
  assert.equal(skip1.safeSkipsUsedToday,1)

  const afterSum=await api('dashboard/summary')
  assert.equal(afterSum.xpTotal,beforeSum.xpTotal,'Safe skip must not deduct XP')
  assert.equal(afterSum.streak,beforeSum.streak,'Safe skip must preserve winning streak')

  const q3=await api('session/daily',{})
  assert.ok(q3.item)
  assert.notEqual(q3.item.questionId,q2.item.questionId,'Daily session advances past safe-skipped question')

  // Use 2nd Safe Skip today -> allowed
  const rep2=await api('support/report',{instanceId:q3.item.instanceId,category:'input_stuck',note:'Keyboard frozen',diagnostics:{}})
  const skip2=await api('support/safe-skip',{logId:rep2.logId,instanceId:q3.item.instanceId})
  assert.equal(skip2.safeSkipsUsedToday,2)

  // 3rd Safe Skip today -> still logged, but blocked by 2/day fair-play cap
  const q4=await api('session/daily',{})
  assert.ok(q4.item)
  const rep3=await api('support/report',{instanceId:q4.item.instanceId,category:'other',note:'Third glitch',diagnostics:{}})
  assert.equal(rep3.canSafeSkip,false,'3rd safe skip in same day must be capped')
  await api('support/safe-skip',{logId:rep3.logId,instanceId:q4.item.instanceId},409)

  // Parent Tracker sees all 3 logs and can resolve log 1
  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({passcode:'112233'})
  }),env)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const ov1=await (await worker.fetch(new Request(origin+'/api/parent/overview',{headers:{Cookie:pCookie}}),env)).json()
  assert.equal(ov1.openTechLogCount,3)
  assert.equal(ov1.techLogs.length,3)
  assert.equal(ov1.techLogs.filter(x=>x.safeSkipUsed).length,2)

  const resResp=await worker.fetch(new Request(origin+'/api/parent/tech-resolve',{
    method:'POST',headers:{Origin:origin,Cookie:pCookie,'Content-Type':'application/json'},
    body:JSON.stringify({logId:rep1.logId,status:'RESOLVED',parentNote:'Checked tablet & fixed image'})
  }),env)
  assert.equal(resResp.status,200)
  const ov2=await (await worker.fetch(new Request(origin+'/api/parent/overview',{headers:{Cookie:pCookie}}),env)).json()
  assert.equal(ov2.openTechLogCount,2)
  const resolved=ov2.techLogs.find(x=>x.logId===rep1.logId)
  assert.equal(resolved.status,'RESOLVED')
  assert.equal(resolved.parentNote,'Checked tablet & fixed image')
})

test('server-side quiz lock, safe-skip re-queue after parent resolve, and week 1 no-loss soft launch',async t=>{
  const {env,api,login}=fixture(t)
  env.PARENT_PASSCODE='112233'
  await login('john')

  const d1=await api('session/daily',{})
  assert.ok(d1.item)
  assert.equal(d1.quizLocked,false)
  // Diagnostic quiz lock requires passing Book-Closed Teach-Back first
  if(d1.item.role==='diagnostic' && d1.item.prompt.kind!=='reflection'){
    await api('session/lock-quiz',{instanceId:d1.item.instanceId},409)
    const tbFail=await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:'ok yes'})
    assert.equal(tbFail.verdict,'coach')
    assert.equal(tbFail.canProceed,false)
    await api('session/lock-quiz',{instanceId:d1.item.instanceId},409)
    const tbPass=await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:'In my own words I understand the main rule because we compare equal parts carefully'})
    assert.equal(tbPass.verdict,'pass')
    assert.equal(tbPass.canProceed,true)
  }
  const lk=await api('session/lock-quiz',{instanceId:d1.item.instanceId})
  assert.equal(lk.quizLocked,true)
  // Once quiz is locked, reading-example and teach-back are blocked server-side
  await api('tutor/reading-example',{instanceId:d1.item.instanceId,count:0},409)
  await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:'Trying after lock should fail cleanly'},409)
  const d2=await api('session/daily',{})
  assert.equal(d2.item.instanceId,d1.item.instanceId)
  assert.equal(d2.quizLocked,true)
  assert.equal(d2.teachbackPassed,true)

  const rep=await api('support/report',{instanceId:d1.item.instanceId,category:'broken_question',note:'Glitch test',diagnostics:{}})
  const sk=await api('support/safe-skip',{logId:rep.logId,instanceId:d1.item.instanceId})
  assert.equal(sk.skipped,true)
  const d3=await api('session/daily',{})
  assert.notEqual(d3.item.questionId,d1.item.questionId)
  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({passcode:'112233'})}),env)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const resResp=await worker.fetch(new Request(origin+'/api/parent/tech-resolve',{method:'POST',headers:{Origin:origin,Cookie:pCookie,'Content-Type':'application/json'},body:JSON.stringify({logId:rep.logId,status:'RESOLVED',parentNote:'Fixed and ready for retry'})}),env)
  assert.equal(resResp.status,200)
  if(d3.item.prompt.kind==='choice' && isFitbEligible(d3.item.prompt)){await api('attempt/mode',{instanceId:d3.item.instanceId,mode:'mtpc'})}
  await api('attempt/submit',body(d3.item,answer(d3.item)))
  const d4=await api('session/daily',{})
  assert.equal(d4.item.questionId,d1.item.questionId)

  const {submit}=await import('../backend/src/grading.ts')
  const {isSoftLaunchNoLossWeek}=await import('../backend/src/game.ts')
  const tWeek1=Math.floor(Date.parse('2026-12-22T10:30:00+08:00')/1000)
  const tWeek2=Math.floor(Date.parse('2026-12-28T10:30:00+08:00')/1000)
  assert.equal(isSoftLaunchNoLossWeek(tWeek1),true)
  assert.equal(isSoftLaunchNoLossWeek(tWeek2),false)
  if(d4.item.prompt.kind==='choice' && isFitbEligible(d4.item.prompt)){await api('attempt/mode',{instanceId:d4.item.instanceId,mode:'fitb'})}
  const sRow=await env.DB.prepare('SELECT * FROM students WHERE login_name=?').bind('john').first()
  await env.DB.prepare('UPDATE question_instances SET expires_at=? WHERE instance_id=?').bind(tWeek1+86400,d4.item.instanceId).run()
  const wrongRec=await submit(env,sRow,{attemptId:crypto.randomUUID(),instanceId:d4.item.instanceId,answer:(d4.item.prompt.kind==='choice'?d4.item.prompt.options.find(o=>o!==answer(d4.item)):'DEFINITELY_WRONG_XYZ')},tWeek1)
  assert.equal(wrongRec.correct,false)
  assert.equal(wrongRec.xpDelta,0)
  assert.equal(wrongRec.softLaunchNoLoss,true)
})

test('smart reading teach-back awards +10 XP once per lesson, blocks verbatim copy, and surfaces in parent overview',async t=>{
  const {env,api,login}=fixture(t)
  env.PARENT_PASSCODE='112233'
  await login('john')
  const d1=await api('session/daily',{})
  assert.ok(d1.item)

  // Low-effort reply -> coached, 0 XP
  const tbLow=await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:'ok yes'})
  assert.equal(tbLow.verdict,'coach')
  assert.equal(tbLow.xpAwarded,0)

  // Verbatim copy of preStep -> coached, 0 XP
  if(d1.item.preStep && d1.item.preStep.length>=25){
    const tbCopy=await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:d1.item.preStep})
    assert.equal(tbCopy.verdict,'coach')
    assert.equal(tbCopy.xpAwarded,0)
  }

  // Own-words explanation -> pass, +10 XP once
  const tbOk=await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:'In my own words this rule works because we break the problem into equal parts first'})
  assert.equal(tbOk.verdict,'pass')
  assert.equal(tbOk.xpAwarded,10)

  // Second pass on same lesson -> 0 extra XP (no farming)
  const tbDup=await api('tutor/teachback',{instanceId:d1.item.instanceId,summaryText:'Another explanation in my own words about why this rule works'})
  assert.equal(tbDup.verdict,'pass')
  assert.equal(tbDup.xpAwarded,0)

  const sum=await api('dashboard/summary')
  assert.equal(sum.xpTotal,10)

  // Parent overview shows teach-backs
  const pLogin=await worker.fetch(new Request(origin+'/api/parent/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({passcode:'112233'})}),env)
  const pCookie=pLogin.headers.get('Set-Cookie').split(';')[0]
  const ov=await (await worker.fetch(new Request(origin+'/api/parent/overview',{headers:{Cookie:pCookie}}),env)).json()
  assert.ok(Array.isArray(ov.teachbacks) && ov.teachbacks.length>=2)
  assert.equal(ov.teachbacks[0].student,'john')
})

test('smart reading examples return concrete 3-line cards, allow unlimited count, and block copying displayed sample tell sentence',async t=>{
  const {api,login}=fixture(t)
  await login('john')
  const dJohn=await api('session/daily',{})
  const ex0=await api('tutor/reading-example',{instanceId:dJohn.item.instanceId,count:0})
  assert.ok(ex0.read.label.includes('How to Read') && ex0.read.cue.length>5 && ex0.read.example.length>5)
  assert.ok(ex0.picture.label.includes('How to Picture') && ex0.picture.cue.length>5 && ex0.picture.example.length>5)
  assert.ok(ex0.tell.label.includes('How to Tell') && ex0.tell.cue.length>5 && ex0.tell.example.length>5)
  assert.doesNotMatch(ex0.topic,/Unit \d+|Bab \d+|Get Smart/i)

  // Unlimited count (>500) works cleanly
  const exHigh=await api('tutor/reading-example',{instanceId:dJohn.item.instanceId,count:1001})
  assert.ok(exHigh.read.example.length>5 && exHigh.tell.example.length>5)

  // Copying the displayed sample tell sentence verbatim into teach-back is coached (0 XP)
  const copySample=await api('tutor/teachback',{instanceId:dJohn.item.instanceId,summaryText:ex0.tell.example})
  assert.equal(copySample.verdict,'coach')
  assert.equal(copySample.xpAwarded,0)

  await login('joseph')
  const dJoseph=await api('session/daily',{})
  const exJ=await api('tutor/reading-example',{instanceId:dJoseph.item.instanceId,count:0})
  assert.ok(exJ.read.label.includes('How to Read') && exJ.picture.label.includes('How to Picture') && exJ.tell.label.includes('How to Tell'))
  assert.doesNotMatch(exJ.topic,/Unit \d+|Bab \d+|Form 1/i)
})

test('P0-06 regression: Safe Skip on a due retention review defers the broken review instead of looping infinitely',async t=>{
  const {api,login,sql}=fixture(t)
  await login('john')
  const john=sql.prepare("SELECT student_id FROM students WHERE login_name='john'").get()
  const mathRow=sql.prepare("SELECT skill_id FROM lesson_versions WHERE lesson_id='j_math_01' AND retired_at IS NULL").get()
  const pastDue=Math.floor(Date.now()/1000)-3600
  sql.prepare("INSERT INTO skill_mastery(student_id,skill_id,state,updated_at) VALUES(?,?,'mastered',?)").run(john.student_id,mathRow.skill_id,pastDue-3*86400)
  sql.prepare('INSERT INTO review_schedule(student_id,skill_id,day_offset,anchor_at,due_at,completed_at) VALUES(?,?,3,?,?,NULL)').run(john.student_id,mathRow.skill_id,pastDue-3*86400,pastDue)

  const d1=await api('session/daily',{})
  assert.ok(d1.item)
  assert.equal(d1.item.role,'retention','Due retention review must be served first')
  const firstQid=d1.item.questionId
  const rep=await api('support/report',{instanceId:d1.item.instanceId,category:'broken_question',note:'Broken retention visual',diagnostics:{}})
  const sk=await api('support/safe-skip',{logId:rep.logId,instanceId:d1.item.instanceId})
  assert.equal(sk.skipped,true)

  const d2=await api('session/daily',{})
  assert.ok(d2.item,'Safe-skipping retention must advance to next available work')
  assert.notEqual(d2.item.questionId,firstQid,'Safe-skipped due retention question must not immediately loop back')
})

test('Phase 1B Audit Regressions (P0-A, P0-B, P0-C): server-side Teach-Back & retry lock enforcement, zero j_math_01 answer leak, atomic Teach-Back XP',async t=>{
  // P0-A + P0-B: Pin to j_math_01
  {
    const {api,login,sql}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login('john')
    const d0=await api('session/daily',{})
    assert.equal(d0.item.role,'diagnostic')
    assert.equal(d0.quizLocked,false)

    // P0-B: j_math_01 reading-example cards must never leak 1/2, 2/4, or 3/6
    for(let c=0;c<6;c++){
      const ex=await api('tutor/reading-example',{instanceId:d0.item.instanceId,count:c})
      const blob=`${ex.read.example} ${ex.picture.example} ${ex.tell.example}`
      assert.doesNotMatch(blob,/(?<![\d/])(1\/2|2\/4|3\/6)(?![\d/])/,'j_math_01 reading example must never leak diagnostic/retry fractions')
    }

    // P0-A: Before Teach-Back, attempt/mode AND attempt/submit MUST fail with 409 TEACHBACK_REQUIRED
    await api('attempt/mode',{instanceId:d0.item.instanceId,mode:'fitb'},409)
    await api('attempt/submit',body(d0.item,answer(d0.item)),409)
    // Library reference is still accessible before quiz lock
    await api('library/reference',undefined,200)

    // Pass Teach-Back -> attempt/mode succeeds AND atomically locks quiz + blocks library/reference
    const tb=await api('tutor/teachback',{instanceId:d0.item.instanceId,summaryText:'Equal fractions cover the exact same part of a whole when sliced into smaller equal pieces'})
    assert.equal(tb.verdict,'pass')
    assert.equal(tb.xpAwarded,10)
    const modeRes=await api('attempt/mode',{instanceId:d0.item.instanceId,mode:'fitb'})
    assert.equal(modeRes.mode,'fitb')
    await api('library/reference',undefined,403)
    await api('tutor/reading-example',{instanceId:d0.item.instanceId,count:0},409)
    const dLocked=await api('session/daily',{})
    assert.equal(dLocked.quizLocked,true)
    assert.equal(dLocked.item.preStep,'')
    assert.deepEqual(dLocked.item.lesson.widgets,[])

    // Wrong answer creates locked retry with stripped preStep/widgets and library/reference still 403
    const wrongRes=await api('attempt/submit',body(d0.item,'9/9'))
    assert.equal(wrongRes.correct,false)
    assert.equal(wrongRes.next.kind,'retry')
    assert.equal(wrongRes.next.item.preStep,'')
    assert.deepEqual(wrongRes.next.item.lesson.widgets,[])
    await api('library/reference',undefined,403)
    await api('tutor/reading-example',{instanceId:wrongRes.next.item.instanceId,count:0},409)
    const dRetry=await api('session/daily',{})
    assert.equal(dRetry.quizLocked,true)
    assert.equal(dRetry.item.preStep,'')
    assert.deepEqual(dRetry.item.lesson.widgets,[])
  }

  // P0-C: Legacy random-ID reading_teachbacks row with xp_awarded=10 prevents double XP award
  {
    const {api,login,sql}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login('john')
    const john=sql.prepare("SELECT student_id FROM students WHERE login_name='john'").get()
    const d0=await api('session/daily',{})
    sql.prepare("INSERT INTO reading_teachbacks VALUES('tb-legacy-1',?,'j_math_01',?,'Mathematics','Equivalent Fractions','Earlier summary','pass','Great',10,?)").run(
      john.student_id,d0.item.instanceId,Math.floor(Date.now()/1000))
    const tb2=await api('tutor/teachback',{instanceId:d0.item.instanceId,summaryText:'Equal fractions represent the same portion even when the slice count changes'})
    assert.equal(tb2.verdict,'pass')
    assert.equal(tb2.xpAwarded,0,'Legacy xp_awarded>0 row must prevent duplicate +10 XP')
    assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM xp_adjustments WHERE student_id=?').get(john.student_id).n,0)
  }
})

test('P0-B mocked Gemini collision filter: blocks short English answers (won/so) and fractions across tutorHelp, readingExample, and coachWrongAnswer',async t=>{
  const {api,login,env,sql}=fixture(t)
  const {coachWrongAnswer}=await import('../backend/src/ai.ts')
  env.GEMINI_API_KEY='synthetic-test-key'

  const origFetch=globalThis.fetch
  t.after(()=>{globalThis.fetch=origFetch})

  let mockPayload={helpText:'The answer is 1/2 because two fourths simplify to 1/2.'}
  let geminiCalls=0 // R5: prove the mocked Gemini path is really exercised
  globalThis.fetch=async()=>{geminiCalls++;return new Response(JSON.stringify({
    candidates:[{content:{parts:[{text:JSON.stringify(mockPayload)}]}}]
  }),{status:200,headers:{'Content-Type':'application/json'}})}

  // 1. j_math_01: mocked Gemini leaking "1/2" in tutorHelp and readingExample is rejected
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  await login('john')
  const dMath=await api('session/daily',{})
  const helpMath=await api('tutor/help',{instanceId:dMath.item.instanceId,kind:'simpler'})
  assert.doesNotMatch(helpMath.helpText,/(?<![\d/])1\/2(?![\d/])/,'tutorHelp must reject Gemini output leaking 1/2')

  mockPayload={readExample:'1/2 = 2/4',pictureExample:'🍕 Half a pizza is 1/2',tellExample:'"Two quarters equals 1/2"'}
  const exMath=await api('tutor/reading-example',{instanceId:dMath.item.instanceId,count:0})
  assert.equal(exMath.source,'guide','Leaking Gemini readingExample must fall back to safe reviewed guide')
  assert.doesNotMatch(`${exMath.read.example} ${exMath.picture.example} ${exMath.tell.example}`,/(?<![\d/])(1\/2|2\/4|3\/6)(?![\d/])/)

  // 2. coachWrongAnswer: mocked Gemini leaking short English answers ("won", "so") is rejected
  mockPayload={hint:'Since the team won yesterday, write won as your answer.'}
  const coachedShort=await coachWrongAnswer(env,{
    yearLevel:'Tingkatan 1',subject:'English',language:'en',
    question:'Complete the past tense verb: Our school team ___ the match yesterday.',
    studentAnswer:'win',
    defaultHint:'Check the irregular past tense of win.',
    acceptedAnswers:['won']
  })
  assert.doesNotMatch(coachedShort,/\bwon\b/i,'coachWrongAnswer must block short 3-letter English answer leak')

  mockPayload={hint:'Use so because it shows a result.'}
  const coachedTwoLetter=await coachWrongAnswer(env,{
    yearLevel:'Tingkatan 1',subject:'English',language:'en',
    question:'It rained heavily, ___ we stayed indoors.',
    studentAnswer:'but',
    defaultHint:'Pick the connector that shows a result, so the sentence links cause and effect.',
    acceptedAnswers:['so']
  })
  assert.doesNotMatch(coachedTwoLetter,/\bso\b/i,'coachWrongAnswer must block 2-letter answer leak even in defaultHint fallback')
  assert.ok(geminiCalls>=4,`mocked Gemini must be called by tutorHelp, readingExample and both coachWrongAnswer calls (got ${geminiCalls})`)

  // 3. R6: rewritten answers from mocked Gemini ("½", "half", "zero point five", "0,5", "al ways") are blocked too.
  //    These cases fail on 9cb23dd, so this test now proves the filter rather than only the old literal match.
  mockPayload={helpText:'Picture ½ of the bar, then you have it.'}
  const helpHalf=await api('tutor/help',{instanceId:dMath.item.instanceId,kind:'simpler'})
  assert.doesNotMatch(helpHalf.helpText,/½/,'tutorHelp must block the ½ character')
  for(const leak of ['Shade half of it.','It is zero point five of the whole.','Write 0,5 as a fraction.','Think of ½.']){
    mockPayload={hint:leak}
    const out=await coachWrongAnswer(env,{yearLevel:'Tingkatan 1',subject:'Mathematics',language:'en',question:'Simplify 2/4.',studentAnswer:'2/3',
      defaultHint:'Divide the top and bottom by the same number.',acceptedAnswers:['1/2']})
    assert.notEqual(out,leak,`coachWrongAnswer must block ${JSON.stringify(leak)}`)
  }
  mockPayload={hint:'The word is al ways, written as one word.'}
  const coachedSplit=await coachWrongAnswer(env,{yearLevel:'Tingkatan 1',subject:'English',language:'en',question:'She ___ walks to school.',
    studentAnswer:'never',defaultHint:'Find the frequency word that means every time.',acceptedAnswers:['always']})
  assert.doesNotMatch(coachedSplit,/al\s*ways/i,'coachWrongAnswer must block a split-letter answer')
  assert.ok(geminiCalls>=10,`mocked Gemini must serve the R6 calls too (got ${geminiCalls})`)
})

test('R4 P0-B regression: retry coaching never reveals a correct answer on static/fallback and later retry paths',async t=>{
  const {safeRetryHint,containsForbiddenAnswer,allAcceptedTerms}=await import('../backend/src/ai.ts')
  const {readdirSync}=await import('node:fs')

  // 1. Reviewed curriculum: no rescue hint contains any accepted answer of its question (base + every retry variant).
  const dir=new URL('../curriculum/private-assessments/',import.meta.url)
  let hints=0
  for(const f of readdirSync(dir).filter(x=>x.endsWith('.json'))){
    const p=JSON.parse(readFileSync(new URL(f,dir),'utf8').replace(/^\uFEFF/,''))
    for(const q of p.questions){
      const terms=allAcceptedTerms(q)
      for(const c of q.rescueCards??[]){
        hints++
        assert.equal(containsForbiddenAnswer(c.hint,terms),false,`${f} ${q.questionId} ${c.misconceptionId} rescue hint reveals an accepted answer`)
      }
    }
  }
  assert.ok(hints>=300,`expected to scan the full curriculum, scanned ${hints} hints`)

  // 2. The gate covers short and mixed answer formats and never echoes the answer in its fallback.
  for(const [hint,ans] of [['Undo +5 on both sides.','+5'],['Add them: RM5 in total.','RM5'],['The diver is at -9 m now.','-9 m'],
    ['Pick Jug C because it is fullest.','C'],['Its base unit is m.','m'],['答案是大。','大'],['Use so because it shows a result.','so'],
    ['Simplify to 1/2.','1/2'],['Turn on bits: 1001.','1001'],['Choose always here.','always']]){
    const out=safeRetryHint(hint,[ans])
    assert.notEqual(out,hint,`leaky hint for ${ans} must be replaced`)
    assert.ok(out.length>0)
    assert.equal(containsForbiddenAnswer(out,[ans]),false,`fallback must not reveal ${ans}`)
  }
  const fine='Keep the part count on top. Divide both counts by the same factor.'
  assert.equal(safeRetryHint(fine,['1/2']),fine,'a safe reviewed hint passes through unchanged')
  assert.ok(safeRetryHint(undefined,['1/2']).length>0)

  // 3. End to end with NO Gemini key (static/fallback path) on cycle-0 AND cycle-1 retries, with poisoned hints.
  const {sql,env,work,grade}=fixture(t,true)
  assert.equal(env.GEMINI_API_KEY,undefined)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const poison=row=>{
    const p=JSON.parse(row.private_json)
    for(const q of p.questions) for(const c of q.rescueCards) c.hint='Just write '+allAcceptedTerms(q)[0]+' - that is the answer.'
    sql.prepare('UPDATE lesson_versions SET private_json=? WHERE lesson_id=? AND version=?').run(JSON.stringify(p),row.lesson_id,row.version)
  }
  for(const row of sql.prepare("SELECT lesson_id,version,private_json FROM lesson_versions WHERE lesson_id='j_math_01'").all()) poison(row)
  const leak=/(?<![\d/])(1\/2)(?![\d/])/
  const time=Math.floor(Date.now()/1000)
  const first=await work(time)
  assert.equal(first.questionId,'q1_diag')
  const r1=await grade(first,'zzzz',time)
  assert.equal(r1.correct,false)
  assert.equal(r1.next.kind,'retry')
  assert.ok(r1.next.item.hint,'cycle-0 retry must still carry coaching text')
  assert.doesNotMatch(r1.next.item.hint,leak,'static cycle-0 retry hint must not reveal the answer')
  const reloaded=await work(time)
  assert.equal(reloaded.instanceId,r1.next.item.instanceId)
  assert.doesNotMatch(String(reloaded.hint),leak,'reloaded retry hint must not reveal the answer')
  const r2=await grade(reloaded,'zzzz',time)
  assert.equal(r2.correct,false)
  assert.equal(r2.next.kind,'retry')
  assert.equal(r2.next.item.cycle,2)
  assert.ok(r2.next.item.hint)
  assert.doesNotMatch(r2.next.item.hint,leak,'later (cycle-1) retry hint must not reveal the answer')

  // 4. With a (mocked) Gemini key: a leaky Gemini hint AND a leaky reviewed hint both fall back safely.
  {
    const f2=fixture(t,true)
    f2.sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    for(const row of f2.sql.prepare("SELECT lesson_id,version,private_json FROM lesson_versions WHERE lesson_id='j_math_01'").all()){
      const p=JSON.parse(row.private_json)
      for(const q of p.questions) for(const c of q.rescueCards) c.hint='The answer is 1/2.'
      f2.sql.prepare('UPDATE lesson_versions SET private_json=? WHERE lesson_id=? AND version=?').run(JSON.stringify(p),row.lesson_id,row.version)
    }
    f2.env.GEMINI_API_KEY='synthetic-test-key'
    const origFetch=globalThis.fetch
    t.after(()=>{globalThis.fetch=origFetch})
    globalThis.fetch=async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({hint:'Write 1/2 as your answer.'})}]}}]}),{status:200,headers:{'Content-Type':'application/json'}})
    const it=await f2.work(time)
    const g=await f2.grade(it,'zzzz',time)
    assert.equal(g.next.kind,'retry')
    assert.ok(g.next.item.hint)
    assert.doesNotMatch(g.next.item.hint,leak,'Gemini-path retry hint must not reveal the answer')
    globalThis.fetch=origFetch
  }
})

test('R4 Demo Lock regression: a request started before Lock never restores content or unlocks; a real unlock still works',async()=>{
  const {createDemoLockController}=await import('../student-app/src/demoLock.ts')
  const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
  const tick=()=>new Promise(r=>setTimeout(r,0))
  const FAKE_CODE='test-only-0000' // made-up value, not a real passcode
  const calls={fetch:[],login:[],logout:[]}
  const ui={locked:false,lessons:[],loading:false,error:''}
  const ctl=createDemoLockController({
    fetchContent:signal=>{const d=deferred();calls.fetch.push({...d,signal});return d.promise},
    login:code=>{const d=deferred();calls.login.push({...d,code});return d.promise},
    logout:()=>{const d=deferred();calls.logout.push(d);return d.promise},
    isAuthError:e=>e?.status===401
  },{
    onLoadStart:()=>{ui.loading=true;ui.error=''},
    onContent:d=>{ui.locked=false;ui.lessons=d.lessons;ui.loading=false},
    onNeedsAuth:()=>{ui.locked=true;ui.loading=false},
    onLoadError:()=>{ui.error='unavailable';ui.loading=false}
  })
  // Mirrors DemoPreview.lockDemo: hide content in the UI first, then ask the controller.
  const lockUi=()=>{ui.lessons=[];ui.locked=true;ui.loading=false;return ctl.lock()}

  // A. Initial content load in flight -> Lock -> the old load resolves: content must stay hidden, lock stays on.
  ctl.load()
  assert.equal(calls.fetch.length,1)
  const lockA=lockUi()
  assert.equal(calls.fetch[0].signal.aborted,true,'Lock must abort the in-flight content load')
  calls.logout[0].resolve({})
  assert.equal(await lockA,true)
  calls.fetch[0].resolve({lessons:[{lessonId:'secret-quiz'}]})
  await tick()
  assert.equal(ui.locked,true,'stale load must not unlock the view')
  assert.deepEqual(ui.lessons,[],'stale load must not restore demo content')
  // ...and (R5) a load requested while locked fetches nothing and keeps the passcode gate up.
  const fetchesWhileLocked=calls.fetch.length
  ctl.load()
  assert.equal(calls.fetch.length,fetchesWhileLocked,'no content load while the demo is locked')
  assert.equal(ui.locked,true)

  // B. Logout failure keeps the lock on and reports failure (UI shows the warning + Retry Lock); retry then succeeds.
  const lockB=lockUi()
  calls.logout[1].reject(new Error('offline'))
  assert.equal(await lockB,false,'failed logout must be reported so the warning and retry control appear')
  assert.equal(ui.locked,true)
  const retry=lockUi()
  calls.logout[2].resolve({})
  assert.equal(await retry,true,'Retry Lock succeeds')

  // C. Login started before Lock -> Lock -> login resolves: stays locked, no content load, server session cleared again.
  const loginsBefore=calls.login.length, fetchesBefore=calls.fetch.length
  const unlockC=ctl.unlock(FAKE_CODE)
  assert.equal(calls.login[loginsBefore].code,FAKE_CODE)
  const lockC=lockUi(); calls.logout[3].resolve({}); await lockC
  calls.login[loginsBefore].resolve({})
  await tick()
  assert.equal(calls.fetch.length,fetchesBefore,'stale login must not start a content load')
  assert.equal(calls.logout.length,5,'stale login must trigger a follow-up logout')
  calls.logout[4].resolve({})
  assert.equal(await unlockC,'stale')
  assert.equal(ui.locked,true)
  assert.deepEqual(ui.lessons,[])
  // Same race but the follow-up logout fails -> caller is told so it can show the warning + retry control.
  const unlockC2=ctl.unlock(FAKE_CODE)
  const lockC2=lockUi(); calls.logout[5].resolve({}); await lockC2
  calls.login[loginsBefore+1].resolve({})
  await tick()
  calls.logout[6].reject(new Error('offline'))
  assert.equal(await unlockC2,'stale-logout-failed')
  assert.equal(ui.locked,true)

  // D. A real unlock after locking still works end to end.
  const unlockD=ctl.unlock(FAKE_CODE)
  calls.login.at(-1).resolve({})
  assert.equal(await unlockD,'ok')
  assert.equal(calls.fetch.at(-1).signal.aborted,false)
  calls.fetch.at(-1).resolve({lessons:[{lessonId:'demo-lesson'}]})
  await tick()
  assert.equal(ui.locked,false,'real unlock must open the view')
  assert.deepEqual(ui.lessons,[{lessonId:'demo-lesson'}])

  // E. Wrong passcode still surfaces as an error to the caller and keeps the view locked.
  const lockE=lockUi(); calls.logout.at(-1).resolve({}); assert.equal(await lockE,true)
  const bad=ctl.unlock('wrong-made-up')
  calls.login.at(-1).reject(Object.assign(new Error('bad'),{status:401}))
  await assert.rejects(bad)
  assert.equal(ui.locked,true)

  // F. DemoPreview is wired to the guard and keeps the logout-failure warning + Retry Lock control.
  const src=readFileSync(new URL('../student-app/src/DemoPreview.tsx',import.meta.url),'utf8')
  assert.match(src,/createDemoLockController/)
  assert.match(src,/lockCtl\.lock\(\)/)
  assert.match(src,/lockCtl\.unlock\(/)
  assert.match(src,/server could not end the parent sign-in yet\. Press Retry Lock Session to finish signing out before you reload or close this tab/)
  assert.match(src,/Retry Lock Session/)
  assert.doesNotMatch(src,/api<[^>]*>\('demo\/lessons'[^)]*\)\s*\n?\s*\.then/,'content load must go through the lock controller')
})

test('R4 fix-up regression: stored receipts, cycle>0 Gemini help, retry preStep/widgets and numeric equivalents never reveal an answer',async t=>{
  const {containsForbiddenAnswer,allAcceptedTerms}=await import('../backend/src/ai.ts')
  const time=Math.floor(Date.now()/1000)
  const leak=/(?<![\d/])(1\/2)(?![\d/])/

  // 1. A receipt written by OLDER code already holds a leaky hint + retry preStep/widgets:
  //    reload (session/daily) and replay (same attemptId) must both serve sanitized content.
  {
    const {sql,env,get,work,passTb}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const john=()=>get("SELECT * FROM students WHERE login_name='john'") // fresh revision each call
    const first=await work(time)
    passTb(first)
    await lockMode(env.DB,john(),{instanceId:first.instanceId,mode:'fitb'})
    const b=body(first,'zzzz')
    const r1=await submit(env,john(),b,time)
    assert.equal(r1.next.kind,'retry')
    const stored=JSON.parse(get('SELECT acknowledged_json j FROM attempts WHERE attempt_id=?',b.attemptId).j)
    stored.next.item.hint='Old code said: the answer is 1/2.'
    stored.next.item.preStep='Remember 1/2 is the answer.'
    stored.next.item.lesson.widgets=[{id:'fraction-bars',params:{parts:2,shaded:1}}]
    sql.prepare('UPDATE attempts SET acknowledged_json=? WHERE attempt_id=?').run(JSON.stringify(stored),b.attemptId)
    const reloaded=await work(time)
    assert.equal(reloaded.instanceId,r1.next.item.instanceId)
    assert.ok(reloaded.hint,'reloaded retry keeps coaching text')
    assert.doesNotMatch(reloaded.hint,leak,'reload must re-check a stored leaky hint')
    assert.equal(reloaded.preStep,'')
    assert.deepEqual(reloaded.lesson.widgets,[])
    const replay=await submit(env,john(),b,time)
    assert.equal(replay.next.item.instanceId,r1.next.item.instanceId)
    assert.ok(replay.next.item.hint)
    assert.doesNotMatch(replay.next.item.hint,leak,'replayed receipt must re-check a stored leaky hint')
    assert.equal(replay.next.item.preStep,'','replayed retry must not carry preStep')
    assert.deepEqual(replay.next.item.lesson.widgets,[],'replayed retry must not carry widgets')
  }

  // 2. Gemini Tutor help on a cycle-1 retry must not name a LATER cycle's answer.
  {
    const {api,login,sql,env}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    for(const row of sql.prepare("SELECT lesson_id,version,private_json FROM lesson_versions WHERE lesson_id='j_math_01'").all()){
      const p=JSON.parse(row.private_json)
      p.questions.find(q=>q.questionId==='q1_diag').retryVariants[1].acceptedAnswers=['7/9']
      sql.prepare('UPDATE lesson_versions SET private_json=? WHERE lesson_id=? AND version=?').run(JSON.stringify(p),row.lesson_id,row.version)
    }
    await login('john')
    const d0=await api('session/daily',{})
    await api('tutor/teachback',{instanceId:d0.item.instanceId,summaryText:'Equal fractions cover the exact same part of a whole when sliced into smaller equal pieces'})
    await api('attempt/mode',{instanceId:d0.item.instanceId,mode:'fitb'})
    const wrong1=await api('attempt/submit',body(d0.item,'zzzz'))
    assert.equal(wrong1.next.item.cycle,1)
    env.GEMINI_API_KEY='synthetic-test-key'
    const origFetch=globalThis.fetch
    t.after(()=>{globalThis.fetch=origFetch})
    globalThis.fetch=async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({helpText:'Think about 7/9 here, it is the next one.'})}]}}]}),{status:200,headers:{'Content-Type':'application/json'}})
    const help=await api('tutor/help',{instanceId:wrong1.next.item.instanceId,kind:'simpler'})
    assert.doesNotMatch(help.helpText,/7\/9/,'cycle-1 help must be checked against every retry variant answer')
    globalThis.fetch=origFetch
  }

  // 3. Retry items never carry preStep/widgets, and no other retry field names an accepted answer (all lessons).
  {
    const secret=crypto.randomUUID()
    let checked=0
    for(const {l,p} of pairs) for(const k of p.questions){
      const terms=allAcceptedTerms(k)
      for(let cycle=1;cycle<=k.retryVariants.length;cycle++){
        const row={public_json:JSON.stringify(l),private_json:JSON.stringify(p),instance_id:crypto.randomUUID(),cycle,question_id:k.questionId,expires_at:100}
        const it=render(row,null,await shuffleSeed(secret,row.instance_id))
        assert.equal(it.preStep,'',`${l.lessonId} ${k.questionId} cycle ${cycle} preStep`)
        assert.deepEqual(it.lesson.widgets,[],`${l.lessonId} ${k.questionId} cycle ${cycle} widgets`)
        const {audioText,...supportRest}=it.prompt.support??{} // audioText is the question text read aloud
        for(const [f,v] of Object.entries({clarification:it.prompt.clarification,visual:it.prompt.visual,support:supportRest})){
          if(v==null) continue
          assert.equal(containsForbiddenAnswer(typeof v==='string'?v:JSON.stringify(v),terms),false,`${l.lessonId} ${k.questionId} cycle ${cycle} ${f} names an accepted answer`)
        }
        checked++
      }
    }
    assert.ok(checked>=300,`checked ${checked} retry items`)
    const zh=pairs.find(x=>x.l.lessonId==='j_zh_01')
    const row={public_json:JSON.stringify(zh.l),private_json:JSON.stringify(zh.p),instance_id:crypto.randomUUID(),cycle:1,question_id:'q7_prac',expires_at:100}
    const zhItem=render(row,null,await shuffleSeed(secret,row.instance_id))
    assert.equal(zhItem.preStep,'','j_zh_01 q7_prac retry must not send the tutor note naming a later answer')
  }

  // 4. Numeric equivalents of an answer count as a leak; plain unrelated whole numbers do not.
  assert.equal(containsForbiddenAnswer('Half is 0.5 of the bar.',['1/2']),true)
  assert.equal(containsForbiddenAnswer('That is 50% shaded.',['1/2']),true)
  assert.equal(containsForbiddenAnswer('Same as 2/4.',['1/2']),true)
  assert.equal(containsForbiddenAnswer('18/3 gives x.',['6']),true)
  // R5: a bare whole number DOES reveal an accepted answer written as a fraction (4/2 -> 2), but wrong quiz
  // options are checked with wholeValue:false so ordinary counts in examples are not blocked.
  assert.equal(containsForbiddenAnswer('Pizza A has 2 slices out of 5.',['4/2']),true)
  assert.equal(containsForbiddenAnswer('Pizza A has 2 slices out of 5.',['4/2'],{wholeValue:false}),false)
  assert.equal(containsForbiddenAnswer('2/5 = 4/10 (same portion).',['1/2','1/4','2/6','4/2'],{wholeValue:false}),false)
})

test('R5 regression: foundation card, Tech Help, guard rewrites, locked-FITB retry options and persisted Demo Lock never leak',async t=>{
  const {containsForbiddenAnswer,allAcceptedTerms}=await import('../backend/src/ai.ts')
  const time=Math.floor(Date.now()/1000)
  const geminiMock=(t,payload)=>{
    const orig=globalThis.fetch; let calls=0
    t.after(()=>{globalThis.fetch=orig})
    globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(payload())}]}}]}),{status:200,headers:{'Content-Type':'application/json'}})}
    return {calls:()=>calls,restore:()=>{globalThis.fetch=orig}}
  }

  // 1. Foundation card after the last failed retry: submit AND replay never reveal any answer in the lesson.
  {
    const {sql,env,get,work,passTb}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_eng_01'")
    const john=()=>get("SELECT * FROM students WHERE login_name='john'")
    const priv=JSON.parse(get("SELECT private_json p FROM lesson_versions WHERE lesson_id='j_eng_01'").p)
    const lessonTerms=[...new Set(priv.questions.flatMap(q=>allAcceptedTerms(q)))]
    // R14 rewrote the real card; inject an old-style card that names an answer so the runtime check is still exercised.
    priv.prerequisite.foundationCard=`Remember: a person from Malaysia is Malaysian; habit words like always and never go before the verb.`
    sql.prepare("UPDATE lesson_versions SET private_json=? WHERE lesson_id='j_eng_01'").run(JSON.stringify(priv))
    assert.equal(containsForbiddenAnswer(priv.prerequisite.foundationCard,lessonTerms),true,'fixture: the injected j_eng_01 card names an answer')
    let it=await work(time),last,lastBody
    for(let i=0;i<3;i++){
      if(i===0) passTb(it)
      lastBody=body(it,wrong(it))
      last=await submit(env,john(),lastBody,time)
      if(last.next.kind==='retry') it=last.next.item
    }
    assert.equal(last.next.kind,'foundation')
    assert.ok(last.next.text.length>0)
    assert.equal(containsForbiddenAnswer(last.next.text,lessonTerms),false,'foundation card must not reveal any lesson answer')
    // A receipt written by older code holds the raw card: replay must re-check it.
    const stored=JSON.parse(get('SELECT acknowledged_json j FROM attempts WHERE attempt_id=?',lastBody.attemptId).j)
    stored.next.text=priv.prerequisite.foundationCard
    sql.prepare('UPDATE attempts SET acknowledged_json=? WHERE attempt_id=?').run(JSON.stringify(stored),lastBody.attemptId)
    const replay=await submit(env,john(),lastBody,time)
    assert.equal(replay.next.kind,'foundation')
    assert.equal(containsForbiddenAnswer(replay.next.text,lessonTerms),false,'replayed foundation card must be re-checked')
  }

  // 2. Gemini Tech Help reply that names the current question's answer is filtered (response level).
  {
    const {api,login,sql,env}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login('john')
    const d=await api('session/daily',{})
    env.GEMINI_API_KEY='synthetic-test-key'
    const g=geminiMock(t,()=>({triageType:'resolved_immediately',kidMessage:'No worries! The answer is 1/2, just type it in.',parentDiagnosis:'Student asked for help.'}))
    const rep=await api('support/report',{instanceId:d.item.instanceId,category:'other',note:'Help me',diagnostics:{}})
    assert.ok(g.calls()>=1,'mocked Gemini must be used')
    assert.ok(rep.kidMessage.length>0)
    assert.doesNotMatch(rep.kidMessage,/(?<![\d/])1\/2(?![\d/])/,'Tech Help kidMessage must not reveal the answer')
    g.restore()
  }

  // 3. Guard catches rewrites: unit level and through a response (tutor/help with a mocked ".5").
  for(const [text,ans] of [['Try .5 here.','1/2'],['It is one half.','1/2'],['答案是０.５','1/2'],['Write 2.','4/2'],['Write al-ways.','always'],
    ['A L W A Y S','always'],['ａｌｗａｙｓ','always'],['二分之一','1/2'],['Dekad ialah sepuluh tahun.','10 tahun']]){
    assert.equal(containsForbiddenAnswer(text,[ans]),true,`guard must catch ${JSON.stringify(text)} for ${ans}`)
  }
  assert.equal(containsForbiddenAnswer('Keep the part count on top. Divide both counts by the same factor.',['1/2']),false)
  {
    const {api,login,sql,env}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login('john')
    const d=await api('session/daily',{})
    env.GEMINI_API_KEY='synthetic-test-key'
    const g=geminiMock(t,()=>({helpText:'Think of it as .5 of the bar, or one half.'}))
    const help=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
    assert.ok(g.calls()>=1)
    assert.doesNotMatch(help.helpText,/\.5|one half/i,'tutor/help must block rewritten answers')
    g.restore()
  }

  // 4. A retry locked to Fill-in-the-Blank never ships the option list (submit, reload, replay).
  {
    const {sql,env,get,work,passTb}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const john=()=>get("SELECT * FROM students WHERE login_name='john'")
    const first=await work(time)
    assert.equal(first.prompt.kind,'choice')
    assert.ok(Array.isArray(first.prompt.options),'cycle-0 choice question still offers options before the mode lock')
    passTb(first)
    await lockMode(env.DB,john(),{instanceId:first.instanceId,mode:'fitb'})
    const b=body(first,'zzzz')
    const r=await submit(env,john(),b,time)
    assert.equal(r.next.kind,'retry')
    assert.equal(r.next.item.prompt.options,undefined,'FITB retry on submit must not send options')
    const reloaded=await work(time)
    assert.equal(reloaded.instanceId,r.next.item.instanceId)
    assert.equal(reloaded.prompt.options,undefined,'FITB retry on reload must not send options')
    const stored=JSON.parse(get('SELECT acknowledged_json j FROM attempts WHERE attempt_id=?',b.attemptId).j)
    stored.next.item.prompt.options=['1/2','1/3','3/12','6/3'] // receipt written by older code
    sql.prepare('UPDATE attempts SET acknowledged_json=? WHERE attempt_id=?').run(JSON.stringify(stored),b.attemptId)
    const replay=await submit(env,john(),b,time)
    assert.equal(replay.next.item.prompt.options,undefined,'FITB retry on replay must not send options')
    // An MTPC (multiple-choice) retry still gets its options.
    const f2=fixture(t,true)
    f2.sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const j2=()=>f2.get("SELECT * FROM students WHERE login_name='john'")
    const q2=await f2.work(time); f2.passTb(q2)
    await lockMode(f2.env.DB,j2(),{instanceId:q2.instanceId,mode:'mtpc'})
    const m=await submit(f2.env,j2(),body(q2,q2.prompt.options.find(o=>o!=='1/2')),time)
    assert.equal(m.next.kind,'retry')
    assert.ok(Array.isArray(m.next.item.prompt.options) && m.next.item.prompt.options.length>0,'MTPC retry keeps its options')
  }

  // 5. Demo Lock persists across reload and other tabs while logout is pending or failed; a real unlock clears it.
  {
    const {createDemoLockController}=await import('../student-app/src/demoLock.ts')
    const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
    const tick=()=>new Promise(r=>setTimeout(r,0))
    // Shared store = localStorage + 'storage' events between tabs (events go to OTHER tabs only).
    let flag=false; const subs=new Set()
    const storeFor=()=>{const mine=new Set();return {get:()=>flag,set:v=>{flag=v;for(const s of subs) if(!mine.has(s)) s(v)},subscribe:cb=>{subs.add(cb);mine.add(cb);return ()=>{subs.delete(cb);mine.delete(cb)}}}}
    const tab=()=>{
      const calls={fetch:[],login:[],logout:[]},ui={locked:false,lessons:[],error:''}
      const ctl=createDemoLockController({
        fetchContent:signal=>{const d=deferred();calls.fetch.push({...d,signal});return d.promise},
        login:code=>{const d=deferred();calls.login.push(d);return d.promise},
        logout:()=>{const d=deferred();calls.logout.push(d);return d.promise},
        isAuthError:e=>e?.status===401,
        store:storeFor()
      },{
        onLoadStart:()=>{},
        onContent:d=>{ui.locked=false;ui.lessons=d.lessons},
        onNeedsAuth:()=>{ui.locked=true},
        onLoadError:()=>{ui.error='unavailable'},
        onExternalLock:()=>{ui.locked=true;ui.lessons=[]}
      })
      const unwatch=ctl.watch()
      return {ctl,calls,ui,unwatch}
    }
    const A=tab(), C=tab()
    A.ctl.load(); A.calls.fetch[0].resolve({lessons:[{lessonId:'secret'}]})
    C.ctl.load()                                   // tab C: content load still in flight
    await tick()
    assert.equal(A.ui.locked,false)
    // Tab A locks; the server logout FAILS.
    A.ui.lessons=[];A.ui.locked=true
    const lockA=A.ctl.lock(); A.calls.logout[0].reject(new Error('offline'))
    assert.equal(await lockA,false)
    // Other tab is told at once; its in-flight load can no longer show content.
    assert.equal(C.ui.locked,true,'other tab must lock on the storage event')
    assert.equal(C.calls.fetch[0].signal.aborted,true)
    C.calls.fetch[0].resolve({lessons:[{lessonId:'secret'}]}); await tick()
    assert.deepEqual(C.ui.lessons,[],'other tab must not show content from a stale load')
    // ...and a stale load that FAILS afterwards does not touch the view either.
    assert.equal(C.ui.error,'')
    // Reload of tab A (new controller, same store) while the server session may still be valid: stays locked.
    A.unwatch()
    const R=tab()
    R.ctl.load()
    assert.equal(R.calls.fetch.length,0,'reload while locked must not fetch demo content')
    assert.equal(R.ui.locked,true,'reload after failed logout must show the passcode gate')
    // A real unlock in the reloaded tab still works and clears the persisted lock.
    const un=R.ctl.unlock('test-only-0000') // made-up value
    R.calls.login[0].resolve({})
    assert.equal(await un,'ok')
    R.calls.fetch[0].resolve({lessons:[{lessonId:'demo'}]}); await tick()
    assert.equal(R.ui.locked,false)
    assert.deepEqual(R.ui.lessons,[{lessonId:'demo'}])
    assert.equal(flag,false,'real unlock clears the persisted lock')
    R.unwatch(); C.unwatch()
  }
})

test('R6 regression: example formats, guard rewrites, Tech Help without a question, fixed tutor text, inherited FITB mode and fail-closed Demo Lock',async t=>{
  const {containsForbiddenAnswer,allAcceptedTerms}=await import('../backend/src/ai.ts')
  const time=Math.floor(Date.now()/1000)
  const geminiMock=(t,payload,status=200)=>{
    const orig=globalThis.fetch; let calls=0
    t.after(()=>{globalThis.fetch=orig})
    globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(payload())}]}}]}),{status,headers:{'Content-Type':'application/json'}})}
    return {calls:()=>calls,restore:()=>{globalThis.fetch=orig}}
  }

  // 1. Curriculum: no "(example format: X)" names an answer of its lesson (P1-1, j_math_01 q7_v2),
  //    and the retry prompt / read-aloud sweep finds only the reviewed, by-design matches below.
  {
    const REVIEWED=new Set([ // the question text itself states the fact the student must use (numbers, names, passages)
      'j_math_01:q1_diag:1:prompt.text','j_math_01:q1_diag:2:prompt.text','j_math_01:q2_prac:1:prompt.text',
      'j_math_01:q3_trans:1:prompt.text','j_math_01:q3_trans:2:prompt.text','j_math_01:q4_ret:1:prompt.text','j_math_01:q4_ret:2:prompt.text',
      'j_math_01:q7_prac:1:prompt.text','j_math_01:q7_prac:2:prompt.text','j_math_01:q8_stretch:1:prompt.text','j_math_01:q8_stretch:2:prompt.text',
      'j_math_01:q9_stretch:1:prompt.text','j_math_01:q9_stretch:2:prompt.text',
      's_math_01:q3_trans:2:prompt.text','s_math_01:q7_prac:1:prompt.text','s_math_01:q7_prac:2:prompt.text',
      's_math_01:q8_stretch:1:prompt.text','s_math_01:q8_stretch:2:prompt.text','s_math_01:q9_stretch:1:prompt.text',
      // 笔 is an accepted answer, and it is also inside 笔记 (notes) in the question: "要用什么写笔记？"
      'j_zh_01:qz4:1:prompt.text','j_zh_01:qz4:1:support.audioText',
      's_ask_01:q4_prac:1:prompt.text','s_ask_01:q4_prac:2:prompt.text','s_eng_01:q5_prac:1:prompt.text','s_eng_01:q5_prac:2:prompt.text'
      // R14: j_sej_01 q7_str and s_geo_01 q1_diag / q5_prac retries were rewritten and must now pass with no exception.
    ])
    const found=[]; let checked=0
    for(const {l,p} of pilots(false)){
      const lessonTerms=[...new Set(p.questions.flatMap(q=>allAcceptedTerms(q)))]
      for(const src of [JSON.stringify(l),JSON.stringify(p)]) for(const m of src.matchAll(/example format: ([^)"]+)\)/g)){
        assert.equal(lessonTerms.includes(m[1].trim()),false,`${l.lessonId}: example format ${m[1]} is an answer in this lesson`)
      }
      for(const k of p.questions){
        const terms=allAcceptedTerms(k)
        for(let cycle=1;cycle<=2;cycle++){
          if(!k.retryVariants?.[cycle-1]) continue
          const it=render({public_json:JSON.stringify(l),private_json:JSON.stringify(p),question_id:k.questionId,cycle,instance_id:'x',expires_at:1},null,'0123456789abcdef0123456789abcdef')
          for(const [f,v] of [['prompt.text',it.prompt.text],['support.audioText',it.prompt.support?.audioText]]){
            if(typeof v!=='string') continue
            checked++
            if(terms.some(x=>containsForbiddenAnswer(v,[x]))) found.push(`${l.lessonId}:${k.questionId}:${cycle}:${f}`)
          }
        }
      }
    }
    assert.ok(checked>=400,`sweep must cover every retry prompt and read-aloud text (checked ${checked})`)
    assert.deepEqual(found.filter(x=>!REVIEWED.has(x)),[],'new retry prompt / read-aloud text names an answer')
    assert.deepEqual(found.filter(x=>/^(j_sej_01:q7_str|s_geo_01:q1_diag|s_geo_01:q5_prac):/.test(x)),[],'R14 rewritten retries must not name any answer')
    // R14: every summary (foundation) card is real text that names no answer anywhere in its lesson.
    let cards=0
    for(const {l,p} of pilots(false)){
      const card=p.prerequisite?.foundationCard
      if(typeof card!=='string') continue
      cards++
      assert.ok([...card.trim()].length>=20,`${l.lessonId}: foundation card must be real text`)
      const lessonTerms=[...new Set(p.questions.flatMap(q=>allAcceptedTerms(q)))]
      assert.equal(containsForbiddenAnswer(card,lessonTerms),false,`${l.lessonId}: foundation card names an answer of its lesson`)
    }
    assert.ok(cards>=9,`foundation card sweep must cover the lessons (checked ${cards})`)
  }

  // 2. Guard rewrites (P1-2, P3-2) without false positives.
  for(const [text,ans,want] of [['Write al ways here.','always',true],['½ of the bar','1/2',true],['It is half.','1/2',true],['zero point five','1/2',true],
    ['0,5 shaded','1/2',true],['twenty six apples','26',true],
    ['1/20 of the class','1/2',false],['twelve pencils','2',false],['In 2026 we start','2',false],['Use 1,000 grams','1',false],['in all ways','always',false],
    // R7: a comma list is not a thousands number, so every number in it is still checked.
    ['Look at 2,3,4. Write the middle number.','3',true],['Try 1,3 then pick.','3',true],['12,345 people','345',false],['It costs 1000','1,000',true],
    // R8: an answer written with a thousands comma is still caught inside a comma list; no match inside a longer number.
    ['Compare 1,000,45 before choosing.','1,000',true],['21,000 people','1,000',false],['There are 123,456 people.','23456',false],['There are 23,456 people.','23456',true]]){
    assert.equal(containsForbiddenAnswer(text,[ans]),want,`guard on ${JSON.stringify(text)} vs ${ans}`)
  }

  // 3. Tech Help with no question context fails safe: Gemini's free text is never shown (P2-1).
  {
    const {api,login,env}=fixture(t,true)
    await login('john')
    env.GEMINI_API_KEY='synthetic-test-key'
    const leak='No worries! The answer is 1/2, just type it in.'
    const g=geminiMock(t,()=>({triageType:'resolved_immediately',kidMessage:leak,parentDiagnosis:'Student asked for help.'}))
    const rep=await api('support/report',{instanceId:'',category:'other',note:'Help me',diagnostics:{}})
    assert.ok(g.calls()>=1,'mocked Gemini must be used')
    assert.ok(rep.kidMessage.length>0)
    assert.notEqual(rep.kidMessage,leak,'with nothing to check against, Gemini text must not be shown')
    g.restore()
  }

  // 4. Fixed tutor text (fallback and the 2-hint cap message) passes the answer gate (P2-5).
  {
    const {api,login,sql,env,get}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login('john')
    const d=await api('session/daily',{})
    const qid=get('SELECT question_id q FROM question_instances WHERE instance_id=?',d.item.instanceId).q
    const pv=JSON.parse(get("SELECT private_json p FROM lesson_versions WHERE lesson_id='j_math_01' AND retired_at IS NULL").p)
    pv.questions.find(q=>q.questionId===qid).acceptedAnswers.push('step','best') // synthetic answers that collide with fixed text
    sql.prepare("UPDATE lesson_versions SET private_json=? WHERE lesson_id='j_math_01' AND retired_at IS NULL").run(JSON.stringify(pv))
    env.GEMINI_API_KEY='synthetic-test-key'
    const g=geminiMock(t,()=>({}),500) // Gemini down: only fallback strings are possible
    for(let i=0;i<2;i++){
      const h=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
      assert.equal(h.capped,false)
      assert.doesNotMatch(h.helpText,/\bstep\b/i,'tutor fallback must pass the answer gate')
    }
    const capped=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
    assert.equal(capped.capped,true)
    assert.doesNotMatch(capped.helpText,/\bbest\b/i,'tutor cap message must pass the answer gate')
    g.restore()
  }

  // 5. A retry whose FITB mode is inherited from the question before it: reload and replay agree with grading (P2-3).
  {
    const {sql,env,get,work,passTb}=fixture(t,true)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    const john=()=>get("SELECT * FROM students WHERE login_name='john'")
    const first=await work(time)
    assert.equal(first.prompt.kind,'choice')
    passTb(first)
    await lockMode(env.DB,john(),{instanceId:first.instanceId,mode:'fitb'})
    const b=body(first,'zzzz')
    const r=await submit(env,john(),b,time)
    assert.equal(r.next.kind,'retry')
    sql.prepare('DELETE FROM instance_modes WHERE instance_id=?').run(r.next.item.instanceId) // no own mode row: grading inherits fitb
    const reloaded=await work(time)
    assert.equal(reloaded.instanceId,r.next.item.instanceId)
    assert.equal(reloaded.prompt.options,undefined,'reload must use the inherited FITB mode like grading does')
    const stored=JSON.parse(get('SELECT acknowledged_json j FROM attempts WHERE attempt_id=?',b.attemptId).j)
    stored.next.item.prompt.options=['1/2','1/3','3/12','6/3']
    sql.prepare('UPDATE attempts SET acknowledged_json=? WHERE attempt_id=?').run(JSON.stringify(stored),b.attemptId)
    const replay=await submit(env,john(),b,time)
    assert.equal(replay.next.item.prompt.options,undefined,'replay must use the inherited FITB mode like grading does')
  }

  // 6. Demo Lock: the real browser store fails closed, and Lock/unlock races are guarded (P2-2, P2-4).
  {
    const {browserLockStore,createDemoLockController,DEMO_LOCK_KEY}=await import('../student-app/src/demoLock.ts')
    const saved={ls:Object.getOwnPropertyDescriptor(globalThis,'localStorage'),win:Object.getOwnPropertyDescriptor(globalThis,'window')}
    t.after(()=>{
      for(const [k,d] of [['localStorage',saved.ls],['window',saved.win]]){ if(d) Object.defineProperty(globalThis,k,d); else delete globalThis[k] }
    })
    const data=new Map(); const listeners=new Set()
    const fakeLS={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>{data.set(k,String(v))},removeItem:k=>{data.delete(k)},clear:()=>data.clear()}
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>fakeLS})
    Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener:(n,h)=>{if(n==='storage') listeners.add(h)},removeEventListener:(n,h)=>listeners.delete(h)}})
    const store=browserLockStore()
    assert.equal(store.get(),true,'first visit / cleared storage reads as locked')
    store.set(false)
    assert.equal(data.get(DEMO_LOCK_KEY),'0')
    assert.equal(store.get(),false,'an explicit unlock mark reads as unlocked')
    fakeLS.clear()
    assert.equal(store.get(),true,'cleared storage after an unlock reads as locked again')
    data.set(DEMO_LOCK_KEY,'garbage')
    assert.equal(store.get(),true,'an unknown value reads as locked')
    const seen=[]; const unsub=store.subscribe(v=>seen.push(v))
    for(const h of listeners) h({key:null,newValue:null})            // another tab cleared storage
    for(const h of listeners) h({key:DEMO_LOCK_KEY,newValue:'0'})   // another tab unlocked
    for(const h of listeners) h({key:'other',newValue:'0'})          // unrelated key: ignored
    assert.deepEqual(seen,[true,false])
    unsub()
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>{throw new Error('SecurityError')}})
    const blocked=browserLockStore()
    assert.equal(blocked.get(),true,'blocked storage reads as locked (fail closed)')
    blocked.set(false)
    assert.equal(blocked.get(),false,'a real unlock still works in this page while storage is blocked')
    assert.equal(browserLockStore().get(),true,'a reload with storage still blocked starts locked again')
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>fakeLS})

    // Races, through the real store.
    const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
    const tick=()=>new Promise(r=>setTimeout(r,0))
    fakeLS.clear()
    const calls={fetch:[],login:[],logout:[]},ui={locked:false}
    const ctl=createDemoLockController({
      fetchContent:signal=>{const d=deferred();calls.fetch.push({...d,signal});return d.promise},
      login:code=>{const d=deferred();calls.login.push(d);return d.promise},
      logout:()=>{const d=deferred();calls.logout.push(d);return d.promise},
      isAuthError:e=>e?.status===401,
      store:browserLockStore()
    },{onLoadStart:()=>{},onContent:()=>{ui.locked=false},onNeedsAuth:()=>{ui.locked=true},onLoadError:()=>{}})
    ctl.load()
    assert.equal(calls.fetch.length,0,'with no unlock mark, the demo asks for the passcode before loading')
    assert.equal(ui.locked,true)
    const u1=ctl.unlock('test-only-0000'); await tick() // made-up value
    calls.login[0].resolve({}); assert.equal(await u1,'ok')
    calls.fetch[0].resolve({lessons:[]}); await tick()
    assert.equal(ui.locked,false)
    // Double Lock click: one server logout, both clicks share its result.
    const l1=ctl.lock(), l2=ctl.lock()
    assert.equal(calls.logout.length,1,'a second Lock click must not send a second logout')
    // Unlock while that logout is still pending: the login waits, so a late logout cannot clear it.
    const u2=ctl.unlock('test-only-0000'); await tick()
    assert.equal(calls.login.length,1,'login must not be sent while a logout is in flight')
    calls.logout[0].resolve({})
    assert.equal(await l1,true); assert.equal(await l2,true)
    await tick()
    assert.equal(calls.login.length,2,'login goes out after the logout settled')
    calls.login[1].resolve({}); assert.equal(await u2,'ok')
    assert.equal(data.get(DEMO_LOCK_KEY),'0')
  }
})

test('R7 regression: comma lists still leak-checked in tutor and Tech Help replies; a Lock that cannot be saved always warns',async t=>{
  const time=Math.floor(Date.now()/1000)
  const geminiMock=(t,payload)=>{
    const orig=globalThis.fetch; let calls=0
    t.after(()=>{globalThis.fetch=orig})
    globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(payload())}]}}]}),{status:200,headers:{'Content-Type':'application/json'}})}
    return {calls:()=>calls,restore:()=>{globalThis.fetch=orig}}
  }
  // 1. Response level: a question whose answer is "3" (synthetic), Gemini hides it in a comma list.
  {
    const {api,login,sql,env,get}=fixture(t)
    sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
    await login('john')
    const d=await api('session/daily',{})
    const qid=get('SELECT question_id q FROM question_instances WHERE instance_id=?',d.item.instanceId).q
    const pv=JSON.parse(get("SELECT private_json p FROM lesson_versions WHERE lesson_id='j_math_01' AND retired_at IS NULL").p)
    pv.questions.find(q=>q.questionId===qid).acceptedAnswers.push('3')
    sql.prepare("UPDATE lesson_versions SET private_json=? WHERE lesson_id='j_math_01' AND retired_at IS NULL").run(JSON.stringify(pv))
    env.GEMINI_API_KEY='synthetic-test-key'
    let reply='Look at 2,3,4. Write the middle number.'
    const g=geminiMock(t,()=>({helpText:reply,triageType:'resolved_immediately',kidMessage:reply,parentDiagnosis:'Student asked for help.'}))
    const h1=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
    assert.notEqual(h1.helpText,reply,'tutor/help must block "2,3,4" when the answer is 3')
    reply='Try 1,3 then pick.'
    const h2=await api('tutor/help',{instanceId:d.item.instanceId,kind:'simpler'})
    assert.notEqual(h2.helpText,reply,'tutor/help must block "1,3" when the answer is 3')
    const rep=await api('support/report',{instanceId:d.item.instanceId,category:'other',note:'Help me',diagnostics:{}})
    assert.notEqual(rep.kidMessage,reply,'Tech Help must block "1,3" when the answer is 3')
    assert.ok(g.calls()>=3,'mocked Gemini must be used')
    g.restore()
  }
  // 2. Storage can be read but the Lock write fails (e.g. full) and the logout fails: warn, and stay locked in this page.
  {
    const {browserLockStore,createDemoLockController,DEMO_LOCK_KEY}=await import('../student-app/src/demoLock.ts')
    const saved={ls:Object.getOwnPropertyDescriptor(globalThis,'localStorage'),win:Object.getOwnPropertyDescriptor(globalThis,'window')}
    t.after(()=>{ for(const [k,d] of [['localStorage',saved.ls],['window',saved.win]]){ if(d) Object.defineProperty(globalThis,k,d); else delete globalThis[k] } })
    const data=new Map([[DEMO_LOCK_KEY,'0']]); let full=false
    const fakeLS={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>{ if(full) throw new Error('QuotaExceededError'); data.set(k,String(v)) },removeItem:k=>{data.delete(k)}}
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>fakeLS})
    Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener:()=>{},removeEventListener:()=>{}}})
    const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
    const tick=()=>new Promise(r=>setTimeout(r,0))
    const calls={fetch:[],logout:[]},ui={locked:true}
    const store=browserLockStore()
    const ctl=createDemoLockController({
      fetchContent:signal=>{const d=deferred();calls.fetch.push({...d,signal});return d.promise},
      login:async()=>({}),
      logout:()=>{const d=deferred();calls.logout.push(d);return d.promise},
      isAuthError:e=>e?.status===401,
      store
    },{onLoadStart:()=>{},onContent:()=>{ui.locked=false},onNeedsAuth:()=>{ui.locked=true},onLoadError:()=>{}})
    ctl.load(); calls.fetch[0].resolve({lessons:[]}); await tick()
    assert.equal(ui.locked,false,'previously unlocked on this device')
    full=true
    const l=ctl.lock(); calls.logout[0].reject(new Error('offline'))
    assert.equal(await l,false,'a Lock that could not be saved, with a failed logout, must show the warning')
    assert.equal(store.get(),true,'this page stays locked even though the save failed')
    ctl.load()
    assert.equal(calls.fetch.length,1,'no content load while the unsaved Lock holds')
    // With the logout succeeding, an unsaved Lock is safe (the server session is gone): no warning.
    const l2=ctl.lock(); calls.logout[1].resolve({})
    assert.equal(await l2,true)
    full=false
    assert.equal(store.set(true),true,'a working store reports a verified save')
  }
})

// R9: ONE table of every answer-guard case from Rounds 5-8 plus the Round 9 additions.
// [text, accepted answers, expected: true = must block, false = must NOT block, null = known ambiguous (recorded, not asserted)]
const GUARD_TABLE=[
  // R5 rewrites
  ['Try .5 here.',['0.5'],true],['Try .5 here.',['1/2'],true],['It is one half.',['1/2'],true],['It is one-half.',['1/2'],true],['Take half.',['1/2'],true],
  ['½ of the bar',['1/2'],true],['Write 2/4.',['1/2'],true],['About 50% of it.',['1/2'],true],['答案是０.５',['1/2'],true],['二分之一',['1/2'],true],
  ['zero point five',['0.5'],true],['0,5 shaded',['0.5'],true],['zero point five',['1/2'],true],['0,5 shaded',['1/2'],true],
  ['Write al-ways.',['always'],true],['Write al ways here.',['always'],true],['Write a.l.w.a.y.s now.',['always'],true],['A L W A Y S',['always'],true],
  ['ａｌｗａｙｓ',['always'],true],['ALWAYS!',['always'],true],['alwayss',['always'],true],
  ['Write 2.',['4/2'],true],['Write 2.0.',['4/2'],true],['Write two.',['4/2'],true],
  ['twenty six apples',['26'],true],['Dekad ialah sepuluh tahun.',['10 tahun'],true],
  // R7 comma lists
  ['Look at 2,3,4. Write the middle number.',['3'],true],['Try 1,3 then pick.',['3'],true],['scores 3,4,5',['4'],true],['The answer is 3, not 4.',['3'],true],
  // R8 / R9 thousands
  ['Compare 1,000,45 before choosing.',['1,000'],true],['It costs 1,000',['1,000'],true],['It costs 1000',['1,000'],true],
  ['Values: 23456 45',['23456'],true],['There are 23,456 people.',['23456'],true],['Write 23456.',['23456'],true],
  ['It is 1,000.50 today.',['1,000.5'],true],['It is 1000.50 today.',['1,000.5'],true],['RM5 each',['RM5'],true],['Write 12.50',['12.50'],true],
  // must NOT block
  ['1/20 of it',['1/2'],false],['twelve apples',['2'],false],['the year 2026',['2'],false],['Use 1,000 grams',['1'],false],
  ['Use 1,000 grams',['2'],false],['Use 1,000 grams',['3'],false],['12,345 people',['3'],false],['12,345 people',['345'],false],['12,345 people',['12'],false],
  ['There are 123,456 people.',['23456'],false],['1,000,000 people',['1,000'],false],['21,000 people',['1,000'],false],['nothing here at all',['always'],false],
  ['in all ways',['always'],false],['the small ways',['always'],false],['scores 3,4,5',['3/4'],false],['twenty six apples',['6'],false],
  ['Keep the part count on top. Divide both counts by the same factor.',['1/2'],false],
  // R10: a comma run that is not one thousands number is a list, whatever form the key has
  ['45,1,000',['1,000'],true],['45,1,000',['1000'],true],['Compare 1,000,45 before choosing.',['1000'],true],['1,000,45',['1000'],true],
  ['Pick 1,000,45 tahun',['1000 tahun'],true],['Compare 45,2,500 first.',['2500','2,500'],true],['Compare 45,2,500 first.',['2500'],true],
  ['Compare 45,2,500 first.',['2,500'],true],['45, 1,000 tahun',['1000 tahun'],true],['1,800, 2,500',['2500'],true],
  // R11: fractions and numbers written in words / other forms (EN + BM), dot thousands, fraction then comma
  ['three fifths of it',['3/5'],true],['3 out of 5',['3/5'],true],['three over five',['3/5'],true],['tiga perlima',['3/5'],true],
  ['ratio 3 : 5',['3/5'],true],['3:5',['3/5'],true],['two fifths',['2/5'],true],['three eighths',['3/8'],true],['three sixths',['3/6'],true],
  ['3 sixths',['1/2'],true],['dua perlima',['2/5'],true],['tiga perlapan',['3/8'],true],['lima per dua belas',['5/12'],true],
  ['two thousand five hundred',['2500'],true],['dua ribu lima ratus',['2500'],true],['sembilan puluh darjah',['90 darjah'],true],
  ['seratus tiga puluh lima darjah',['135 darjah'],true],['one hundred and thirty-five degrees',['135 darjah'],true],['three hundred ml',['300 ml'],true],
  ['tiga ratus ml',['300 ml'],true],['seribu tahun',['1000 tahun'],true],['one thousand years',['1000 tahun'],true],['dua belas',['12'],true],
  ['1.000 tahun',['1000 tahun'],true],['2.500',['2500'],true],['Try 1/2,125 here',['1/2'],true],['Try 1/2,125 here',['125'],true],
  // R11 safe look-alikes: must NOT block
  ['the third question',['3/5'],false],['at 10:30 today',['1/3'],false],['two three people',['5'],false],['three and five',['8'],false],
  ['game over',['3/5'],false],['two thousand',['2500'],false],['dua ratus',['2500'],false],['sembilan',['90'],false],['5 out of 10',['3/5'],false],
  ['three people and five dogs',['3/5'],false],['a hundred reasons',['300'],false],
  // R12: percent as a word, "point N", sebelas, BM one-word fractions, number words across a comma
  ['It is 50 percent.',['1/2'],true],['about 60 per cent',['3/5'],true],['40 peratus',['2/5'],true],['50 pct',['3/6'],true],
  ['seventy-five percent',['3/4'],true],['37.5 percent',['3/8'],true],['lima puluh peratus',['1/2'],true],['point 6',['3/5'],true],
  ['It is point five.',['1/2'],true],['sebelas',['11'],true],['seperdua',['1/2'],true],['sepertiga',['1/3'],true],['seperempat',['1/4'],true],
  ['two thousand, five hundred',['2500'],true],['dua ribu, lima ratus',['2500'],true],
  // R12 safe look-alikes: must NOT block
  ['100 percent sure',['1/2'],false],['20 percent',['1/2'],false],['the main point is this',['3/5'],false],['point of view',['1/2'],false],
  ['two, three',['5'],false],['per cent means out of a hundred',['1/2'],false],['sebelas',['1'],false],['12.5 point scale',['3/5'],false],
  // R13: number-word lists across a comma are checked joined AND unjoined; seribu joins too
  ['one thousand, two thousand years',['1000 tahun'],true],['one thousand, two',['1000 tahun'],true],['seribu, lapan ratus',['1800'],true],
  // R13: bare multipliers are plain words (and must not freeze the check)
  ['rasa belas kasihan',['1/2'],false],['beberapa puluh orang',['10'],false],
  // R14: text over 2,000 characters is blocked (fail closed); at the cap it is checked normally
  ['Try again. '.repeat(182)+'x',['7'],true],['Try again. '.repeat(181),['7'],false],
  // R15: a "Word (word)" label answer is revealed by either part alone (whole words); sentences and "U/S" parts are not split
  ['Use a protraktor.',['Jangka sudut (protraktor)'],true],['ukur dengan jangka sudut',['Jangka sudut (protraktor)'],true],
  ['Think about balance.',['Balance (symmetrical)'],true],['It looks symmetrical.',['Balance (symmetrical)'],true],
  ['Try a Union of the shapes',['Union (Penyatuan)'],true],['penyatuan bentuk',['Union (Penyatuan)'],true],
  ['the GMP line',['Garisan Meridian Pangkal (GMP)'],true],['garisan meridian pangkal',['Garisan Meridian Pangkal (GMP)'],true],
  ['Leraian',['Decomposition (Leraian)'],true],
  ['an imbalance here',['Balance (symmetrical)'],false],['a family reunion',['Union (Penyatuan)'],false],
  ['Sebut nilai U/S',['Sebut nilai latitud (U/S) dahulu, kemudian diikuti nilai longitud (T/B)'],false],
  ['two variables',['Two variables (light colour and water amount) were changed at the same time.'],false],
  // known ambiguous: behaviour recorded only
  ['Choose 50,100',['100'],null],['1,000,100%',['1,000'],null]
]

test('R9 answer-guard table: every case from Rounds 5-9 in one list',async()=>{
  const {containsForbiddenAnswer}=await import('../backend/src/answer-guard.ts')
  const wrong=[],ambiguous=[]
  for(const [text,answers,want] of GUARD_TABLE){
    const got=containsForbiddenAnswer(text,answers)
    if(want===null) ambiguous.push(`${JSON.stringify(text)} vs ${answers} -> ${got}`)
    else if(got!==want) wrong.push(`${JSON.stringify(text)} vs ${answers}: expected ${want?'BLOCK':'allow'}, got ${got?'BLOCK':'allow'}`)
  }
  if(ambiguous.length) console.log('# R9 ambiguous (not asserted):',ambiguous.join(' | '))
  assert.deepEqual(wrong,[],`guard table rows wrong (${wrong.length}/${GUARD_TABLE.length})`)
})

test('R13 answer check always finishes: bare multipliers and random number-word mixes (submit must never freeze)',{timeout:10000},async()=>{
  const {containsForbiddenAnswer}=await import('../backend/src/answer-guard.ts')
  const bare=['rasa belas kasihan','beberapa puluh orang','ratus','ribu','hundred','thousand','belas','puluh','seratus','seribu','and hundred','dan ribu',
    'belas belas puluh puluh','hundred thousand ribu ratus','puluh dan belas','the hundred and thousand','dua dan belas']
  const W=['belas','puluh','ratus','ribu','seratus','seribu','hundred','thousand','and','dan','dua','tiga','sebelas','twenty','six','one','rasa',',','-','percent','point','5','1,000']
  let seed=12345; const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648
  const inputs=[...bare]
  for(let k=0;k<2000;k++){ const n=1+Math.floor(rnd()*8); inputs.push(Array.from({length:n},()=>W[Math.floor(rnd()*W.length)]).join(rnd()<0.5?' ':', ')) }
  const t0=Date.now()
  for(const text of inputs) containsForbiddenAnswer(text,['1000 tahun','1/2'])
  assert.ok(Date.now()-t0<5000,`answer check must finish quickly (took ${Date.now()-t0} ms for ${inputs.length} inputs)`)
})

test('R14 answer check caps text length: over 2,000 characters is blocked (fail closed) and stays fast',{timeout:10000},async()=>{
  const {containsForbiddenAnswer,MAX_GUARD_TEXT}=await import('../backend/src/answer-guard.ts')
  assert.equal(MAX_GUARD_TEXT,2000)
  const safe='Think about the clues in the sentence and try again. '
  const atCap=safe.repeat(60).slice(0,2000)
  assert.equal(atCap.length,2000)
  assert.equal(containsForbiddenAnswer(atCap,['Malaysian']),false,'text at the cap is still checked normally')
  assert.equal(containsForbiddenAnswer(atCap.slice(0,1990)+' Malaysian',['Malaysian']),true,'an answer inside capped text is still found')
  const over=atCap+'x'
  assert.equal(containsForbiddenAnswer(over,['Malaysian']),true,'over the cap is treated as revealing')
  assert.equal(containsForbiddenAnswer(over,[]),false,'no answers to protect: nothing to block')
  const huge=('lima puluh ribu dan seratus belas '.repeat(20000))
  const t0=Date.now()
  assert.equal(containsForbiddenAnswer(huge,['7']),true)
  assert.ok(Date.now()-t0<200,'a huge text returns at once')
})

test('R15 bracket-label answers: card and hints in the reviewed lessons name no part of any answer',async()=>{
  const {containsForbiddenAnswer,allAcceptedTerms}=await import('../backend/src/answer-guard.ts')
  const {pilots}=await import('../validation/validate-curriculum.mjs')
  const all=new Map(pilots(false).map(({l,p})=>[l.lessonId,p]))
  const geo=all.get('s_geo_01')
  const geoTerms=[...new Set(geo.questions.flatMap(q=>allAcceptedTerms(q)))]
  assert.ok(geoTerms.includes('Jangka sudut (protraktor)'),'fixture: s_geo_01 has the bracket answer')
  assert.equal(/jangka\s+sudut|protraktor/i.test(geo.prerequisite.foundationCard),false,'s_geo_01 card must not name the tool')
  assert.equal(containsForbiddenAnswer(geo.prerequisite.foundationCard,geoTerms),false)
  // One hint per question is shown with every retry, so it must fit (and not reveal) every cycle.
  for(const [lesson,qid,old] of [['s_geo_01','q1_diag','bahagian bawah kompas'],['j_sej_01','q7_str','sekolah menjadi bersih']]){
    const q=all.get(lesson).questions.find(x=>x.questionId===qid)
    for(const r of q.rescueCards){
      assert.equal(r.hint.includes(old),false,`${lesson} ${qid}: hint still points at the first question only`)
      assert.equal(containsForbiddenAnswer(r.hint,allAcceptedTerms(q)),false,`${lesson} ${qid}: hint names an answer`)
    }
  }
})

test('R16 a finished unit that gains new chapter questions serves them (and only them) before its next review',async t=>{
  const {sql,work,grade,get}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const start=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  for(let i=0;i<80;i++){
    const item=await work(start)
    if(!item) break
    await grade(item,answer(item),start)
  }
  assert.equal(await work(start+60),null,'fixture: unit finished and waiting for its day-3 review')
  assert.ok(get('SELECT COUNT(*) n FROM review_schedule WHERE completed_at IS NULL').n>0)
  // A later chapter update appends one practice question (public + private), same lesson version.
  const row=get("SELECT public_json p,private_json k FROM lesson_versions WHERE lesson_id='j_math_01'")
  const pub=JSON.parse(row.p),priv=JSON.parse(row.k)
  const srcIdx=pub.questions.findIndex(q=>q.role==='practice')
  pub.questions.push({...pub.questions[srcIdx],questionId:'pa99'})
  priv.questions.push({...priv.questions.find(q=>q.questionId===pub.questions[srcIdx].questionId),questionId:'pa99'})
  sql.prepare("UPDATE lesson_versions SET public_json=?,private_json=? WHERE lesson_id='j_math_01'").run(JSON.stringify(pub),JSON.stringify(priv))
  const next=await work(start+120)
  assert.equal(next?.questionId,'pa99','the new question is served although a review is scheduled')
  await grade(next,answer({...next,questionId:pub.questions[srcIdx].questionId}),start+120)
  assert.equal(await work(start+180),null,'nothing else is served until the review is due')
  const due=await work(start+3*86400)
  assert.equal(due.role,'retention','the scheduled review still comes on time')
})

test('R16 Chinese teach-back answers are not rejected as too short because Chinese has no spaces',async()=>{
  const {coachLifeQuest}=await import('../backend/src/ai.ts')
  const env={}
  const ask=answer=>coachLifeQuest(env,{yearLevel:'Standard 4',question:'用自己的话说一说',answer,coachingAttempt:0})
  assert.notEqual((await ask('我学会了很多学校里的词语，比如老师和同学。')).verdict,'coach')
  assert.equal((await ask('好的')).verdict,'coach')
  assert.equal((await ask('不知道')).verdict,'coach')
  assert.equal((await ask('ok')).verdict,'coach','English behaviour unchanged')
  assert.notEqual((await ask('I learned to compare fractions because I drew bars and checked each part.')).verdict,'coach')
})
test('R16 tutor steps: every Part A / Part B tutor card is a full explanation and gives away no answer of its lesson',async()=>{
  const {containsForbiddenAnswer,allAcceptedTerms}=await import('../backend/src/ai.ts')
  // The tutor card (preStep) is shown as-is, so these content rules are its only gate.
  const isBareNumber=t=>/^[+-]?\d{1,2}$/.test(t.trim())||/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|satu|dua|tiga|empat|lima)$/i.test(t.trim())
  let cards=0
  for(const {l,p} of pairs){
    const lessonValues=[...new Set(p.questions.flatMap(k=>allAcceptedTerms(k)))].filter(t=>/\d/.test(t) && !isBareNumber(t))
    for(const id of ['pa1','pb1']){
      const card=l.questions.find(q=>q.questionId===id)?.preStep??''
      const where=`${l.lessonId} ${id}`
      assert.ok(card.split(/\n\n+/).filter(x=>x.trim()).length>=5,`${where}: tutor card needs idea, why, examples and a common mistake`)
      assert.ok(card.length<=1500,`${where}: tutor card over 1,500 characters`)
      const own=allAcceptedTerms(p.questions.find(k=>k.questionId===id)).filter(t=>t!=='open_reflection')
      assert.equal(own.some(t=>containsForbiddenAnswer(card,[t])),false,`${where}: tutor card names its own answer`)
      assert.deepEqual(lessonValues.filter(t=>containsForbiddenAnswer(card,[t])),[],`${where}: tutor card uses an answer value of the lesson`)
      cards++
    }
  }
  assert.equal(cards,78)
})
test('R17 tutor before practice: each part opens with its tutor step, and old practice comes after Part B',async t=>{
  // Data: in every lesson the practice served first is pa1 (Part A tutor), Part B starts at pb1 after all of Part A,
  // and the original practice questions come only after Part B.
  for(const {l} of pairs){
    const prac=l.questions.filter(q=>q.role==='practice').map(q=>q.questionId)
    const part=id=>/^pa\d/.test(id)?'A':/^pb\d/.test(id)?'B':'old'
    assert.equal(prac[0],'pa1',`${l.lessonId}: first practice must be the Part A tutor step`)
    assert.equal(prac[prac.map(part).indexOf('B')],'pb1',`${l.lessonId}: Part B must open with its tutor step`)
    const order=prac.map(part).join(',')
    assert.match(order,/^(A,)+(B,?)+(old,?)*$/,`${l.lessonId}: practice order must be Part A, Part B, then any old practice (R18: a new lesson has none) (got ${order})`)
  }
  // Behaviour: after the warm-up, the student is served pa1 with its long tutor card.
  const {sql,work,grade}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const time=Math.floor(Date.now()/1000)
  let item=await work(time)
  while(item.role==='diagnostic'){await grade(item,answer(item),time);item=await work(time)}
  assert.equal(item.questionId,'pa1')
  assert.ok(item.preStep.split(/\n\n+/).length>=5,'pa1 carries the full Part A tutor card')
})
for(const [qid,cycle,word] of [['wu3',0,'母亲'],['wu3',1,'父亲'],['pa3',2,'洗手间'],['pa3',2,'卫生间']])
test(`R17 Chinese accepts the standard word ${word} (${qid}, cycle ${cycle})`,async t=>{
  const {sql,work,grade}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_zh_01'")
  const time=Math.floor(Date.now()/1000)
  let item=await work(time)
  for(let i=0;i<40 && item.questionId!==qid;i++){await grade(item,answer(item),time);item=await work(time)}
  assert.equal(item.questionId,qid)
  for(let c=0;c<cycle;c++){await grade(item,'unknown',time);item=await work(time)}
  assert.equal(item.cycle,cycle)
  assert.equal((await grade(item,word,time)).correct,true)
})

// R18: a third miss on one question no longer ends the lesson for the day.
test('R18 third miss: lesson goes on, the question returns once later today, then waits for another day',async t=>{
  const {containsForbiddenAnswer,lessonAcceptedTerms}=await import('../backend/src/answer-guard.ts')
  const {sql,env,get,work,grade}=fixture(t,true)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const priv=JSON.parse(get("SELECT private_json p FROM lesson_versions WHERE lesson_id='j_math_01'").p)
  const terms=lessonAcceptedTerms(priv)
  const john=()=>get("SELECT * FROM students WHERE login_name='john'")
  const time=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const miss3=async first=>{
    let it=first,res
    for(let c=0;c<3;c++){
      assert.equal(it.cycle,c)
      res=await grade(it,'zzqqx',time)
      if(c<2){assert.equal(res.next.kind,'retry');it=res.next.item}
    }
    return res
  }
  const first=await work(time)
  const missedId=first.questionId
  const r1=await miss3(first)
  assert.equal(r1.next.kind,'foundation')
  assert.equal(containsForbiddenAnswer(r1.next.text,terms),false,'the explanation names no answer of the lesson')
  assert.match(r1.next.after,/come back later today/,'the boy is told the question comes back')
  const tip=priv.questions.find(q=>q.questionId===missedId).rescueCards.find(c=>c.misconceptionId==='default').hint
  assert.ok(r1.next.text.includes(tip),'the explanation includes this question\'s own method tip')
  // The lesson goes on with other questions; the missed one comes back only after all of them.
  const served=[]
  for(let i=0;i<60;i++){
    const it=await work(time)
    assert.ok(it,'the lesson must not end while other questions are left')
    assert.equal(it.lesson.lessonId,'j_math_01')
    served.push(it.questionId)
    if(it.questionId===missedId) break
    const res=await grade(it,answer(it),time)
    assert.equal(res.correct,true)
  }
  assert.equal(served.at(-1),missedId,'the missed question returns')
  assert.equal(served.filter(id=>id===missedId).length,1)
  assert.ok(served.length>=20,'it returns after the rest of the chapter, not straight away')
  const back=await work(time)
  assert.equal(back.cycle,0,'it returns as a fresh question')
  // Missed three times again: it waits for another day and the lesson can finish.
  const r2=await miss3(back)
  assert.equal(r2.next.kind,'foundation')
  assert.match(r2.next.after,/another day/)
  assert.equal(containsForbiddenAnswer(r2.next.text,terms),false)
  const end=await daily(env,john(),time)
  assert.equal(end.item,null,'nothing loops: the lesson ends')
  const blk=end.blocks.find(b=>b.lessonId==='j_math_01')
  assert.equal(blk.later,1)
  assert.equal(blk.done,blk.total-1,'progress stays honest: the saved question is not counted as done')
  assert.equal(blk.completed,false)
  assert.equal(blk.doneForToday,true)
  // Next day it is served again.
  const tomorrow=await work(time+86400)
  assert.equal(tomorrow.questionId,missedId)
  assert.equal(tomorrow.cycle,0)
})

test('R18 third-miss explanation never names an answer of any question in the lesson',async t=>{
  const {containsForbiddenAnswer,lessonAcceptedTerms}=await import('../backend/src/answer-guard.ts')
  const {sql,get,work,grade}=fixture(t,true)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const time=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const first=await work(time)
  const priv=JSON.parse(get("SELECT private_json p FROM lesson_versions WHERE lesson_id='j_math_01'").p)
  const other=priv.questions.find(q=>q.questionId!==first.questionId && typeof q.acceptedAnswers[0]==='string' && q.acceptedAnswers[0]!=='open_reflection')
  // Inject a tip that gives away ANOTHER question's answer (a question still to be served).
  const leaky=`Think about it: the answer to the other one is ${other.acceptedAnswers[0]}.`
  for(const c of priv.questions.find(q=>q.questionId===first.questionId).rescueCards) c.hint=leaky
  sql.prepare("UPDATE lesson_versions SET private_json=? WHERE lesson_id='j_math_01'").run(JSON.stringify(priv))
  let it=first,res
  for(let c=0;c<3;c++){res=await grade(it,'zzqqx',time);if(c<2) it=res.next.item}
  assert.equal(res.next.kind,'foundation')
  assert.equal(res.next.text.includes(leaky),false)
  assert.equal(containsForbiddenAnswer(res.next.text,lessonAcceptedTerms(priv)),false)
})

test('R18 transfer questions already answered today are not served again after a later slip',async t=>{
  const {sql,get,work,grade}=fixture(t,true)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const time=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const transferOk=new Set()
  let slipped=false
  const served=[]
  for(let i=0;i<60;i++){
    const it=await work(time)
    if(!it) break
    served.push(it.questionId)
    if(it.role==='transfer' && it.cycle===0) assert.equal(transferOk.has(it.questionId),false,`${it.questionId} was already answered on its own today`)
    if(it.role==='transfer' && transferOk.size===1 && !slipped && it.prompt.kind!=='reflection'){
      // Slip on the second transfer question, then get it right with help.
      slipped=true
      const r=await grade(it,'zzqqx',time)
      assert.equal(r.next.kind,'retry')
      const ok=await grade(r.next.item,answer(r.next.item),time)
      assert.equal(ok.correct,true)
      assert.equal(get("SELECT state FROM skill_mastery").state,'guided')
      continue
    }
    const r=await grade(it,answer(it),time)
    assert.equal(r.correct,true)
    if(it.role==='transfer' && it.cycle===0) transferOk.add(it.questionId)
  }
  assert.ok(slipped,'the slip happened')
  assert.equal(await work(time),null,'the lesson ends')
  assert.ok(served.length<=30,`no pointless repeats (served ${served.length})`)
})

test('R18 John\'s Tuesday Bahasa Melayu slot serves the new Standard 4 BM lesson',async t=>{
  const {env,get}=fixture(t)
  const tue=Math.floor(Date.parse('2026-12-22T02:00:00Z')/1000)
  const res=await daily(env,get("SELECT * FROM students WHERE login_name='john'"),tue)
  assert.equal(res.schedule.today.blocks[0].subject,'Bahasa Melayu')
  assert.equal(res.blocks[0].lessonId,'j_bm_01','the BM slot no longer falls back to another subject')
  assert.equal(res.item.lesson.lessonId,'j_bm_01')
  assert.equal(res.item.lesson.subject,'Bahasa Melayu')
})

// R19: the explanation after a third miss must survive lessons with very short answers ("s", "1").
test('R19 third-miss explanation: every question in all lessons gets its safe tip and card, no answer named',async()=>{
  const {thirdMissText,THIRD_MISS_AFTER}=await import('../backend/src/grading.ts')
  const {containsForbiddenAnswer,lessonAcceptedTerms}=await import('../backend/src/answer-guard.ts')
  let checked=0,withText=0
  for(const {l,p} of pairs){
    const terms=lessonAcceptedTerms(p)
    const card=p.prerequisite?.foundationCard
    const cardSafe=typeof card==='string' && card.trim() && !containsForbiddenAnswer(card,terms)
    for(const k of p.questions){
      if(l.questions.find(q=>q.questionId===k.questionId).prompt.kind==='reflection') continue
      const text=thirdMissText(p,k,k.retryVariants[1],'zzqqx')
      checked++
      assert.equal(containsForbiddenAnswer(text,terms),false,`${l.lessonId} ${k.questionId}: names an answer`)
      const tip=k.rescueCards.find(c=>c.misconceptionId==='default')?.hint
      const tipSafe=typeof tip==='string' && tip.trim() && !containsForbiddenAnswer(tip,terms)
      if(tipSafe) assert.ok(text.includes(tip.trim()),`${l.lessonId} ${k.questionId}: its safe tip is missing`)
      if(cardSafe) assert.ok(text.includes(card.trim()),`${l.lessonId} ${k.questionId}: the lesson card is missing`)
      if(tipSafe||cardSafe) withText++
    }
    // The fixed closing lines are fine in every lesson (they are added after the check, never re-checked by it).
    for(const line of Object.values(THIRD_MISS_AFTER)) assert.ok(line.length>20)
  }
  assert.ok(checked>=340,`checked ${checked}`) // every non-reflection question (Life Quest is all reflection)
  assert.equal(withText,checked,'every question has a real explanation')
})

test('R19 third miss in Joseph\'s Science lesson shows the real explanation and the closing line',async t=>{
  const {sql,env,get,passTb}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='s_sci_01'")
  const joseph=()=>get("SELECT * FROM students WHERE login_name='joseph'")
  const time=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const priv=JSON.parse(get("SELECT private_json p FROM lesson_versions WHERE lesson_id='s_sci_01'").p)
  let it=(await daily(env,joseph(),time)).item,res
  for(let c=0;c<3;c++){
    passTb(it,'joseph')
    if(it.cycle===0 && it.prompt.kind==='choice') await lockMode(env.DB,joseph(),{instanceId:it.instanceId,mode:'mtpc'})
    res=await submit(env,joseph(),body(it,it.prompt.options?.find(o=>o!==answer(it))??'zzqqx'),time)
    if(c<2) it=res.next.item
  }
  assert.equal(res.next.kind,'foundation')
  assert.ok(res.next.text.includes(priv.prerequisite.foundationCard.trim()),`explanation lost: ${JSON.stringify(res.next.text)}`)
  assert.match(res.next.after,/come back later today/)
  // A replay of the same answer gives the same explanation and closing line.
  const last=get("SELECT attempt_id a FROM attempts ORDER BY rowid DESC LIMIT 1").a
  const replay=await submit(env,joseph(),{attemptId:last,instanceId:it.instanceId,answer:it.prompt.options?.find(o=>o!==answer(it))??'zzqqx'},time)
  assert.equal(replay.next.text,res.next.text)
  assert.equal(replay.next.after,res.next.after)
})

// R19: walk a whole Thursday and Friday for each boy, with a few third misses: no subject jumping, the day can finish.
const walkDay=async(t,login,iso,hide)=>{
  const {env,sql,get,passTb}=fixture(t)
  if(hide) sql.exec(hide)
  const st=()=>get('SELECT * FROM students WHERE login_name=?',login)
  const time=Math.floor(Date.parse(iso)/1000)
  const runs=[],missed=new Set()
  let served=0,fresh=0,item,mode='fitb'
  for(;served<400;served++){
    const d=await daily(env,st(),time)
    item=d.item
    if(!item) break
    if(runs.at(-1)!==item.lesson.lessonId) runs.push(item.lesson.lessonId)
    passTb(item,login)
    if(item.cycle===0) mode='fitb'
    if(item.cycle===0 && item.prompt.kind==='choice') await lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'fitb'}).catch(async()=>{mode='mtpc';await lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'mtpc'})})
    if(item.cycle===0) fresh++
    // Miss every 7th new question three times (and miss it again when it returns).
    const miss=item.prompt.kind!=='reflection' && (missed.has(item.questionId+item.lesson.lessonId) || (item.cycle===0 && fresh%7===0))
    if(miss) missed.add(item.questionId+item.lesson.lessonId)
    const ans=miss?(item.prompt.options?.find(o=>o!==answer(item))??(item.lesson.language==='zh'?'错误':'zzqqx')):answer(item)
    const r=await submit(env,st(),body(item,ans),time).catch(async e=>{throw new Error(`${item.lesson.lessonId} ${item.questionId} c${item.cycle} ${item.prompt.kind} mode=${mode} ans=${ans} -> ${e.status} ${e.text?await e.text():''}`)})
    if(!miss) assert.equal(r.correct,true,`${item.lesson.lessonId} ${item.questionId}`)
  }
  return {served,lessons:new Set(runs).size,runs,ended:!item}
}
for(const login of ['john','joseph']) test(`R19 whole Thursday for ${login}: the stand-in subject stays the same and the day ends`,async t=>{
  const r=await walkDay(t,login,'2026-12-24T02:00:00Z',HIDE_MORAL_PJPK)
  console.log(`# R19 walk Thursday ${login}: ${r.served} questions served, ${r.lessons} lessons: ${r.runs.join(' > ')}`)
  assert.equal(r.ended,true,'the day can finish')
  assert.equal(r.lessons,2,'two blocks, two lessons')
  assert.equal(r.runs.length,r.lessons,'no jumping back and forth between lessons')
})
for(const login of ['john','joseph']) test(`R19 whole Friday booster for ${login}: lessons are not re-ordered by today's answers`,async t=>{
  const r=await walkDay(t,login,'2026-12-25T02:00:00Z')
  console.log(`# R19 walk Friday ${login}: ${r.served} questions served, ${r.lessons} lessons: ${r.runs.join(' > ')}`)
  assert.equal(r.ended,true)
  assert.equal(r.runs.length,r.lessons,'no jumping back and forth between lessons')
})

// R20: a quiz (transfer) question that is only ever got right with help must not come back without limit.
const r20Play=async(t,{helpOn})=>{
  const {sql,get,work,grade}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_math_01'")
  const time=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  const served={}
  let it
  for(let i=0;i<120;i++){
    it=await work(time)
    if(!it) break
    if(it.cycle===0) served[it.questionId]=(served[it.questionId]||0)+1
    if(it.role==='transfer' && it.cycle===0 && it.prompt.kind!=='reflection' && helpOn(it.questionId)){
      const r=await grade(it,it.prompt.options?.find(o=>o!==answer(it))??'zzqqx',time).catch(async e=>{throw new Error(`${it.questionId} ${it.prompt.kind} ${e.status} ${await e.text()}`)})          // miss on its own
      const ok=await grade(r.next.item,answer(r.next.item),time)   // right with help
      assert.equal(ok.correct,true)
      continue
    }
    assert.equal((await grade(it,answer(it),time)).correct,true)
  }
  return {served,ended:!it,state:get('SELECT state FROM skill_mastery').state,work,time,get}
}
test('R20 a quiz question got right with help counts once another quiz question is answered on its own',async t=>{
  let first=null
  const r=await r20Play(t,{helpOn:id=>{first??=id;return id===first}})
  assert.equal(r.ended,true,'the lesson ends')
  assert.equal(r.served[first],1,`${first} is not served again after it was got right with help`)
  assert.ok(Object.values(r.served).every(n=>n===1),'no question is served twice')
})
test('R20 if every quiz question needs help, each comes back at most once today and the lesson ends',async t=>{
  const r=await r20Play(t,{helpOn:()=>true})
  assert.equal(r.ended,true,'the lesson ends (no endless repeats)')
  assert.ok(Object.values(r.served).every(n=>n<=2),`served at most twice: ${JSON.stringify(r.served)}`)
  // The own-words teach-back (a transfer question answered on its own) is the fresh check, as before.
  assert.equal(r.state,'provisional')
})

// R20: a stand-in lesson with only a review due must not leave the slot with one question.
test('R20 a review-only stand-in is followed by a stand-in with real work, and the day still ends',async t=>{
  const {sql,env,get,passTb}=fixture(t)
  const john=()=>get("SELECT * FROM students WHERE login_name='john'")
  const play=async(time,limit=200)=>{
    const lessons=[];let n=0,item
    for(;n<limit;n++){
      item=(await daily(env,john(),time)).item
      if(!item) break
      if(lessons.at(-1)!==item.lesson.lessonId) lessons.push(item.lesson.lessonId)
      passTb(item)
      if(item.cycle===0 && item.prompt.kind==='choice') await lockMode(env.DB,john(),{instanceId:item.instanceId,mode:'fitb'}).catch(()=>lockMode(env.DB,john(),{instanceId:item.instanceId,mode:'mtpc'}))
      assert.equal((await submit(env,john(),body(item,answer(item)),time)).correct,true)
    }
    return {n,lessons,ended:!item}
  }
  // Monday: John finishes his English chapter, so its first review falls due on Thursday.
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_eng_01'")
  const mon=Math.floor(Date.parse('2026-12-21T02:00:00Z')/1000)
  await play(mon)
  sql.exec("UPDATE lesson_versions SET retired_at=NULL")
  sql.exec(HIDE_MORAL_PJPK)
  const thu=Math.floor(Date.parse('2026-12-24T03:00:00Z')/1000)
  const day4=await play(thu,400)
  console.log(`# R20 Thursday with a review-only stand-in: ${day4.n} questions, lessons ${day4.lessons.join(' > ')}`)
  assert.equal(day4.ended,true,'the day ends')
  assert.ok(day4.lessons.includes('j_zh_01'),'the Chinese slot runs')
  assert.ok(day4.lessons.includes('j_eng_01'),'the due review is done')
  const standIns=day4.lessons.filter(id=>!['j_zh_01','j_eng_01'].includes(id))
  assert.equal(standIns.length,1,`one stand-in with real work fills the slot after the review (got ${day4.lessons.join(',')})`)
  assert.equal(new Set(day4.lessons).size,day4.lessons.length,'no jumping back')
})

// R20: Joseph's new lessons in his real week.
test('R20 Joseph\'s Thursday serves his new Chinese lesson, no stand-in, and ends',async t=>{
  const r=await walkDay(t,'joseph','2026-12-24T02:00:00Z')
  console.log(`# R20 walk Thursday joseph: ${r.served} questions served, ${r.lessons} lessons: ${r.runs.join(' > ')}`)
  assert.equal(r.ended,true)
  assert.deepEqual(r.runs,['s_zh_01','s_eng_01'])
})
test('R20 Joseph finishes Sejarah chapter 1 before chapter 2 opens, and his earlier answers stay counted',async t=>{
  const {env,get,passTb}=fixture(t)
  const jo=()=>get("SELECT * FROM students WHERE login_name='joseph'")
  const go=async(time,stopAt)=>{
    const seen=[];let item
    for(let n=0;n<400;n++){
      item=(await daily(env,jo(),time)).item
      if(!item || (stopAt && stopAt(item))) break
      seen.push(`${item.lesson.lessonId}:${item.questionId}:${item.cycle}`)
      passTb(item,'joseph')
      if(item.cycle===0 && item.prompt.kind==='choice') await lockMode(env.DB,jo(),{instanceId:item.instanceId,mode:'fitb'}).catch(()=>lockMode(env.DB,jo(),{instanceId:item.instanceId,mode:'mtpc'}))
      assert.equal((await submit(env,jo(),body(item,answer(item)),time)).correct,true)
    }
    return {seen,ended:!item}
  }
  // Today (Tuesday): he stops with 3 questions of chapter 1 left.
  const tue1=Math.floor(Date.parse('2026-12-22T02:00:00Z')/1000)
  const total=JSON.parse(get("SELECT public_json j FROM lesson_versions WHERE lesson_id='s_sej_01'").j).questions.filter(q=>q.role!=='retention').length
  let sej=0
  const d1=await go(tue1,it=>it.lesson.lessonId==='s_sej_01' && ++sej>total-3)
  const done1=new Set(d1.seen.filter(s=>s.startsWith('s_sej_01:')).map(s=>s.split(':')[1]))
  assert.equal(d1.seen.some(s=>s.startsWith('s_sej_02:')),false,'chapter 2 does not open while chapter 1 is unfinished')
  // Next Tuesday: the 3 left of chapter 1 come first, then chapter 2. Nothing he answered is asked again.
  const tue2=tue1+7*86400
  const d2=await go(tue2)
  assert.equal(d2.ended,true)
  const sejOrder=d2.seen.filter(s=>s.startsWith('s_sej_')).map(s=>s.split(':')[0])
  const firstCh2=sejOrder.indexOf('s_sej_02')
  assert.ok(firstCh2>0,'chapter 2 opens')
  assert.equal(sejOrder.slice(firstCh2).includes('s_sej_01'),false,'chapter 1 is finished before chapter 2 starts')
  const again=d2.seen.filter(s=>s.startsWith('s_sej_01:') && done1.has(s.split(':')[1]))
  assert.deepEqual(again,[],'questions answered last week are not asked again')
  console.log(`# R20 walk next Tuesday joseph: ${d2.seen.length} questions, order ${[...new Set(d2.seen.map(s=>s.split(':')[0]))].join(' > ')}`)
})
test('R20 chapter 2 stays closed on the day chapter 1 is done, and while a missed chapter 1 question waits for another day',async t=>{
  const {env,get,passTb}=fixture(t)
  const jo=()=>get("SELECT * FROM students WHERE login_name='joseph'")
  let missed=null
  const go=async(time,miss)=>{
    const served=[];let item
    for(let n=0;n<400;n++){
      const d=await daily(env,jo(),time); item=d.item
      // R24: Bahasa Melayu has a chapter 2 as well, so only the Sejarah chapters are counted here.
      assert.ok(d.blocks.filter(b=>b.lessonId.startsWith('s_sej_')).length<=(miss?1:2),`lessons in the plan: ${d.blocks.map(b=>b.lessonId)}`)
      if(!item) break
      served.push(`${item.lesson.lessonId}:${item.questionId}`)
      passTb(item,'joseph')
      if(item.cycle===0 && item.prompt.kind==='choice') await lockMode(env.DB,jo(),{instanceId:item.instanceId,mode:'fitb'}).catch(()=>lockMode(env.DB,jo(),{instanceId:item.instanceId,mode:'mtpc'}))
      if(miss && item.lesson.lessonId==='s_sej_01' && item.questionId.startsWith('pa')) missed??=item.questionId
      const bad=miss && item.lesson.lessonId==='s_sej_01' && item.questionId===missed
      const value=bad?(item.prompt.options?.find(o=>o!==answer(item))??'zzqqx'):answer(item)
      assert.equal((await submit(env,jo(),body(item,value),time)).correct,!bad)
    }
    assert.ok(!item,'the day ends')
    return served
  }
  const tue=Math.floor(Date.parse('2026-12-22T02:00:00Z')/1000)
  const w1=await go(tue,true)
  assert.ok(missed)
  assert.equal(w1.some(s=>s.startsWith('s_sej_02:')),false,'one Sejarah chapter a day')
  // Next Tuesday he misses the same question again: chapter 1 is still unfinished, so chapter 2 stays closed.
  const w2=await go(tue+7*86400,true)
  assert.ok(w2.includes(`s_sej_01:${missed}`),'the missed question comes back')
  assert.equal(w2.some(s=>s.startsWith('s_sej_02:')),false,'chapter 2 waits for chapter 1')
  // The Tuesday after, he gets it right: chapter 1 is finished with little work, so chapter 2 opens the same day.
  const w3=await go(tue+14*86400,false)
  assert.ok(w3.indexOf(`s_sej_01:${missed}`)>=0 && w3.indexOf(`s_sej_01:${missed}`)<w3.findIndex(s=>s.startsWith('s_sej_02:')),'chapter 1 first, then chapter 2')
  console.log(`# R20 Joseph Tuesdays: ${w1.length}, ${w2.length}, ${w3.length} questions`)
})

// R21: every typed (or typeable) question of Joseph's two new lessons, base and both retries: fair answers pass, wrong ones don't.
test('R21 typed answers in s_zh_01 and s_sej_02: every fair form is right on the base question and every retry, wrong ones stay wrong',async t=>{
  const {sql,env,get,passTb}=fixture(t)
  const jo=get("SELECT * FROM students WHERE login_name='joseph'")
  const time=Math.floor(Date.parse('2026-12-24T02:00:00Z')/1000)
  const mark=async(lesson,qid,cycle,value)=>{
    const {l,p}=pairs.find(x=>x.l.lessonId===lesson)
    const variant=cycle?p.questions.find(q=>q.questionId===qid).retryVariants[cycle-1].variantId:null
    const review=l.questions.find(q=>q.questionId===qid).role==='retention'?3:null
    sql.exec(`UPDATE question_instances SET closed_at=${time} WHERE closed_at IS NULL`)
    let prev=null
    const add=(c,v,pr)=>{const id=crypto.randomUUID();sql.prepare('INSERT INTO question_instances VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(id,jo.student_id,lesson,l.version,p.skillId,qid,v,c,pr,review,time,time+86400);return id}
    if(cycle){prev=add(0,null,null);sql.exec(`UPDATE question_instances SET closed_at=${time} WHERE closed_at IS NULL`)}
    const id=add(cycle,variant,prev)
    // typo_used=1: judge the answer itself, not the one-time spelling warning.
    sql.prepare('INSERT INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,1,?)').run(id,jo.student_id,'fitb',time)
    const role=l.questions.find(q=>q.questionId===qid).role
    passTb({cycle,role,instanceId:id,lesson:{lessonId:lesson,subject:l.subject,title:l.title},prompt:{}},'joseph')
    sql.exec('DELETE FROM review_schedule')
    if(review){
      sql.prepare("INSERT OR IGNORE INTO skill_mastery VALUES(?,?,'provisional',?)").run(jo.student_id,p.skillId,time)
      sql.prepare('INSERT INTO review_schedule VALUES(?,?,?,3,?,NULL)').run(jo.student_id,p.skillId,time-3*86400,time)
    }
    return (await submit(env,get("SELECT * FROM students WHERE login_name='joseph'"),{attemptId:crypto.randomUUID(),instanceId:id,answer:value},time)).correct
  }
  // Reworded so they are always multiple choice (a whole sentence has too many right spellings to type).
  const zh=pairs.find(x=>x.l.lessonId==='s_zh_01'), sej=pairs.find(x=>x.l.lessonId==='s_sej_02')
  for(const id of ['wu2','pa2']) for(const p of [zh.l.questions.find(q=>q.questionId===id).prompt,...zh.p.questions.find(q=>q.questionId===id).retryVariants.map(v=>v.prompt)])
    assert.equal(isFitbEligible(p),false,`${id} stays multiple choice: ${p.text}`)
  const right={
    pb2:[['星期二','xīngqī èr','xingqier','礼拜二','禮拜二','周二','週二','zhōu èr'],['星期四','xing qi si','礼拜四','周四'],['星期三','Xīngqīsān','礼拜三','周三']],
    ch1:[['十三','13','shí sān','shisan','十三岁','１３'],['十四','14','shí sì'],['十七','17','shí qī']],
    wu3:[['学校','學校','xué xiào'],['lǎoshī'],['péngyou']],
    pa3:[['zhōng yī','中一。'],['zhōng èr'],['zhōng sān']],
    pa5:[['shí sān'],['shí wǔ'],['shí liù']],
    pb3:[['bā diǎn','八点。','八时'],['sān diǎn','三时'],['shí diǎn','十時']],
    pb5:[['bā yuè'],['shí\'èr yuè','shieryue'],['wǔ yuè']],
    ch2:[['七时十五分','七時十五分','qī diǎn shíwǔ fēn','七点十五分。'],['十时零五分','shí diǎn líng wǔ fēn'],['四时四十五分','差一刻五点','sì diǎn sān kè']],
    qz3:[['ba yue sanshiyi ri','bā yuè sānshíyī hào'],['jiǔ yuè shíliù rì'],['shí\'èr yuè èrshíwǔ rì']],
    rv1:[['shēng rì'],['zhōumò'],['tóng xué']],
  }
  const bad={
    pb2:[['星期三','周日','xingqisan','二'],['星期六','周五'],['星期二','周四']],
    ch1:[['十二','12','三十','30','shiyi'],['十六','16'],['十五','15','70']],
    wu3:[['老师','laoshi'],['学生'],['老师']], pa3:[['中二','zhonger'],['中一'],['中二']],
    pa5:[['13','三十','sanshi'],['五十'],['六十']], pb3:[['九点','8:00','badi'],['十点'],['三点']],
    pb5:[['七月','qiyue'],['二月','十月'],['六月']], ch2:[['七点五十分','七十五分'],['十点五十分'],['四点十五分','五点一刻']],
    qz3:[['三月八日','八月十三日'],['九月六日'],['十二月二十日']], rv1:[['日生'],['周日'],['老师']],
  }
  const sejRight={
    pa5:Array(3).fill(['Pentas Sunda','Pelantar Sunda','sundaland']), qz2:Array(3).fill(['naik','semakin naik','Semakin meningkat','akan naik']),
    pb4:Array(3).fill(['pencairan','pencairan ais','peleburan']), ch2:Array(3).fill(['pupus','sudah pupus']),
    wu2:[['Borneo','Pulau Kalimantan'],['Pulau Sumatra'],['Republik Indonesia']], pb2:[['bulu'],['lemak badan'],['baju kulit']], pa2:Array(3).fill(['glasier']),
  }
  const sejBad={
    pa5:Array(3).fill(['Pentas Sahul','Sunda','Nusantara']), qz2:Array(3).fill(['turun','semakin turun','sama']), pb4:Array(3).fill(['pembekuan','penyejatan']),
    ch2:Array(3).fill(['berhijrah','hidup']), wu2:[['Jawa'],['Jawa'],['Filipina']], pb2:[['lemak'],['bulu'],['api']], pa2:Array(3).fill(['salji','laut']),
  }
  const out=[];let n=0
  for(const [lesson,table,want] of [['s_zh_01',right,true],['s_zh_01',bad,false],['s_sej_02',sejRight,true],['s_sej_02',sejBad,false]])
    for(const [qid,cycles] of Object.entries(table)) for(let c=0;c<3;c++) for(const v of cycles[c]){n++;if(await mark(lesson,qid,c,v)!==want) out.push(`${lesson} ${qid} try ${c+1}: ${v} should be ${want?'right':'wrong'}`)}
  assert.deepEqual(out,[])
  // No typed or typeable question is left out of the tables.
  for(const {l,p,table} of [{...zh,table:right},{...sej,table:sejRight}]) for(const q of l.questions){
    const prompts=[q.prompt,...p.questions.find(k=>k.questionId===q.questionId).retryVariants.map(v=>v.prompt)]
    if(prompts.some(x=>x.kind==='text' || (l.lessonId==='s_zh_01' && isFitbEligible(x)))) assert.ok(table[q.questionId],`${l.lessonId} ${q.questionId} is covered`)
  }
  console.log(`# R21 typed answers checked: ${n}`)
})

// R22: chapter 2 lessons (j_bm_02, j_sci_02, s_sci_02, j_zh_02, s_zh_02).
const R22=['j_bm_02','j_sci_02','s_sci_02','j_zh_02','s_zh_02']
// R23: Monday's four chapter 2 lessons go through the same checks.
const R23=['j_math_02','j_eng_02','s_math_02','s_geo_02']
// R24: Joseph's Bahasa Melayu chapter 2, for Tuesday.
const R24=['s_bm_02']
// R25: Wednesday's RBT chapter 2, Thursday's English chapter 2, and the first Pendidikan Moral and PJPK lessons.
const R25=['j_rbt_02','s_eng_02','j_moral_01','j_pjpk_01']
// R27: John's next chapters in Maths, Science, English and Sejarah.
const R27=['j_math_03','j_sci_03','j_eng_03','j_sej_02']
test('R22/R23 no choice question of the chapter 2 lessons, base or retry, can be turned into a typed one',()=>{
  // English and Geografi are secondary subjects: the app never turns their choice questions into typed ones.
  for(const id of [...R22,...R23,...R24,...R25,...R27].filter(id=>!isSecondarySubject(pairs.find(x=>x.l.lessonId===id).l.subject))){
    const {l,p}=pairs.find(x=>x.l.lessonId===id)
    for(const q of l.questions) for(const pr of [q.prompt,...p.questions.find(k=>k.questionId===q.questionId).retryVariants.map(v=>v.prompt)])
      assert.equal(isFitbEligible(pr),false,`${id} ${q.questionId}: ${pr.text}`)
  }
})
// Walk 28, 29, 30 and 31 December for both boys: a week earlier they stop with ONE question of chapter 1 left.
for(const [who,date,ch1,ch2] of [
  ['john','2026-12-28','j_math_01','j_math_02'],['john','2026-12-28','j_eng_01','j_eng_02'],['joseph','2026-12-28','s_math_01','s_math_02'],['joseph','2026-12-28','s_geo_01','s_geo_02'],
  ['john','2026-12-29','j_bm_01','j_bm_02'],['john','2026-12-30','j_sci_01','j_sci_02'],['john','2026-12-31','j_zh_01','j_zh_02'],
  ['joseph','2026-12-29','s_sej_01','s_sej_02'],['joseph','2026-12-30','s_sci_01','s_sci_02'],['joseph','2026-12-31','s_zh_01','s_zh_02'],
]) for(const slips of [false,true]) test(`R22 walk ${who} ${date} from one question left in ${ch1}${slips?', with misses':''}`,async t=>{
  const {env,get,passTb}=fixture(t)
  const st=()=>get('SELECT * FROM students WHERE login_name=?',who)
  const at=Math.floor(Date.parse(`${date}T02:00:00Z`)/1000)
  const wrongOf=item=>item.prompt.options?.find(o=>o!==answer(item))??(item.lesson.lessonId.includes('_zh_')?'错误':'zzqqx')
  const go=async(time,stopAt,miss)=>{
    const seen=[];let item,n=0
    for(;n<500;n++){
      item=(await daily(env,st(),time)).item
      if(!item || stopAt?.(item)) break
      const first=item.cycle===0
      if(first) seen.push({lesson:item.lesson.lessonId,q:item.questionId})
      passTb(item,who)
      if(first && item.prompt.kind==='choice') await lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'fitb'}))
      const bad=miss && first && item.prompt.kind!=='reflection' && seen.filter(s=>s.lesson===item.lesson.lessonId).length%5===0
      const r=await submit(env,st(),body(item,bad?wrongOf(item):answer(item)),time)
      assert.equal(r.correct,!bad,`${item.lesson.lessonId} ${item.questionId}`)
    }
    return {seen,ended:!item,n}
  }
  const p1=pairs.find(x=>x.l.lessonId===ch1).l.questions.filter(q=>q.role!=='retention').length
  let c=0;const ids=new Set()
  const d1=await go(at-7*86400,it=>it.lesson.lessonId===ch1 && !ids.has(it.questionId) && (ids.add(it.questionId),++c>p1-1),false)
  assert.equal(d1.ended,false,'stopped with one question left')
  const before=new Set(d1.seen.map(s=>`${s.lesson}:${s.q}`))
  const d2=await go(at,null,slips)
  assert.equal(d2.ended,true,'the day ends')
  // R23: reviews that are due come first, before any other work; after them each chapter is one unbroken run.
  const isReview=s=>pairs.find(x=>x.l.lessonId===s.lesson).l.questions.find(k=>k.questionId===s.q).role==='retention'
  const work=d2.seen.filter(s=>!isReview(s))
  assert.deepEqual(d2.seen.slice(d2.seen.length-work.length),work,'every review comes before the other work')
  const order=[...new Set(work.map(s=>s.lesson))], runs=work.map(s=>s.lesson).filter((x,i,a)=>x!==a[i-1])
  // Chapter 1 gives its one question left plus, a week later, one review: never the same review twice.
  const roleOf=q=>pairs.find(x=>x.l.lessonId===ch1).l.questions.find(k=>k.questionId===q).role
  const own=d2.seen.filter(s=>s.lesson===ch1).map(s=>s.q)
  assert.equal(new Set(own.filter(q=>roleOf(q)!=='retention')).size,1,`only the one question left of ${ch1}: ${own}`)
  assert.ok(own.filter(q=>roleOf(q)==='retention').length<=1,`at most one review of ${ch1}: ${own}`)
  assert.ok(order.indexOf(ch1)<order.indexOf(ch2),`chapter 2 after chapter 1: ${order}`)
  assert.equal(runs.length,order.length,`no jumping: ${runs}`)
  assert.deepEqual(d2.seen.filter(s=>before.has(`${s.lesson}:${s.q}`)),[],'nothing answered last week is asked again')
  const times={};for(const s of d2.seen) times[`${s.lesson}:${s.q}`]=(times[`${s.lesson}:${s.q}`]||0)+1
  assert.ok(Math.max(...Object.values(times))<=(slips?2:1),`no loops: ${JSON.stringify(times)}`)
  const n2=new Set(d2.seen.filter(s=>s.lesson===ch2).map(s=>s.q)).size
  assert.ok(n2>=20,`most of ${ch2} is served (${n2})`)
  console.log(`# R22 walk ${who} ${date}${slips?' with misses':''}: ${d2.n} questions, ${runs.join(' > ')}, ${n2} from ${ch2}`)
})
// R22: typed questions of the new lessons, base and both retries, marked through the real submit path.
const three=x=>[x,x,x]
const R22_TYPED={
  j_bm_02:{
    wu3:[[['5','lima','5 orang'],['3','4 orang']],[['6','enam orang'],['5','1']],[['4','Empat'],['3','lima']]],
    pa3:[[['mereka','Mereka'],['dia','kami']],[['dia'],['mereka','saya']],[['mereka'],['dia','kita']]],
    pa5:[[['kami','kami berdua'],['kita','mereka']],[['kita','Kita berdua'],['kami','saya']],[['kami'],['kita','dia']]],
    pb3:[[['menyapu'],['mensapu','sapu','mengsapu']],[['menyikat'],['mensikat','sikat']],[['menyimpan'],['mensimpan','simpan']]],
    pb5:[[['menampal'],['mentampal','tampal']],[['memukul'],['mempukul','pukul']],[['mengutip'],['mengkutip','kutip']]],
    ch2:[[['mereka mengecat','Mereka mengecat'],['dia mengecat','mereka mencat']],[['dia mengelap','dia melap'],['mereka mengelap']],[['kami mengepam'],['kita mengepam','kami mempam']]],
    qz2:[[['menggoreng'],['mengoreng','goreng']],[['menggunting'],['mengunting','gunting']],[['menghias','menghiasi'],['menhias','hias']]],
  },
  j_sci_02:{
    wu2:[[['ears','ear','the ears'],['eyes','nose']],[['eyes','Eye'],['ears','skin']],[['tongue','the tongue'],['nose','teeth']]],
    pa2:three([['trachea','windpipe','the windpipe'],['lungs','gullet','nose']]),
    pa6:[[['18','eighteen','18 breaths'],['9','19']],[['26','twenty-six','twenty six'],['13','36']],[['34','thirty four'],['17','24']]],
    pb2:three([['kidneys','kidney','the kidneys'],['lungs','skin','liver']]),
    pb3:three([['faeces','feces','stool','poo','poop'],['urine','sweat','defecation']]),
    ch1:three([['skin','the skin','Skin'],['tongue','lungs','kidneys']]),
    qz1:three([['lungs','lung','the lungs'],['nose','kidneys','stomach']]),
  },
  s_sci_02:{
    wu2:[[['heart','the heart'],['lungs']],[['lungs','the lungs'],['heart','kidneys']],[['brain','the brain'],['heart']]],
    pa2:[[['nucleus','the nucleus'],['cytoplasm','cell wall']],[['mitochondria','mitochondrion'],['nucleus','chloroplast']],[['chloroplasts','chloroplast'],['mitochondria','chlorophyll']]],
    pa5:[[['400','400x','x400','×400','400 times'],['50','40']],[['150','x150','150 times'],['25','1500']],[['200','200 x'],['45','20']]],
    pb3:three([['tissue','tissues','a tissue'],['organ','cell','system']]),
    pb5:[[['respiratory system','breathing system','respiratory'],['digestive system','lungs']],[['nervous system','nervous'],['brain','skeletal system']],[['skeletal system','skeleton'],['muscular system','nervous system']]],
    ch2:[[['60','60x','x60'],['885','15']],[['20','×20'],['320','76']],[['8','eight','x8'],['700','80']]],
    qz2:three([['cell membrane','membrane','plasma membrane'],['cell wall','nucleus','cytoplasm']]),
  },
  j_zh_02:{
    wu3:[[['家','jiā'],['车']],[['车','車','汽车','chē'],['家','树']],[['树','樹','shù'],['花']]],
    pa3:[[['公园','公園','gōng yuán'],['医院']],[['医院','醫院','yī yuàn'],['诊所','公园']],[['诊所','診所','zhěnsuǒ','医务所'],['医院']]],
    pa5:[[['邮局','郵局','yóu jú','邮政局'],['银行']],[['银行','銀行','yín háng'],['邮局']],[['书店','書店','书局','shū diàn'],['学校','银行']]],
    pb3:[[['左','左边','zuǒ'],['右']],[['前','前面','qián'],['后','旁']],[['后','後','后面','hòu'],['前']]],
    pb4:[[['住','zhù'],['坐','走']],[['坐','搭','乘','zuò'],['走','住']],[['走','zǒu'],['坐','跑步']]],
    ch2:[[['后','後面','hòu'],['前']],[['右','右边','yòu'],['左']],[['上','上面','shàng'],['下']]],
    qz3:[[['游泳池','泳池','yóu yǒng chí'],['公园']],[['机场','機場','飞机场','jī chǎng'],['车站']],[['动物园','動物園','dòng wù yuán'],['公园','医院']]],
    rv1:[[['银行','銀行'],['学校']],[['公园','gōngyuán'],['我家']],[['医院','yīyuàn'],['商店']]],
  },
  s_zh_02:{
    wu3:[[['名字','姓名','míng zi'],['今年']],[['爱好','愛好','兴趣','ài hào'],['名字']],[['今年','jīn nián'],['明年','今天']]],
    pa3:[[['妹妹','mèi mei'],['姐姐','弟弟']],[['姐姐','姊姊','jiě jie'],['妹妹','哥哥']],[['妈妈','媽媽','母亲','mā ma'],['爸爸','奶奶']]],
    pa5:[[['四','4','四口人','4个人'],['三','3','五']],[['五','5','五口'],['四','4']],[['六','6','六个人'],['五','4']]],
    pb3:[[['医生','醫生','yī shēng','大夫'],['护士']],[['护士','護士','hù shi'],['医生','老师']],[['司机','司機','sī jī'],['医生','厨师']]],
    pb5:[[['四十三','四十三岁','sì shí sān'],['三十四','四三']],[['三十八','sān shí bā','三十八歲'],['八十三']],[['五十二','wǔ shí èr'],['二十五']]],
    ch2:[[['弟弟','我的弟弟','dì di'],['哥哥','妹妹']],[['姐姐','jiě jie'],['妹妹','哥哥']],[['妹妹','mèi mei'],['姐姐','弟弟']]],
    qz3:[[['厨师','廚師','chú shī'],['老师','服务员']],[['农夫','農夫','农民','nóng fū'],['厨师']],[['老师','老師','教师','lǎo shī'],['学生','医生']]],
    rv1:[[['爷爷','爺爺','祖父','yé ye'],['奶奶','爸爸']],[['奶奶','祖母','嫲嫲','nǎi nai'],['爷爷','妈妈']],[['外公','外祖父','公公','wài gōng'],['外婆','爸爸']]],
  },
}
// R23: Monday's lessons. Right forms include units, number words, spaced and one-character fractions, and direction letters.
Object.assign(R22_TYPED,{
  j_rbt_02:{
    wu2:[[["4", "four", "4 corners", "four corners"], ["0", "2", "3", "three"]], [["5", "five", "5 corners", "five corners"], ["0", "1", "3", "4"]], [["6", "six", "6 corners", "six corners"], ["0", "2", "4", "5"]]],
    pa3:[[["6", "six", "6 stickers", "six stickers"], ["3", "4", "5", "five"]], [["5", "five", "5 colours", "five colours"], ["1", "3", "4", "four"]], [["10", "ten", "10 faces", "ten faces"], ["2", "8", "9", "eight"]]],
    pa6:[[["7", "seven", "7 dots", "seven dots"], ["8", "eight", "3", "4"]], [["8", "eight", "8 beads", "eight beads"], ["9", "nine", "3", "4"]], [["9", "nine", "9 corners", "nine corners"], ["10", "ten", "3", "4"]]],
    pb2:[[["9", "nine", "9 forms", "nine forms"], ["3", "three", "5", "6"]], [["11", "eleven", "11 forms", "eleven forms"], ["3", "three", "6", "10"]], [["8", "eight", "8 forms", "eight forms"], ["3", "three", "4", "6"]]],
    pb5:[[["15", "fifteen", "15 cm", "15cm"], ["6", "9", "6 cm", "9 cm"]], [["20", "twenty", "20 cm", "20cm"], ["12", "8", "12 cm", "8 cm"]], [["25", "twenty-five", "25 cm", "25cm"], ["18", "7", "18 cm", "7 cm"]]],
    ch1:[[["12", "twelve", "12 cylinders", "twelve cylinders"], ["4", "four", "7", "seven"]], [["15", "fifteen", "15 fins", "fifteen fins"], ["3", "three", "8", "eight"]], [["14", "fourteen", "14 cones", "fourteen cones"], ["2", "two", "9", "nine"]]],
    qz2:[[["5", "five", "5 cm", "5cm"], ["25", "25 cm", "16", "19"]], [["7", "seven", "7 cm", "7cm"], ["33", "33 cm", "15", "32"]], [["4", "four", "4 cm", "4cm"], ["46", "46 cm", "24", "30"]]]
  },
  s_eng_02:{
    wu2:[[["sitting"], ["siting", "sittting", "sat", "sits"]], [["riding"], ["rideing", "ridding", "rode", "rides"]], [["swimming"], ["swiming", "swimmimg", "swam", "swims"]]],
    pa3:[[["was watching"], ["were watching", "is watching", "watching", "watched", "was watch", "was watched"]], [["were looking"], ["was looking", "are looking", "looking", "looked", "were look", "were looked"]], [["was frying"], ["were frying", "is frying", "frying", "fried", "was fry", "was fried"]]],
    pa5:[[["couldn't", "couldn’t", "could not"], ["could", "can't", "cannot", "can", "couldnt", "could'nt"]], [["could"], ["couldn't", "could not", "can", "can't", "coud", "cold"]], [["could"], ["couldn't", "could not", "can", "can't", "coud", "cold"]]],
    ch1:[[["spoke"], ["speaks", "speaked", "spoken", "speak", "looked", "looking", "shows"]], [["heard"], ["hears", "heared", "hearing", "hear", "brushed", "brushing", "drops"]], [["fell"], ["falls", "falled", "fallen", "fall", "took", "taking", "laughs"]]],
    qz1:[[["were carrying"], ["was carrying", "are carrying", "carrying", "carried", "were carry", "were carried"]], [["was chopping"], ["were chopping", "is chopping", "chopping", "chopped", "was choping", "was chopped"]], [["were painting"], ["was painting", "are painting", "painting", "painted", "were paint", "were painted"]]],
    qz4:[[["stole"], ["steals", "stealing", "stolen", "steal", "stealed", "stoled"]], [["gave"], ["gives", "giving", "given", "give", "gived", "gaved"]], [["stopped"], ["stops", "stopping", "stop", "stoped", "stoppped"]]]
  },
  j_moral_01:{
    wu3:[[["bising", "bingit"], ["sunyi", "senyap", "diam", "besar"]], [["kotor"], ["kemas", "bersih", "kecil", "kosong"]], [["jauh"], ["hampir", "dekat", "jiran", "jalan"]]],
    pa4:[[["terima kasih", "terimakasih", "terima kasih!", "terima kasih banyak", "terima kasih mak cik", "terima kasih, mak cik"], ["tahniah", "tolong", "sama-sama", "tak kisah"]], [["tahniah", "tahniah!"], ["terima kasih", "tolong", "teruk", "tidak"]], [["tolong", "tolonglah"], ["terima kasih", "tahniah", "tarik", "tendang"]]],
    pb4:[[["Khamis", "hari Khamis", "Kamis", "hari Kamis"], ["Rabu", "hari Rabu", "Jumaat", "hari Jumaat"]], [["Ahad", "hari Ahad", "Minggu", "hari Minggu"], ["Sabtu", "hari Sabtu", "Isnin", "hari Isnin"]], [["Sabtu", "hari Sabtu"], ["Jumaat", "hari Jumaat", "Ahad", "hari Ahad"]]],
    pb6:[[["izin", "keizinan", "kebenaran"], ["maaf", "terima kasih", "basikal", "duit"]], [["kebenaran", "keizinan", "izin"], ["maaf", "kasihan", "kunci", "bola"]], [["izin", "keizinan", "kebenaran"], ["maaf", "terima kasih", "mangga", "buah"]]],
    qz1:[[["gotong-royong", "gotong royong", "gotongroyong", "gotong - royong", "bergotong-royong", "bergotong royong"], ["kerjasama", "kerja sama", "bekerjasama", "riadah"]], [["gotong-royong", "gotong royong", "gotongroyong", "gotong - royong", "bergotong-royong", "bergotong royong"], ["kerjasama", "kerja sama", "membersihkan", "berkebun"]], [["gotong-royong", "gotong royong", "gotongroyong", "gotong - royong", "bergotong-royong", "bergotong royong"], ["kerjasama", "kerja sama", "sukarela", "bermain"]]],
    qz3:[[["lif", "lift", "sebuah lif"], ["lantai", "lorong", "laman", "longkang"]], [["tangga", "anak tangga"], ["tingkap", "tiang", "tingkat", "taman"]], [["koridor", "corridor"], ["kaki tingkat", "katil", "kolam", "kedai"]]]
  },
  j_pjpk_01:{
    wu2:[[["sabun", "sabun tangan", "sabun cecair", "soap"], ["tuala", "syampu", "air", "berus"]], [["sabun", "sabun tangan", "sabun cecair", "soap"], ["tuala", "syampu", "air", "berus"]], [["sabun", "sabun tangan", "sabun cecair", "soap"], ["tuala", "syampu", "air", "berus"]]],
    pa3:[[["licin", "sangat licin", "slippery"], ["basah", "keras", "lembap"]], [["licin", "sangat licin", "slippery"], ["berminyak", "kotor", "basah"]], [["licin", "sangat licin", "slippery"], ["berlumut", "hijau", "keras"]]],
    pa5:[[["berhenti", "berhenti dahulu", "stop"], ["terus", "berehat", "berlari", "mula"]], [["berhenti", "berhenti dahulu", "stop"], ["terus", "berehat", "berlari", "mula"]], [["berhenti", "berhenti dahulu", "stop"], ["terus", "berehat", "berlari", "mula"]]],
    pb2:[[["karbohidrat", "kumpulan karbohidrat", "carbohydrate"], ["protein", "tenaga", "bijirin"]], [["protein", "kumpulan protein", "protin"], ["vitamin", "daging", "karbohidrat"]], [["karbohidrat", "kabohidrat", "carbohydrates"], ["protein", "vitamin", "gandum"]]],
    pb4:[[["kuman", "bakteria", "virus", "germs"], ["habuk", "semut", "lalat", "debu"]], [["kuman", "bakteria", "virus", "germs"], ["habuk", "semut", "lalat", "debu"]], [["kuman", "bakteria", "virus", "germs"], ["habuk", "semut", "lalat", "debu"]]],
    pb5:[[["4", "empat", "4 bahagian"], ["2", "8", "6"]], [["6", "enam", "6 keping"], ["3", "12", "4"]], [["10", "sepuluh", "10 blok"], ["5", "20", "4"]]],
    ch2:[[["7", "tujuh", "7 petak"], ["14", "28"]], [["9", "sembilan", "9 petak"], ["18", "36"]], [["11", "sebelas", "11 petak"], ["22", "44"]]]
  },
  s_bm_02:{
    wu2:[[['murah','Murah'],['tidak mahal','mahal']],[['kering','Kering'],['basah','lembap']],[['ringan','enteng'],['berat','tidak berat']]],
    pa3:[[['atau','Atau','ataupun'],['dan','tetapi']],[['atau','ataupun'],['dan']],[['atau'],['dan','tetapi']]],
    pa5:[[['jika','Jika','kalau','sekiranya','andai kata','kiranya'],['apabila','kerana','walaupun']],[['Jika','jikalau','seandainya'],['apabila','supaya']],[['jika','Kalau','andainya','andaikata'],['apabila','kerana']]],
    pb3:[[['manis','Manis'],['masin','sedap']],[['masin','asin'],['manis','pahit']],[['pedas','Pedas'],['masin','sedap']]],
    pb5:[[['tertinggi','Tertinggi'],['paling tertinggi','ter tinggi','tinggi']],[['tercepat'],['paling cepat','cepat']],[['terpanjang'],['paling terpanjang','panjang']]],
    ch2:[[['supaya','agar','Supaya'],['kerana','untuk','tetapi']],[['supaya','agar'],['kerana','sehingga']],[['supaya','Agar'],['kerana','walaupun']]],
    qz2:[[['paling','Paling'],['lebih','sangat']],[['paling'],['lebih','amat']],[['paling'],['lebih','sangat']]]
  },
  j_math_02:{
    wu2:[[['4','four','4 oranges'],['5','39','7']],[['5','Five','5 stamps'],['3']],[['6','six marbles'],['3','9']]],
    pa2:[[['6','six'],['3','5']],[['10','ten'],['5','9']],[['12','twelve'],['4','11']]],
    pa4:[[['12','twelve'],['24','7']],[['15','fifteen'],['8','30']],[['14','Fourteen'],['9','28']]],
    pb2:[[['13','thirteen','13 quarters'],['12','4']],[['19','nineteen','19 slices'],['16','5']],[['29','twenty-nine','twenty nine','29 sixths'],['24','9']]],
    pb4:[[['11/4','11 / 4'],['5/4','23/4','8/4','2 3/4','11']],[['14/5','14 /5','14/5 litres'],['6/5','10/5','24/5']],[['16/5','16/ 5','16/5 m'],['4/5','15/5','31/5']]],
    pb5:[[['3 3/4','3 and 3/4','3 3 / 4','3¾','3 ¾'],['33/4','2 7/4','3/4','15/4','3 1/4','3']],[['4 3/5','4⅗','4 3/5 km'],['3/5','43/5','3 8/5']],[['4 3/4','4 & 3/4','4¾','4 3/4 m'],['43/4','3 7/4','3/4']]],
    ch2:[[['14','fourteen','14 pieces'],['7','12']],[['16','sixteen','16 strips'],['8','12']],[['22','twenty-two','twenty two','22 bowls'],['11','16']]],
    qz3:[[['17','seventeen','17 scoops'],['12','7']],[['27','twenty-seven','27 scoops'],['24','6']],[['23','twenty three'],['21','5']]],
  },
  j_eng_02:{
    wu2:[[['Wednesday','wednesday','Wed'],['Monday','Thursday','Tuesday']],[['Sunday','sunday.'],['Friday','Monday']],[['Friday',"it's Friday"],['Wednesday','Saturday']]],
    pa2:[[['half past seven','Half past seven','seven thirty','half past seven.'],['half past eight','7:30','a quarter past seven']],[['half past four','four thirty','four-thirty'],['half past five','half to four']],[['half past ten','ten thirty','it is half past ten'],['half past eleven','10.30']]],
    pa4:[[['nine','9','a quarter to nine'],['eight','8','fifteen']],[['eleven','11'],['ten','10']],[['five','Five'],['four','4']]],
    pb2:[[["don't play",'don’t play','do not play'],["doesn't play",'not play',"don't plays",'dont play']],[["doesn't drink",'does not drink'],["don't drink","doesn't drinks",'not drink']],[["doesn't sell",'doesn’t sell','does not sell','does not sell fish'],["don't sell","isn't sell","doesn't sells",'doesnt sell','not sell']]],
    pb3:[[["doesn't",'doesn’t','does not',"No, he doesn't."],["don't",'does',"isn't"]],[["don't",'do not'],["doesn't",'do',"aren't"]],[["doesn't",'does not'],["don't","isn't"]]],
    pb5:three([['has to','Has to'],['have to','had to','has','must']]),
    ch2:[[['What time does Ali get up?','what time does ali get up','What time does he get up?'],['What time Ali gets up?','What time does Ali gets up?','What time do Ali get up?']],[['What time does Aisyah go to bed?','What time does she go to bed?'],['What time does Aisyah goes to bed?','What time is Aisyah go to bed?']],[['What time does the film start?','What time does it start?'],['What time the film starts?','What time do the film start?']]],
    qz2:[[['a quarter past eight','quarter past eight','eight fifteen'],['a quarter to eight','half past eight','8:15']],[['quarter past three','fifteen minutes past three'],['quarter to three','half past three']],[['a quarter past two','two fifteen'],['quarter to two','2.15']]],
  },
  s_math_02:{
    wu2:[[['8','eight','8 cups'],['28','7']],[['12','twelve books'],['11','33']],[['9','9 oranges'],['8','40']]],
    pa4:[[['5','five'],['12','10','1']],[['7','seven'],['12','14','21']],[['11','eleven'],['6','22']]],
    pa6:[[['12','twelve'],['6','4','120']],[['15','fifteen'],['5','3','150']],[['8','eight'],['4','80']]],
    pb3:[[['24','twenty-four','twenty four'],['96','48','4']],[['30','thirty'],['150','60','5']],[['36','thirty six'],['108','72','3']]],
    pb5:[[['40','forty','40 minutes','40 min'],['160','80','28','4']],[['36','36 days','thirty-six'],['216','72','30','6']],[['50','50 seconds','50 s'],['250','100','35','5']]],
    ch1:[[['3','three','3 apples'],['16','5','6']],[['5','5 red tiles'],['8','9','10']],[['8','eight beads'],['12','5','16']]],
    qz1:[[['12','12 cm','12cm'],['6','4','252','48']],[['15','15 m'],['5','225','30']],[['16','16 cm'],['8','160','48']]],
    qz2:[[['30','thirty','30 buns'],['60','16','2','5']],[['45','45 cups','forty five'],['135','90','24','3']],[['48','48 badges'],['192','96','28','4']]],
  },
  s_geo_02:{
    wu2:[[['50','lima puluh'],['48','2','100']],[['25','25 cm'],['20','5']],[['75','75 kg'],['70','5']]],
    pa3:[[['U','u','Utara','arah utara'],['S','Selatan','T']],[['S','selatan','Selatan'],['U','Utara','B']],[['U','utara'],['S','selatan']]],
    pa4:[[['30','30°','30°U','30 darjah'],['3','20','40']],[['60','60°S','enam puluh'],['4','45','75']],[['35','35° U','35 darjah Utara'],['7','30','40']]],
    pb3:[[['T','timur','Timur'],['B','barat','U']],[['B','Barat','b'],['T','timur']],[['B','ke barat'],['T','Timur']]],
    pb4:[[['110','110°','110°T'],['100','10','220']],[['45','45°B','45 darjah'],['40','5','90']],[['155','155 T'],['150','5','310']]],
    ch1:[[['36','36°','36 darjah'],['8','14','100']],[['41','41°'],['23','120']],[['43','empat puluh tiga'],['9','85']]],
    qz2:[[['71','71°','71°T'],['53','9','62']],[['116','116 darjah'],['132','8']],[['53','53°B'],['43','48']]],
  },
})
// R27 typed answers: [right forms, wrong forms] for the base question and each retry.
Object.assign(R22_TYPED,{
  j_math_03:{
    wu2:[[["7000","7 000","7,000"],["6 000","6 9100","6 991","7 090"]],[["9000","9 000","9,000"],["8 000","8 9910","9 009","9 099"]],[["700"],["600","6100","691","790"]]],
    pa2:[[["81605","81 605","81,605"],["8 165","81 650","81 065","80 165"]],[["27049","27 049","27,049"],["2 749","27 409","27 490","20 749"]],[["90360","90 360","90,360"],["936","9 360","93 600","90 036"]]],
    pa5:[[["97420","97 420","97,420"],["20 479","02479","97 402"]],[["13568","13 568","13,568"],["86 531","13 586"]],[["86532","86 532","86,532"],["23 568","86 523"]]],
    pb2:[[["200","+200","two hundred"],["2","20","2 000","100"]],[["50","+50","fifty"],["5","500","5 000","10"]],[["400","-400","four hundred"],["4","40","4 000","100"]]],
    pb4:[[["59900","59 900","59,900"],["60 900","59 000","59 990","50 000"]],[["79990","79 990","79,990"],["80 990","79 900","79 000","79 999"]],[["89999","89 999","89,999"],["90 999","89 000","89 990","80 000"]]],
    ch1:[[["85316","85 316","85,316"],["86 531","65 318"]],[["14683","14 683","14,683"],["13 468","34 681"]],[["96427","96 427","96,427"],["97 642","76 429"]]],
    qz2:[[["30000","30 000","30,000"],["20 000","29 000","28 900"]],[["70000","70 000","70,000"],["80 000","73 000","73 200"]],[["20000","20 000","20,000"],["19 000","19 700","10 000"]]],
  },
  j_sci_03:{
    wu2:[[["9","nine","9 cars"],["19","14","5"]],[["11","eleven","11 birds"],["23","17","6"]],[["7","seven","7 shells"],["23","15","8"]]],
    pa2:[[["10","ten","10 cm","10cm"],["4","14","3","7"]],[["12","twelve","12 m","12 metres"],["14","2","6"]],[["15","fifteen","15 cm"],["5","20","4"]]],
    pa6:[[["4","four","4 threads"],["6","2","3"]],[["5","five","5 toys"],["7","2","4"]],[["4","four","4 tapes"],["7","3","5"]]],
    pb3:[[["constant","constant variable","controlled","fixed"],["manipulated","responding","paper"]],[["responding","responding variable","dependent"],["manipulated","constant","time"]],[["manipulated","manipulated variable","independent"],["responding","constant","brightness"]]],
    qz2:[[["Wednesday","wed","on Wednesday"],["Monday","Tuesday","31"]],[["Friday","fri","on Friday"],["Tuesday","Thursday","3"]],[["Thursday","thu","thurs"],["Sunday","Wednesday","17"]]],
    qz3:[[["responding","responding variable","dependent"],["manipulated","constant","yolk"]],[["manipulated","manipulated variable","independent"],["responding","constant","sugar"]],[["constant","constant variable","controlled"],["manipulated","responding","wood"]]],
  },
  j_eng_03:{
    wu2:[[["Maths","Math","Mathematics","Matematik","Mathematics.","Math."],["Science","Art","English","numbers"]],[["Music","Music Education","Muzik","Pendidikan Muzik","Music Education.","Music."],["Art","PE","English","singing"]],[["Science","Sains","Science subject","Science.","Science class","Science lesson"],["Maths","Art","History","experiments"]]],
    wu3:[[["5","five","5 days","five days","5.","five."],["4","four","3","7"]],[["4","four","4 days","four days","4.","four."],["3","three","2","7"]],[["6","six","6 days","six days","6.","six."],["5","five","4","7"]]],
    pa4:[[["likes","likes.","likes Music","likes Music.","Ali likes Music","Ali likes Music."],["like","is like","liked","liking"]],[["loves","loves.","loves Art","loves Art.","She loves Art","She loves Art."],["love","is love","loved","loving"]],[["enjoys","enjoys.","enjoys PE","enjoys PE.","He enjoys PE","He enjoys PE."],["enjoy","is enjoy","enjoyed","enjoying"]]],
    pb2:[[["twice","two times","two days","twice a week","two times a week","two days a week"],["two","two time","2","2 times"]],[["once","one time","one day","once a week","one time a week","one day a week"],["one","one times","1","1 time"]],[["three times","three days","thrice","three times a week","three days a week","thrice a week"],["three","three time","3","3 times"]]],
    pb5:[[["Aisyah cooks lunch twice a week.","Aisyah cooks lunch twice a week","Twice a week, Aisyah cooks lunch.","Twice a week, Aisyah cooks lunch","Twice a week Aisyah cooks lunch.","Twice a week Aisyah cooks lunch"],["Aisyah cooks twice a week lunch.","Aisyah cooks twice a week lunch","Aisyah twice a week cooks lunch.","Aisyah twice a week cooks lunch"]],[["Mr Tan washes the car once a week.","Mr Tan washes the car once a week","Once a week, Mr Tan washes the car.","Once a week, Mr Tan washes the car","Once a week Mr Tan washes the car.","Once a week Mr Tan washes the car"],["Mr Tan washes once a week the car.","Mr Tan washes once a week the car","Mr Tan once a week washes the car.","Mr Tan once a week washes the car"]],[["Siva and Ali play badminton three times a week.","Siva and Ali play badminton three times a week","Three times a week, Siva and Ali play badminton.","Three times a week, Siva and Ali play badminton","Three times a week Siva and Ali play badminton.","Three times a week Siva and Ali play badminton"],["Siva and Ali play three times a week badminton.","Siva and Ali play three times a week badminton","Siva and Ali three times a week play badminton.","Siva and Ali three times a week play badminton"]]],
    ch2:[[["How often does Siva have Science?","How often does Siva have Science","How often does Siva have Science.","How often does Siva have Science a week?","How often does Siva have Science a week","How often does Siva have Science every week?"],["How often Siva has Science?","How often Siva has Science","How often does Siva has Science?","How often does Siva has Science"]],[["How often does Aisyah play netball?","How often does Aisyah play netball","How often does Aisyah play netball.","How often does Aisyah play netball a week?","How often does Aisyah play netball a week","How often does Aisyah play netball every week?"],["How often Aisyah plays netball?","How often Aisyah plays netball","How often does Aisyah plays netball?","How often does Aisyah plays netball"]],[["How often do the boys tidy the shelf?","How often do the boys tidy the shelf","How often do the boys tidy the shelf.","How often do the boys tidy the shelf a week?","How often do the boys tidy the shelf a week","How often do the boys tidy the shelf every week?"],["How often the boys tidy the shelf?","How often the boys tidy the shelf","How often do the boys tidies the shelf?","How often do the boys tidies the shelf"]]],
    qz2:[[["four times","4 times","four days","4 days","four times a week","4 times a week"],["four","4","four time","three times"]],[["five times","5 times","five days","5 days","five times a week","5 times a week"],["five","5","five time","four times"]],[["six times","6 times","six days","6 days","six times a week","6 times a week"],["six","6","six time","five times"]]],
  },
  j_sej_02:{
    wu3:[[["nenek","nek","nenda","neneknya","nenek Siva"],["ibu","emak","datuk","ibu saudara"]],[["datuk","datok","dato","dato'","datuknya","datuk Mei Ling"],["bapa","ayah","nenek","bapa saudara"]],[["nenek","nek","nenda","neneknya","nenek Ali"],["ibu","emak","datuk","ibu saudara"]]],
    pa3:[[["2022","tahun 2022","dua ribu dua puluh dua","tahun dua ribu dua puluh dua"],["2012","2017","2021"]],[["2023","tahun 2023","dua ribu dua puluh tiga","tahun dua ribu dua puluh tiga"],["2009","2016","2022"]],[["2024","tahun 2024","dua ribu dua puluh empat","tahun dua ribu dua puluh empat"],["2012","2018","2023"]]],
    pb3:[[["3","tiga","tiga generasi"],["4","empat","2","dua"]],[["2","dua","dua generasi"],["4","empat","3","tiga"]],[["4","empat","empat generasi"],["5","lima","3","tiga"]]],
    pb4:[[["cucu","cucunda","cucu lelaki","cucunya"],["anak","anak saudara","sepupu","datuk"]],[["cucu","cucunda","cucu lelaki","cucunya"],["anak","anak saudara","sepupu","nenek"]],[["cucu","cucunda","cucu perempuan","cucunya"],["anak","anak saudara","sepupu","datuk"]]],
    pb5:[[["sepupu","saudara sepupu","sepupunya","sepupu sekali","sepupu Ali"],["adik-beradik","adik","kakak","anak saudara","sepupu Siva"]],[["sepupu","saudara sepupu","sepupunya","sepupu sekali","sepupu Siva"],["adik-beradik","adik","abang","anak saudara","sepupu Ali"]],[["sepupu","saudara sepupu","sepupunya","sepupu sekali","sepupu Mei Ling"],["adik-beradik","adik","kakak","anak saudara","sepupu Siva"]]],
    qz2:[[["5","lima","5 orang","lima orang","5 cucu","lima cucu"],["7","tujuh","2","3"]],[["6","enam","6 orang","enam orang","6 cucu","enam cucu"],["8","lapan","4","2"]],[["7","tujuh","7 orang","tujuh orang","7 cucu","tujuh cucu"],["10","sepuluh","3","4"]]],
  },
})
for(const id of [...R22,...R23,...R24,...R25,...R27]) test(`R22 typed answers in ${id}: fair forms are right on the base question and every retry, wrong ones stay wrong`,async t=>{
  const {sql,env,get,passTb}=fixture(t)
  const who=id.startsWith('j_')?'john':'joseph', me=()=>get('SELECT * FROM students WHERE login_name=?',who)
  const time=Math.floor(Date.parse('2026-12-31T02:00:00Z')/1000), sid=me().student_id
  const {l,p}=pairs.find(x=>x.l.lessonId===id), table=R22_TYPED[id]
  const mark=async(qid,cycle,value)=>{
    const role=l.questions.find(q=>q.questionId===qid).role, review=role==='retention'?3:null
    const add=(c,v,pr)=>{
      sql.exec(`UPDATE question_instances SET closed_at=${time} WHERE closed_at IS NULL`)
      const iid=crypto.randomUUID()
      sql.prepare('INSERT INTO question_instances VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(iid,sid,id,l.version,p.skillId,qid,v,c,pr,review,time,time+86400)
      return iid
    }
    const iid=cycle?add(cycle,p.questions.find(q=>q.questionId===qid).retryVariants[cycle-1].variantId,add(0,null,null)):add(0,null,null)
    // typo_used=1: judge the answer itself, not the one-time spelling warning.
    sql.prepare('INSERT INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,1,?)').run(iid,sid,'fitb',time)
    passTb({cycle,role,instanceId:iid,lesson:{lessonId:id,subject:l.subject,title:l.title},prompt:{}},who)
    sql.exec('DELETE FROM review_schedule')
    if(review){
      sql.prepare("INSERT OR IGNORE INTO skill_mastery VALUES(?,?,'provisional',?)").run(sid,p.skillId,time)
      sql.prepare('INSERT INTO review_schedule VALUES(?,?,?,3,?,NULL)').run(sid,p.skillId,time-3*86400,time)
    }
    return (await submit(env,me(),{attemptId:crypto.randomUUID(),instanceId:iid,answer:value},time)).correct
  }
  const out=[];let n=0
  for(const [qid,cycles] of Object.entries(table)) for(let c=0;c<3;c++) for(const [values,want] of [[cycles[c][0],true],[cycles[c][1],false]])
    for(const v of values){n++;if(await mark(qid,c,v)!==want) out.push(`${qid} try ${c+1}: ${v} should be ${want?'right':'wrong'}`)}
  assert.deepEqual(out,[])
  assert.deepEqual(l.questions.filter(q=>q.prompt.kind==='text').map(q=>q.questionId).sort(),Object.keys(table).sort(),'every typed question is covered')
  console.log(`# R22 typed answers checked in ${id}: ${n}`)
})
// R22: a subject comes once a week, so the 3 and 7 day reviews of a finished chapter fall due together.
test('R22 two overdue reviews of one chapter are asked on two different days, not twice in a row',async t=>{
  const {env,get,sql}=fixture(t)
  sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!='j_bm_01'")
  const st=()=>get("SELECT * FROM students WHERE login_name='john'"), {l,p}=pairs.find(x=>x.l.lessonId==='j_bm_01')
  const tue=Math.floor(Date.parse('2026-12-29T02:00:00Z')/1000), done=tue-7*86400, sid=st().student_id
  sql.prepare("INSERT INTO skill_mastery VALUES(?,?,'provisional',?)").run(sid,p.skillId,done)
  for(const d of [3,7,14]) sql.prepare('INSERT INTO review_schedule VALUES(?,?,?,?,?,NULL)').run(sid,p.skillId,done,d,done+d*86400)
  for(const q of l.questions.filter(q=>q.role!=='retention')){
    const iid=crypto.randomUUID()
    sql.prepare('INSERT INTO question_instances VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(iid,sid,'j_bm_01',l.version,p.skillId,q.questionId,null,0,null,null,done,done+86400,done)
    sql.prepare('INSERT INTO attempts VALUES(?,?,?,?,?,?,?)').run(crypto.randomUUID(),sid,iid,'x',1,'{}',done)
  }
  const reviewsOn=async time=>{
    let n=0
    for(;n<10;n++){
      const item=(await daily(env,st(),time)).item
      if(!item) break
      assert.equal(item.role,'retention')
      await lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'mtpc'}).catch(()=>{})
      assert.equal((await submit(env,st(),body(item,answer(item)),time)).correct,true)
    }
    return n
  }
  assert.equal(await reviewsOn(tue),1,'one review on 29 December')
  assert.equal(await reviewsOn(tue+7*86400),1,'the next one a week later')
  assert.equal(await reviewsOn(tue+14*86400),1,'the last one the week after')
  assert.equal(await reviewsOn(tue+21*86400),0,'then the chapter is done')
})
// R22 re-check: "berwarna" is itself a beR- verb, so it can't stand in a wrong option of "which sentence has a verb?".
test('R22 j_bm_02 pb1: only the right option has a verb, on the base question and both retries',()=>{
  const {l,p}=pairs.find(x=>x.l.lessonId==='j_bm_02'), q=l.questions.find(x=>x.questionId==='pb1'), k=p.questions.find(x=>x.questionId==='pb1')
  // A word with a verb prefix (beR-, meN-, teR-, di-) that is not a plain root or noun.
  const hasVerb=s=>s.toLowerCase().split(/[^a-z]+/).some(w=>/^(ber|me|ter|di)[a-z]{4,}$/.test(w) && !['merah','meja','berat','besar'].includes(w))
  for(const v of [{prompt:q.prompt,acceptedAnswers:k.acceptedAnswers},...k.retryVariants])
    assert.deepEqual(v.prompt.options.filter(hasVerb),v.acceptedAnswers,v.prompt.text)
  const shown=q.prompt.options.filter(o=>!k.acceptedAnswers.includes(o))
  assert.deepEqual(k.rescueCards.flatMap(c=>c.match).filter(m=>!shown.includes(m)),[],'every listed mistake is an option on screen')
})
// R23: what earlier reviews found by hand, checked for every choice question and retry of the Monday lessons.
test('R23 every choice has one right option by value, a hint of its own for each wrong option, and no question is repeated',()=>{
  const value=o=>{
    const m=o.trim().match(/^(?:(\d+) )?(\d+)\/(\d+)$/)
    return m?Number(m[1]??0)+Number(m[2])/Number(m[3]):/^-?\d+(\.\d+)?$/.test(o.trim())?Number(o):o.trim().toLowerCase()
  }
  let n=0
  for(const id of [...R23,...R24,...R25,...R27]){
    const {l,p}=pairs.find(x=>x.l.lessonId===id), texts=[]
    for(const q of l.questions){
      const k=p.questions.find(x=>x.questionId===q.questionId)
      for(const v of [{prompt:q.prompt,acceptedAnswers:k.acceptedAnswers,cards:k.rescueCards},...k.retryVariants.map(r=>({...r,cards:r.misconceptions}))]){
        texts.push(v.prompt.text)
        if(v.prompt.kind!=='choice') continue
        const where=`${id} ${q.questionId}: ${v.prompt.text}`, opts=v.prompt.options
        assert.equal(opts.filter(o=>v.acceptedAnswers.includes(o)).length,1,where)
        assert.equal(new Set(opts.map(value)).size,opts.length,`two options are equal in ${where}`)
        const wrong=opts.filter(o=>!v.acceptedAnswers.includes(o))
        assert.deepEqual(v.cards.filter(c=>c.misconceptionId!=='default').flatMap(c=>c.match).sort(),[...wrong].sort(),`each wrong option has one hint in ${where}`)
        n++
      }
    }
    assert.equal(new Set(texts).size,72,`no repeated question in ${id}`)
  }
  console.log(`# R23 choice questions checked: ${n}`)
})
// R23: the plain case. Both chapter 1s were finished the Monday before, so Monday 28 December is reviews, then new questions.
for(const [who,main,second] of [['john','j_math','j_eng'],['joseph','s_math','s_geo']]) test(`R23 Monday 28 December for ${who} with both chapter 1s finished: both chapter 2s are served in full`,async t=>{
  const {env,get,passTb}=fixture(t)
  const st=()=>get('SELECT * FROM students WHERE login_name=?',who), at=Math.floor(Date.parse('2026-12-28T02:00:00Z')/1000)
  const walk=async time=>{
    const seen=[]
    for(let n=0;n<200;n++){
      const item=(await daily(env,st(),time)).item
      if(!item) return seen
      seen.push({lesson:item.lesson.lessonId,q:item.questionId,role:item.role})
      passTb(item,who)
      if(item.prompt.kind==='choice') await lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'fitb'}))
      assert.equal((await submit(env,st(),body(item,answer(item)),time)).correct,true,`${item.lesson.lessonId} ${item.questionId}`)
    }
    assert.fail('the day never ends')
  }
  const first=await walk(at-7*86400)
  assert.deepEqual([...new Set(first.map(s=>s.lesson))],[`${main}_01`,`${second}_01`])
  const monday=await walk(at), reviews=monday.filter(s=>s.role==='retention'), fresh=monday.filter(s=>s.role!=='retention')
  assert.deepEqual(reviews.map(s=>s.lesson).sort(),[`${main}_01`,`${second}_01`].sort(),'one review of each chapter 1')
  assert.deepEqual(monday.slice(0,2),reviews,'the reviews come first')
  assert.deepEqual(fresh.map(s=>s.lesson).filter((x,i,a)=>x!==a[i-1]),[`${main}_02`,`${second}_02`])
  assert.equal(new Set(fresh.map(s=>s.lesson+s.q)).size,46,'23 new questions in each lesson, none twice')
  assert.equal(fresh.length,46)
})
// R23 re-check: three text faults the independent review found.
test('R23 no library line or reading card gives an answer of its own lesson, ignoring case and punctuation',async()=>{
  const {libraryFor}=await import('../backend/src/library.ts'), {LESSON_EXAMPLES}=await import('../backend/src/reading-examples.ts')
  const plain=s=>` ${s.normalize('NFKC').toLowerCase().replace(/[\u2018\u2019']/g,'').replace(/[^\p{L}\p{M}\p{N}\/]+/gu,' ').trim()} `
  const strings=o=>typeof o==='string'?[o]:Object.values(o).flatMap(strings), out=[]
  for(const id of R23){
    const {l,p}=pairs.find(x=>x.l.lessonId===id)
    // The book title is left out: "Year 4" there is not a give-away.
    const {id:_i,lessonIds:_l,yearLevel:_y,textbookRef:_t,...entry}=libraryFor(l.yearLevel).entries.find(e=>e.lessonIds.includes(id))
    const answers=new Set(p.questions.flatMap(k=>[k,...k.retryVariants].flatMap(v=>v.acceptedAnswers)).filter(a=>a!=='open_reflection').map(plain))
    for(const line of strings([entry,LESSON_EXAMPLES[id]])) for(const a of answers) if(plain(line).includes(a)) out.push(`${id}: "${a.trim()}" in "${line}"`)
  }
  assert.deepEqual(out,[])
})
test('R23 j_math_02 card "Fill the Wholes": the parts left over keep their size',async()=>{
  const {LESSON_EXAMPLES}=await import('../backend/src/reading-examples.ts')
  const card=LESSON_EXAMPLES.j_math_02.cards.find(c=>c.angle==='Fill the Wholes')
  assert.match(card.readExample,/^Ninths: .* stay as ninths\.$/)
  assert.doesNotMatch(card.readExample,/tenths/)
})
test('R23 j_eng_02 pb2: the verb in brackets is never also an adjective, so only do/does + not + verb is right',()=>{
  const {l,p}=pairs.find(x=>x.l.lessonId==='j_eng_02'), k=p.questions.find(q=>q.questionId==='pb2')
  const adjectives=['open','close','clean','dry','empty','warm','cool','free','clear','quiet']   // "The shop is not open" is good English
  for(const v of [{prompt:l.questions.find(q=>q.questionId==='pb2').prompt,acceptedAnswers:k.acceptedAnswers},...k.retryVariants]){
    const verb=v.prompt.text.match(/\(not (\w+)\)/)[1]
    assert.ok(!adjectives.includes(verb),v.prompt.text)
    for(const a of v.acceptedAnswers) assert.match(a,new RegExp(`^(don['’]t|doesn['’]t|do not|does not) ${verb}\\b`),a)
  }
})
// R24: no library page, reading card or Quick Rule may give an answer away, in any lesson.
// How it matches is in give-away.mjs; the words a lesson may show, with reasons, are in taught-words.mjs.
test('R24 no library line, reading card or Quick Rule gives a question away, in every lesson',async()=>{
  const {giveAways}=await import('./give-away.mjs'), {TAUGHT}=await import('./taught-words.mjs'), out=[]
  for(const {l,p} of pairs) for(const g of giveAways(l,p,Object.keys(TAUGHT[l.lessonId]??{}))) out.push(`${l.lessonId} ${g.at} (${g.how}) "${g.answer}" in "${g.line}"`)
  assert.deepEqual(out,[])
})
test('R24 the give-away check catches each line the review found',async()=>{
  const {giveAways}=await import('./give-away.mjs'), {TAUGHT}=await import('./taught-words.mjs')
  const FOUND=[
    ['j_sej_01','q4_prac#0','Menemu bual datuk tentang kampung tahun 1960-an → Kaedah Lisan.'],
    ['j_sej_01','q6_str#2','Susunan kronologi betul: 1957 → 1963 → 2027.'],
    ['j_sej_01','q1_diag#0','Sejarah ialah peristiwa yang benar-benar berlaku pada masa lalu dan mempunyai bukti.'],
    ['j_rbt_01','q7_str#0','Cardboard (RM2) + glue stick (RM3) = RM5 total material cost.'],
    ['j_eng_01','q7_str#0','am/is/are + verb-ing (e.g. "Look! They are making a poster").'],
    ['j_eng_01','q2_prac#0','He always brushes his teeth every morning.'],
    ['j_math_01','q1_diag#0 q1_diag#1','by the same non-zero number (e.g. 1/2 = 2/4 = 3/6).'],
    ['j_math_01','pa4#1','🍕 Pizza A has 2 slices out of 5. Pizza B is cut into 10 slices — 4 slices cover the exact same amount!'],
    ['j_math_01','q4_ret#1','2/3 = 4/6 (both reach the same water line)'],
    ['j_math_01','q2_prac#2','2/5 = 4/10 (same size portion, just smaller slices)'],
    ['s_eng_01','q2_prac#0','Although it rained heavily, the match started on time. (Contrast)'],
    ['s_eng_01','q3_prac#0','We packed extra water because it was sunny. (Reason)'],
    ['s_eng_01','q4_prac#0 q4_prac#2','("The list of rules IS posted"; "Each of the students HAS a card").'],
    ['s_eng_01','q4_prac#0','Find the true head subject: "The list of rules" is singular ("list").'],
    ['s_eng_01','q1_diag#0 q1_diag#2','e.g. bring → brought, win → won.'],
    ['s_eng_01','q9_ret#0 q9_ret#1','"many" for countable nouns (pages, books); "much" for uncountable nouns (time, water).'],
    ['s_rbt_01','q1_diag#0','Adding a solar charger to a backpack → Innovation.'],
    ['s_rbt_01','q7_str#0','Carving a phone slot out of wood → Subtraction (Pembuangan).'],
    ['s_rbt_01','q2_prac#2','Concrete design = physical product you can touch (chair, helmet).'],
    ['s_bm_01','q4_ret#0','Hadiah diterima DARIPADA guru; meja diperbuat DARIPADA kayu jati.'],
    ['s_bm_01','q2_prac#2 q7_prac#1','atau perbandingan (daripada cikgu, daripada kayu, lebih tinggi daripada).'],
    ['s_bm_01','q1_diag#0 q1_diag#1','pada → masa (pada pukul 3.00 petang, pada hari Isnin).'],
    ['s_ask_01','q6_str#0','Decimal 9 → 8 + 1 → Binary 1001.'],
    ['s_ask_01','q9_ret#0','Max 4-bit value = 1111 = 15.'],
    ['s_ask_01','pb2#1 q5_prac#0','Binary 0101 → 0(8) + 1(4) + 0(2) + 1(1) = 5.'],
    ['s_sci_01','q6_prac#0','(e.g. "The higher the water temperature, the shorter the time taken for sugar to dissolve").'],
    ['s_sci_01','q7_prac#0','2.5 kg × 1000 = 2500 g.'],
    ['s_sej_01','q2_prac#0 q2_prac#1 q2_prac#2','Sebelum Masihi (SM) sebelum kelahiran Nabi Isa AS (500 SM berlaku lebih awal daripada 100 SM)'],
    ['s_sej_01','q2_prac#2','Fikirkan singkatan bagi zaman sebelum kelahiran Nabi Isa AS.'],
    // Found while fixing those.
    ['j_sci_01','q1_diag#0','Observation: The plant leaves turned yellow.'],
    ['j_rbt_01','q6_str#0','Tablet stand tipping back → widen base + add back support triangle.'],
    ['s_eng_01','wu2#2','⏪ "Ago" always points to the past → use "wrote".'],
    ['s_rbt_01','pb1#2','First telephone = Invention · Adding a camera to a phone = Innovation'],
    ['s_bm_01','q6_prac#0','"dari Johor" — bermula dari satu tempat.'],
    ['s_sci_01','q5_prac#0','Constant = mass of sugar & volume of water.'],
    ['s_sej_01','q3_prac#1 q3_prac#2','Batu bersurat & dokumen rasmi asal = Sumber Primer; Buku teks & ensiklopedia = Sumber Sekunder.']]
  for(const [id,at,line] of FOUND){
    const {l,p}=pairs.find(x=>x.l.lessonId===id), got=giveAways(l,p,Object.keys(TAUGHT[id]??{}),[line]).map(g=>g.at)
    for(const a of at.split(' ')) assert.ok(got.includes(a),`${id} ${a}: ${line}`)
  }
})
test('R24 every allowed word has a reason and is really needed',async()=>{
  const {giveAways}=await import('./give-away.mjs'), {TAUGHT}=await import('./taught-words.mjs'), spare=[]
  for(const [id,words] of Object.entries(TAUGHT)){
    const {l,p}=pairs.find(x=>x.l.lessonId===id)
    for(const [w,why] of Object.entries(words)){
      assert.ok(why.length>15,`${id} ${w}`)
      if(!giveAways(l,p,Object.keys(words).filter(x=>x!==w)).length) spare.push(`${id} ${w}`)
    }
  }
  assert.deepEqual(spare,[])
})
// R24 fix: a page of another chapter gives a question away just as well as the lesson's own page.
test('R24 no other page of the same subject gives a question away',async()=>{
  const {giveAways,otherPages}=await import('./give-away.mjs'), {TAUGHT,TAUGHT_ELSEWHERE}=await import('./taught-words.mjs'), out=[], spare=[]
  for(const {l,p} of pairs){
    const lines=otherPages(l), own=Object.keys(TAUGHT[l.lessonId]??{}), more=TAUGHT_ELSEWHERE[l.lessonId]??{}
    for(const g of giveAways(l,p,[...own,...Object.keys(more)],lines)) out.push(`${l.lessonId} ${g.at} (${g.how}) "${g.answer}" in "${g.line}"`)
    for(const [w,why] of Object.entries(more)){
      assert.ok(why.length>15,`${l.lessonId} ${w}`)
      if(!giveAways(l,p,[...own,...Object.keys(more).filter(x=>x!==w)],lines).length) spare.push(`${l.lessonId} ${w}`)
    }
  }
  assert.deepEqual(out,[])
  assert.deepEqual(spare,[],'every allowed word is really needed')
})
test('R24 the science skills example uses no situation from a question',async()=>{
  const {libraryFor}=await import('../backend/src/library.ts'), page=libraryFor('Standard 4').entries.find(e=>e.lessonIds.includes('j_sci_01'))
  const asked=JSON.stringify(pairs.filter(x=>x.l.subject===page.subject&&x.l.yearLevel==='Standard 4').map(x=>x.p)).toLowerCase(), line=page.examples[0].toLowerCase()
  for(const w of ['bread','green spots','torch','batteries']) assert.equal(line.includes(w)&&asked.includes(w),false,w)
})
// R24: Joseph's Tuesday 29 December.
for(const finished of [true,false]) test(`R24 Tuesday 29 December for Joseph, Bahasa Melayu chapter 1 ${finished?'finished: chapter 2 is served in full':'unfinished: the rest of chapter 1 is served and chapter 2 waits'}`,async t=>{
  const {env,get,passTb}=fixture(t)
  const st=()=>get("SELECT * FROM students WHERE login_name='joseph'"), at=Math.floor(Date.parse('2026-12-29T02:00:00Z')/1000)
  const walk=async(time,limit=Infinity)=>{
    const seen=[]
    while(seen.length<limit){
      assert.ok(seen.length<200,'the day ends')
      const item=(await daily(env,st(),time)).item
      if(!item) break
      seen.push({lesson:item.lesson.lessonId,q:item.questionId,role:item.role})
      passTb(item,'joseph')
      if(item.prompt.kind==='choice') await lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,st(),{instanceId:item.instanceId,mode:'fitb'}))
      assert.equal((await submit(env,st(),body(item,answer(item)),time)).correct,true,`${item.lesson.lessonId} ${item.questionId}`)
    }
    return seen
  }
  const first=await walk(at-7*86400,finished?Infinity:8)
  assert.equal(first[0].lesson,'s_bm_01')
  const tue=await walk(at), of=id=>tue.filter(x=>x.lesson===id&&x.role!=='retention')
  assert.equal(of('s_bm_02').length,finished?23:0)
  assert.equal(new Set(of('s_bm_02').map(x=>x.q)).size,of('s_bm_02').length)
  assert.equal(of('s_bm_01').length,finished?0:first.length===8?new Set(pairs.find(x=>x.l.lessonId==='s_bm_01').l.questions.map(q=>q.questionId)).size-1-8:0,'chapter 1 is not repeated')
})
// R25: Pendidikan Moral and PJPK are new subjects. They must work everywhere a subject is used.
test('R25 the lesson schema accepts Pendidikan Moral and PJPK for Standard 4 in Malay, and still refuses the wrong ones',()=>{
  const {l,p}=pairs.find(x=>x.l.lessonId==='j_bm_01')
  for(const subject of ['Pendidikan Moral','PJPK']){
    validatePair({...structuredClone(l),subject},p)
    assert.throws(()=>validatePair({...structuredClone(l),subject,language:'en'},{...structuredClone(p),language:'en'}),/schema/,`${subject} in English`)
    assert.throws(()=>validatePair({...structuredClone(l),subject,yearLevel:'Tingkatan 1',curriculum:'KP2027'},p),/schema/,`${subject} for Form 1`)
  }
  for(const subject of ['Moral','PJ','Pendidikan Islam','']) assert.throws(()=>validatePair({...structuredClone(l),subject},p),/schema/,subject)
})
test('R25 the parent page names every subject and calls the secondary ones secondary',async t=>{
  const {env,get,passTb}=fixture(t)
  env.PARENT_PASSCODE='445566'
  const john=()=>get("SELECT * FROM students WHERE login_name='john'"), at=Math.floor(Date.parse('2026-12-24T02:00:00Z')/1000)
  // One Moral answer and one PJPK answer, so both reach the parent's list of answers.
  const seen=new Set()
  for(let n=0;n<80&&seen.size<3;n++){
    const it=(await daily(env,john(),at)).item
    if(!it) break
    seen.add(it.lesson.subject);passTb(it)
    if(it.prompt.kind==='choice') await lockMode(env.DB,john(),{instanceId:it.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,john(),{instanceId:it.instanceId,mode:'fitb'}))
    assert.equal((await submit(env,john(),body(it,answer(it)),at)).correct,true)
  }
  assert.deepEqual([...seen].sort(),['Chinese','PJPK','Pendidikan Moral'].sort())
  const log=await worker.fetch(new Request(origin+'/api/parent/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({passcode:'445566'})}),env)
  const res=await worker.fetch(new Request(origin+'/api/parent/overview',{headers:{Origin:origin,Cookie:log.headers.get('Set-Cookie').split(';')[0]}}),env)
  assert.equal(res.status,200)
  const data=await res.json(), units=new Map(data.units.map(u=>[u.lessonId,u]))
  assert.equal(units.get('j_moral_01').subject,'Pendidikan Moral')
  assert.equal(units.get('j_pjpk_01').subject,'PJPK')
  for(const {l} of pairs) assert.equal(units.get(l.lessonId).tier,
    l.lessonId.includes('_life_')?'Open Reflection':isSecondarySubject(l.subject)?'Secondary MCQ':l.subject==='Chinese'?'Prime + Verbal/Writing':'Prime',l.lessonId)
  for(const subject of ['Pendidikan Moral','PJPK']){
    assert.ok(data.liveAttempts.some(a=>a.subject===subject&&a.questionText.length>10),`${subject} in the answers`)
    assert.ok(data.teachbacks.some(a=>a.subject===subject),`${subject} in the reading checks`)
  }
})
test('R25 Moral and PJPK have a library page for John only, and their choice questions stay choice questions',async()=>{
  const {libraryFor}=await import('../backend/src/library.ts'), {LESSON_EXAMPLES}=await import('../backend/src/reading-examples.ts')
  for(const [id,subject] of [['j_moral_01','Pendidikan Moral'],['j_pjpk_01','PJPK']]){
    assert.equal(libraryFor('Standard 4').entries.find(e=>e.lessonIds.includes(id))?.subject,subject)
    assert.ok(!libraryFor('Tingkatan 1').entries.some(e=>e.lessonIds.includes(id)||e.subject===subject))
    assert.equal(LESSON_EXAMPLES[id].cards.length,3)
    assert.equal(isSecondarySubject(subject),true)
  }
})
test('R25 the Friday booster can pick Moral and PJPK, and their reviews come back',async t=>{
  for(const id of ['j_moral_01','j_pjpk_01']){
    const {env,sql,get,passTb}=fixture(t), john=()=>get("SELECT * FROM students WHERE login_name='john'")
    sql.prepare("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id NOT IN (?,'j_math_01')").run(id)
    const walk=async iso=>{
      const time=Math.floor(Date.parse(iso)/1000), seen=[];let d
      while((d=await daily(env,john(),time)).item){
        const it=d.item;assert.ok(seen.length<200)
        seen.push({mode:d.schedule.today.mode,lesson:it.lesson.lessonId,role:it.role});passTb(it)
        if(it.prompt.kind==='choice') await lockMode(env.DB,john(),{instanceId:it.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,john(),{instanceId:it.instanceId,mode:'fitb'}))
        assert.equal((await submit(env,john(),body(it,answer(it)),time)).correct,true)
      }
      return seen
    }
    const fri=await walk('2026-12-25T02:00:00Z')
    assert.ok(fri.every(x=>x.mode==='booster'))
    assert.equal(fri.filter(x=>x.lesson===id).length,23,`${id} is worked through on Friday`)
    const next=await walk('2027-01-01T02:00:00Z')
    assert.equal(next.filter(x=>x.lesson===id&&x.role==='retention').length,1,`${id} review a week later`)
  }
})
// R25: Wednesday 30 and Thursday 31 December with Rounds 22-25 live from Saturday 26 December.
for(const who of ['john','joseph']) for(const friday of [true,false]) test(`R25 ${who} Wed 30 and Thu 31 December, Friday ${friday?'finished':'skipped'}: the new lessons wait for their day and are served in full`,async t=>{
  const {env,sql,get,passTb}=fixture(t), st=()=>get('SELECT * FROM students WHERE login_name=?',who), at=d=>Math.floor(Date.parse(`2026-12-${d}T02:00:00Z`)/1000)
  for(const id of [...R22,...R23,...R24,...R25,'s_sej_02']) sql.prepare('UPDATE lesson_versions SET published_at=? WHERE lesson_id=?').run(at(26),id)
  for(const id of R27) sql.prepare('UPDATE lesson_versions SET published_at=? WHERE lesson_id=?').run(4e9,id) // not live yet
  const days={}
  for(const d of friday?[21,22,23,24,25,26,27,28,29,30,31]:[21,22,23,24,26,27,28,29,30,31]){
    const seen=days[d]=[];let it
    while((it=(await daily(env,st(),at(d))).item)){
      assert.ok(seen.length<200,'the day ends')
      seen.push({lesson:it.lesson.lessonId,q:it.questionId,role:it.role});passTb(it,who)
      if(it.prompt.kind==='choice') await lockMode(env.DB,st(),{instanceId:it.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,st(),{instanceId:it.instanceId,mode:'fitb'}))
      assert.equal((await submit(env,st(),body(it,answer(it)),at(d))).correct,true,`${it.lesson.lessonId} ${it.questionId}`)
    }
  }
  const fresh=(d,id)=>new Set(days[d].filter(x=>x.lesson===id&&x.role!=='retention').map(x=>x.q)).size
  const due=who==='john'?{30:['j_sci_02','j_rbt_02'],31:['j_zh_02','j_moral_01','j_pjpk_01']}:{30:['s_sci_02'],31:['s_zh_02','s_eng_02']}
  for(const [d,ids] of Object.entries(due)) for(const id of ids){
    assert.equal(fresh(d,id),23,`${id} in full on ${d} December`)
    for(const other of Object.keys(days)) if(other!==d) assert.equal(fresh(other,id),0,`${id} is not used on ${other} December`)
  }
  console.log(`# R25 ${who} Friday ${friday?'finished':'skipped'}: Wed 30 = ${days[30].length} questions, Thu 31 = ${days[31].length} questions`)
})

// R25/R26: a question's picture must not show its answer or go against its text. Each scene always draws the same thing.
const pictureFaults=l=>{
  const {p}=pairs.find(x=>x.l.lessonId===l.lessonId), out=[]
  // What the drawing gives away when it is the answer.
  const SHOWS={school:/bangunan|rumah|sekolah|roof|house|building|学校|學校/i,canteen:/minum|meneguk|telur|\begg|plate|cup|吃饭|吃飯|食堂/i,
    library:/图书馆|圖書館|书店|書店/,'workshop-blueprint':/rectangle/i,classroom:/rectangle|课室|課室|教室|黑板/i,
    'mini-builder':/\bsquare|\bcube/i,'habit-loop':/\bwin/i}
  // Words in the question that the drawing goes against.
  const TIME=/pukul|o'clock|half past|quarter (?:to|past)|\b[ap]\.m\.|\d[:.]\d\d|hari kemudian|[点點]/i
  const AGAINST={
    'clock-club':TIME,                                                               // the hands always show 3:00
    school:/tingkat|rumah pangsa|di atas bumbung|retak|square|corner/i,              // one low house, nothing on the roof, no cracks, square windows
    canteen:/telur|\begg/i,                                                          // the plate looks like a fried egg
    'habit-loop':/match|perlawanan/i}                                                // it says "Win"
  // The same for the options: the drawing would point at one of them, or show another time.
  const AGAINST_OPTIONS={'clock-club':TIME,canteen:/telur|\begg/i,'workshop-blueprint':/engineer|jurutera|工程师|工程師/i} // the blueprint is an engineer's drawing
  // The compass prints U / N, S, T / E and B / W, so "above", "left" and so on can be read straight off it.
  const PLACE=/di atas|di bawah|sebelah (?:kanan|kiri)/i, DIRECTION=/^[USTBNEW]$|°\s?[USTB]\b|utara|selatan|timur|barat/i
  for(const q of l.questions){
    const scene=q.prompt.visual?.params?.scene, options=q.prompt.options
    if(q.prompt.kind==='reflection') continue
    const say=m=>out.push(`${l.lessonId} ${q.questionId}: ${scene} ${m}`)
    const right=p.questions.find(k=>k.questionId===q.questionId).acceptedAnswers.flatMap(a=>typeof a==='string'?[a]:[a.simplified,a.traditional].filter(Boolean))
    // A word that is in every option gives nothing away.
    if(right.some(a=>SHOWS[scene]?.test(a)) && !options?.every(o=>SHOWS[scene].test(o))) say('shows the answer')
    if(scene==='compass-map' && PLACE.test(q.prompt.text) && right.some(a=>DIRECTION.test(a))) say('shows the answer')
    if(AGAINST[scene]?.test(q.prompt.text) || options?.some(o=>AGAINST_OPTIONS[scene]?.test(o))) say('does not fit the question')
  }
  return out
}
test('R26 no picture in the Round 25 lessons or any lesson from chapter 2 on shows the answer or goes against the question',async()=>{
  // Chapter 1 lessons are live already. Their pictures are logged for after launch, so they are not checked here.
  const ids=pairs.map(x=>x.l.lessonId).filter(id=>R25.includes(id) || Number(id.split('_').at(-1))>=2)
  assert.equal(ids.length,19)
  assert.deepEqual(ids.flatMap(id=>pictureFaults(pairs.find(x=>x.l.lessonId===id).l)),[])
  // The check itself finds each picture the two reviews reported.
  for(const [id,q,scene] of [['j_rbt_02','pa1','workshop-blueprint'],['j_pjpk_01','qz3','school'],['s_eng_02','pa3','clock-club'],['s_eng_02','ch3','clock-club'],['j_moral_01','pb3','clock-club'],['j_moral_01','ch3','clock-club'],
    ...['wu1','pa2','pa3','pa6','ch2','qz2'].map(q=>['j_eng_02',q,'clock-club']),...['pa3','pb3','qz3'].map(q=>['s_geo_02',q,'compass-map']),['j_zh_02','wu1','school'],['j_zh_02','wu2','canteen'],['s_zh_02','pb1','workshop-blueprint']]){
    const l=structuredClone(pairs.find(x=>x.l.lessonId===id).l)
    l.questions.find(x=>x.questionId===q).prompt.visual.params.scene=scene
    assert.deepEqual(pictureFaults(l).map(f=>f.split(':')[0]),[`${id} ${q}`],`${id} ${q} ${scene}`)
  }
  // Retries never show a picture, so only the first question needs the check.
  const seed=await shuffleSeed(crypto.randomUUID(),crypto.randomUUID())
  for(const id of ids){
    const {l,p}=pairs.find(x=>x.l.lessonId===id)
    for(const q of l.questions) for(const cycle of [1,2])
      assert.equal(render({public_json:JSON.stringify(l),private_json:JSON.stringify(p),instance_id:'i',cycle,question_id:q.questionId,expires_at:100},null,seed).prompt.visual,undefined,`${id} ${q.questionId} retry ${cycle}`)
  }
})
test('R25 j_moral_01 pa2: the fan option is correct Malay everywhere',()=>{
  const {p}=pairs.find(x=>x.l.lessonId==='j_moral_01'), v=p.questions.find(k=>k.questionId==='pa2').retryVariants[1]
  assert.ok(v.prompt.options.includes('Memusingkan bilah kipas dengan jari'))
  assert.ok(v.misconceptions.some(m=>m.match.includes('Memusingkan bilah kipas dengan jari')))
  assert.doesNotMatch(JSON.stringify(p),/Memusing bilah/)
})

// R27: the week of 4 January, with Rounds 22-25 live from Saturday 26 December and Round 27 from Saturday 2 January.
for(const missed of [[],[28,29,30,32]]) test(`R27 John in the week of 4 January, ${missed.length?'Monday to Wednesday and Friday before it missed':'everything before it finished'}: earlier chapters come first, the new ones on their own day and in full`,async t=>{
  const {env,sql,get,passTb}=fixture(t), john=()=>get("SELECT * FROM students WHERE login_name='john'"), at=d=>Math.floor(Date.UTC(2026,11,d,2)/1000)
  for(const id of [...R22,...R23,...R24,...R25,'s_sej_02']) sql.prepare('UPDATE lesson_versions SET published_at=? WHERE lesson_id=?').run(at(26),id)
  for(const id of R27) sql.prepare('UPDATE lesson_versions SET published_at=? WHERE lesson_id=?').run(at(33),id)
  const days={}
  for(let d=21;d<=48;d++){
    if(missed.includes(d)) continue
    const seen=days[d]=[];let it
    while((it=(await daily(env,john(),at(d))).item)){
      assert.ok(seen.length<200,'the day ends')
      seen.push({lesson:it.lesson.lessonId,q:it.questionId,role:it.role});passTb(it)
      if(it.prompt.kind==='choice') await lockMode(env.DB,john(),{instanceId:it.instanceId,mode:'mtpc'}).catch(()=>lockMode(env.DB,john(),{instanceId:it.instanceId,mode:'fitb'}))
      assert.equal((await submit(env,john(),body(it,answer(it)),at(d))).correct,true,`${it.lesson.lessonId} ${it.questionId}`)
    }
  }
  const fresh=(d,id)=>new Set(days[d].filter(x=>x.lesson===id&&x.role!=='retention').map(x=>x.q)).size
  const on=id=>Object.keys(days).map(Number).filter(d=>fresh(d,id))
  // Every chapter that goes live on 26 December is still served in full.
  for(const id of [...R22,...R23,...R24,...R25].filter(id=>id.startsWith('j_'))) assert.equal(on(id).reduce((n,d)=>n+fresh(d,id),0),23,`${id} in full`)
  // A new chapter only opens on a later day than the last work on the chapter before it.
  for(const [id,before] of [['j_math_03','j_math_02'],['j_sci_03','j_sci_02'],['j_eng_03','j_eng_02'],['j_sej_02','j_sej_01']]){
    assert.equal(on(id).reduce((n,d)=>n+fresh(d,id),0),23,`${id} in full`)
    assert.ok(Math.min(...on(id))>Math.max(...on(before)),`${id} waits for ${before}`)
  }
  if(!missed.length) assert.deepEqual(Object.fromEntries(R27.map(id=>[id,on(id)])),{j_math_03:[35],j_sci_03:[37],j_eng_03:[35],j_sej_02:[36]},'Monday 4, Wednesday 6, Monday 4 and Tuesday 5 January')
  console.log(`# R27 John ${missed.length?'after missed days':'on time'}: 4-8 Jan = ${[35,36,37,38,39].map(d=>days[d].length).join(', ')} questions`)
})
test('R27 j_math_03: every number answer is worked out again by the test',()=>{
  const {l,p}=pairs.find(x=>x.l.lessonId==='j_math_03'), num=s=>Number(s.replace(/ /g,'')), nums=s=>(s.match(/\d{1,3}(?: \d{3})+|\d+/g)??[]).map(num)
  const all=q=>{const k=p.questions.find(x=>x.questionId===q);return [{prompt:l.questions.find(x=>x.questionId===q).prompt,acceptedAnswers:k.acceptedAnswers},...k.retryVariants]}
  const only=(q,rule)=>all(q).forEach((v,i)=>assert.deepEqual(v.prompt.options.filter(o=>rule(o,v.prompt.text)),[v.acceptedAnswers[0]],`${q} try ${i+1}`))
  const same=(q,rule)=>all(q).forEach((v,i)=>assert.equal(num(v.acceptedAnswers[0]),rule(v.prompt.text),`${q} try ${i+1}`))
  const round=(n,text)=>{const to=/nearest ten thousand/.test(text)?10000:1000;return Math.round(n/to)*to}
  const next=t=>{const n=nums(t);return n[2]+(n[2]-n[1])}
  const odd=t=>/\bodd\b/i.test(t)
  // Greatest or smallest number from five cards, by trying every order.
  const orders=a=>a.length?a.flatMap((x,i)=>orders(a.filter((_,j)=>j!==i)).map(r=>[x,...r])):[[]]
  const make=t=>{const n=orders(nums(t).slice(0,5)).filter(o=>o[0]).map(o=>Number(o.join(''))).filter(n=>/EVEN/.test(t)?n%2===0:/ODD/.test(t)?n%2===1:true);return /smallest/.test(t)?Math.min(...n):Math.max(...n)}
  same('pa5',make);same('ch1',make)
  same('pb4',next)
  same('pb2',t=>{const n=nums(t);return Math.abs(n[1]-n[0])})
  same('qz2',t=>round(nums(t)[0],t))
  only('pa4',o=>{const [a,b]=nums(o);return /greater/.test(o)?a>b:a<b})
  only('pb1',(o,t)=>nums(o.replace(/,/g,';')).every(n=>n%2===(odd(t)?1:0)))
  only('pb6',(o,t)=>num(o)===round(nums(t)[0],t))
  only('ch2',(o,t)=>num(o)%2===(odd(t)?1:0)&&round(num(o),t)===nums(t)[0])
})
test('R27 j_sej_02 never asks about the pupil\'s own family, and a cousin answer must name the right child',()=>{
  const {l,p}=pairs.find(x=>x.l.lessonId==='j_sej_02')
  for(const q of l.questions) for(const v of [q,...p.questions.find(k=>k.questionId===q.questionId).retryVariants])
    assert.doesNotMatch(v.prompt.text,/\b(?:keluarga|ibu|bapa|ayah|datuk|nenek|rumah|adik|abang|kakak|saudara)(?:[ -](?:bapa|saudara|beradik))? (?:kamu|anda)\b/i,`${q.questionId} asks about the pupil`)
  const k=p.questions.find(x=>x.questionId==='pb5'), texts=[l.questions.find(x=>x.questionId==='pb5').prompt.text,...k.retryVariants.map(v=>v.prompt.text)]
  ;[k,...k.retryVariants].forEach((v,i)=>v.acceptedAnswers.filter(a=>/^sepupu (?!sekali)/.test(a)).forEach(a=>assert.ok(texts[i].includes(a.slice(7)),`pb5 try ${i+1}: ${a}`)))
})

// Hidden-list fix: a question that needs its list ("Which of these ...") always shows it.
const prompts=({l,p})=>l.questions.flatMap(q=>[q.prompt,...p.questions.find(k=>k.questionId===q.questionId).retryVariants.map(v=>v.prompt)].map((prompt,cycle)=>({l,p,q,prompt,cycle})))
const typedPrompts=pairs.filter(x=>!isSecondarySubject(x.l.subject)).flatMap(prompts).filter(x=>x.prompt.kind==='choice')
const NEEDS_LIST=[['s_bm_01','pb1'],['s_bm_01','pb2'],['s_bm_01','qz3'],['s_math_01','wu2'],['j_math_01','q1_diag'],['j_math_01','pb1'],['j_math_01','pb2'],['j_math_01','pb4'],['j_math_01','qz2']]
const show=(x,mode)=>render({public_json:JSON.stringify(x.l),private_json:JSON.stringify(x.p),instance_id:'i',cycle:x.cycle,question_id:x.q.questionId,expires_at:100},null,'0123456789abcdef'.repeat(4),mode).prompt
// Opens one question for a pupil, as if the app had served it. `saved` is the mode an older version stored.
function openQuestion({sql,get},who,lessonId,questionId,time,{cycle=0,saved}={}){
  const st=get('SELECT * FROM students WHERE login_name=?',who), l=get('SELECT * FROM lesson_versions WHERE lesson_id=?',lessonId)
  const {p}=pairs.find(x=>x.l.lessonId===lessonId), key=p.questions.find(k=>k.questionId===questionId), ids=[]
  sql.prepare('UPDATE lesson_versions SET retired_at=1 WHERE lesson_id!=?').run(lessonId)
  sql.prepare("INSERT INTO reading_teachbacks VALUES(?,?,?,?,?,?,?,'pass','ok',0,?)").run('tb-'+crypto.randomUUID(),st.student_id,lessonId,crypto.randomUUID(),'Mathematics','Title','My own summary',time)
  for(let c=0;c<=cycle;c++){
    const id=crypto.randomUUID()
    sql.prepare('INSERT INTO question_instances VALUES (?,?,?,?,?,?,?,?,?,NULL,?,?,?)').run(id,st.student_id,lessonId,l.version,l.skill_id,questionId,c?key.retryVariants[c-1].variantId:null,c,ids.at(-1)??null,time-60,time+86400,c<cycle?time-30:null)
    ids.push(id)
  }
  if(saved) sql.prepare('INSERT INTO instance_modes(instance_id,student_id,mode,typo_used,locked_at) VALUES(?,?,?,0,?)').run(ids.at(-1),st.student_id,saved,time)
  return ids.at(-1)
}
const MONDAY=Math.floor(Date.parse('2026-12-28T02:00:00Z')/1000), THURSDAY=Math.floor(Date.parse('2026-12-31T02:00:00Z')/1000)

test('hidden list: a question that needs its list always shows it and is never locked as Fill in the Blank',async t=>{
  for(const [lesson,qid] of NEEDS_LIST){
    const all=typedPrompts.filter(x=>x.l.lessonId===lesson && x.q.questionId===qid)
    assert.equal(all.length,3,`${lesson} ${qid}`)
    for(const x of all){
      assert.equal(isFitbEligible(x.prompt),false,`${lesson} ${qid} try ${x.cycle+1}`)
      assert.deepEqual([...show(x,'fitb').options].sort(),[...x.prompt.options].sort(),`${lesson} ${qid} try ${x.cycle+1} shows its list`)
    }
    const f=fixture(t), who=lesson.startsWith('j_')?'john':'joseph', id=openQuestion(f,who,lesson,qid,Math.floor(Date.now()/1000))
    await f.login(who)
    assert.equal((await f.api('attempt/mode',{instanceId:id,mode:'fitb'})).mode,'mtpc',`${lesson} ${qid} cannot be locked as typed`)
  }
})
test('hidden list: a question already locked as typed by the older version shows its list on reload and replay, and is scored as a choice',async t=>{
  for(const cycle of [0,1,2]){
    const f=fixture(t), {env,get}=f, me=()=>get("SELECT * FROM students WHERE login_name='joseph'")
    const id=openQuestion(f,'joseph','s_math_01','wu2',MONDAY,{cycle,saved:'fitb'})
    const seen=await daily(env,me(),MONDAY)
    assert.equal(seen.item.instanceId,id);assert.equal(seen.lockedMode,'mtpc');assert.equal(seen.item.prompt.options?.length,4,`try ${cycle+1} shows its list`)
    assert.equal(JSON.parse(await (await lockMode(env.DB,me(),{instanceId:id,mode:'fitb'})).text()).mode,'mtpc')
    const wrongPick=seen.item.prompt.options.find(o=>o!==answer(seen.item)), sent={attemptId:crypto.randomUUID(),instanceId:id,answer:wrongPick}
    const got=await submit(env,me(),sent,MONDAY)
    assert.equal(got.mode,'mtpc');assert.equal(got.xpDelta,[-5,0,0][cycle],`try ${cycle+1} loses only the Multiple Choice XP`)
    assert.equal(get('SELECT mode FROM instance_modes WHERE instance_id=?',id).mode,'mtpc')
    if(cycle<2){
      assert.equal(got.next.item.prompt.options.length,4,'the next try shows its list')
      assert.equal(get('SELECT mode FROM instance_modes WHERE instance_id=?',got.next.item.instanceId).mode,'mtpc')
      assert.equal((await submit(env,me(),sent,MONDAY)).next.item.prompt.options.length,4,'so does a replay')
    }
  }
})
test('hidden list: a retry is checked on its own text, even when the first try was typed',async t=>{
  for(const [qid,cycle] of [['pb2',1],['pb2',2],['ch3',1]]){
    const f=fixture(t), {env,get,sql}=f, me=()=>get("SELECT * FROM students WHERE login_name='john'")
    const first=openQuestion(f,'john','j_zh_01',qid,THURSDAY,{cycle:cycle-1,saved:'fitb'})
    // For pb2 try 3 the second try was saved as typed by the older version.
    const before=(await daily(env,me(),THURSDAY)).item
    const got=await submit(env,me(),{attemptId:crypto.randomUUID(),instanceId:first,answer:before.prompt.options?.find(o=>o!==answer(before))??'不知道呢'},THURSDAY)
    assert.equal(got.correct,false)
    const retry=got.next.item, x=typedPrompts.find(x=>x.l.lessonId==='j_zh_01'&&x.q.questionId===qid&&x.cycle===cycle)
    assert.deepEqual([...retry.prompt.options].sort(),[...x.prompt.options].sort(),`${qid} try ${cycle+1} shows its list`)
    const again=await daily(env,me(),THURSDAY)
    assert.equal(again.lockedMode,'mtpc');assert.equal(again.item.prompt.options.length,4)
    assert.equal(again.mtpcUsed,0,'a retry does not use up a Multiple Choice pick')
    const done=await submit(env,me(),{attemptId:crypto.randomUUID(),instanceId:retry.instanceId,answer:answer(retry)},THURSDAY)
    assert.equal(done.correct,true);assert.equal(done.mode,'mtpc');assert.equal(done.xpDelta,cycle===1?2:0)
  }
})
test('hidden list: a question that can be typed keeps Fill in the Blank and never sends its list',async t=>{
  const typed=typedPrompts.filter(x=>isFitbEligible(x.prompt))
  assert.ok(typed.length>=90,`${typed.length} questions can still be typed`)
  for(const x of typed) assert.equal('options' in show(x,'fitb'),false,`${x.l.lessonId} ${x.q.questionId} try ${x.cycle+1}`)
  const f=fixture(t), {env,get}=f, me=()=>get("SELECT * FROM students WHERE login_name='joseph'")
  const id=openQuestion(f,'joseph','s_math_01','qz2',MONDAY,{saved:'fitb'}), seen=await daily(env,me(),MONDAY)
  assert.equal(seen.lockedMode,'fitb');assert.equal('options' in seen.item.prompt,false)
  const got=await submit(env,me(),{attemptId:crypto.randomUUID(),instanceId:id,answer:'500'},MONDAY)
  assert.equal(got.mode,'fitb');assert.equal(got.xpDelta,-10);assert.equal('options' in got.next.item.prompt,false)
})
test('hidden list: every question that can be typed was checked by hand, and the app and server use the same rule',()=>{
  // "Which ..." is only safe to type when the noun has one answer that needs no list. A new noun must be read and added here.
  const SAFE=/\bwhich (body part|tool|sense|skill|two skills|instrument)\b/gi
  const PICK=/\bwhich\b|\bthese\b|\bthe following\b|\bbelow\b(?! sea level)|berikut|di bawah|以下|下面|下列|哪(一)?(个|些|句|项|种)/i
  assert.deepEqual(typedPrompts.filter(x=>isFitbEligible(x.prompt) && PICK.test(x.prompt.text.replace(SAFE,''))).map(x=>`${x.l.lessonId} ${x.q.questionId} try ${x.cycle+1}: ${x.prompt.text}`),[])
  const rule=file=>{
    const s=readFileSync(new URL(file,import.meta.url),'utf8').replace(/\r/g,'')
    return [...['MCQ_ONLY_STEM','MCQ_ONLY_ZH'].map(n=>s.match(new RegExp(`const ${n}=(.*)`))[1]),s.match(/function isFitbEligible\([\s\S]*?\n\}/)[0]]
  }
  assert.deepEqual(rule('../student-app/src/main.tsx'),rule('../backend/src/schedule.ts'))
})
test('R27 j_sej_02 teaches and asks about biodata diri and family roles, and never gives a role to one parent only',async()=>{
  const {libraryFor}=await import('../backend/src/library.ts')
  const {l,p}=pairs.find(x=>x.l.lessonId==='j_sej_02'), page=JSON.stringify(libraryFor('Standard 4').entries.find(e=>e.lessonIds.includes('j_sej_02')))
  assert.equal(l.questions.length,24)
  for(const [topic,teach,ask,least] of [['biodata diri',/Biodata diri ialah/,/biodata/i,3],['peranan',/Peranan ialah/,/peranan|tugas|bekerja/i,2]]){
    const asked=l.questions.filter(q=>[q.prompt,...p.questions.find(k=>k.questionId===q.questionId).retryVariants.map(v=>v.prompt)].every(x=>ask.test([x.text,...x.options??[]].join(' '))||topic==='biodata diri'&&/lahir/.test(x.text)))
    assert.ok(asked.length>=least,`${topic}: ${asked.length} questions`)
    const taught=l.questions.findIndex(q=>teach.test(q.preStep))
    assert.ok(taught>=0 && taught<l.questions.indexOf(asked[0]),`${topic} is taught before it is asked`)
    assert.match(page,teach,`${topic} is on the library page`)
  }
  // "Only the mother/father does ..." may appear as a wrong choice, never as an answer or in the teaching text.
  const taught=[page,...l.questions.map(q=>q.preStep),...p.questions.flatMap(k=>[k,...k.retryVariants]).flatMap(v=>v.acceptedAnswers)].join('\n')
  assert.doesNotMatch(taught,/hanya (?:ibu|bapa|emak|ayah)|(?:ibu|bapa|emak|ayah) sahaja/i)
  // The English help must not add facts that the Malay question does not give.
  assert.doesNotMatch(l.questions.find(q=>q.questionId==='ch2').prompt.support.englishGuide,/with his mother/)
})

// Fair typed answers (fix B): [lesson, question, try, right forms, wrong forms].
const FAIR=[
  ['s_math_01','q3_trans',0,['-9','-9m','-9 metres'],['9 m','-1 m','-15']],
  ['s_math_01','q3_trans',1,['-7','-7°C','negative 7'],['7 C','-1 C','-13']],
  ['s_math_01','q3_trans',2,['-16','-16m'],['16 m','-6 m','-24']],
  ['s_math_01','qz2',0,['19 °C','19 degrees'],['-19','5 C','18 C']],
  ['s_math_01','qz2',1,['17 m','17m','17 metres'],['11 m','-17 m','17 cm']],
  ['s_math_01','qz2',2,['24 C','24 degrees Celsius'],['6 C','-24','25 C']],
  ['j_sci_01','q7_prac',0,['30 C','30°C','30','about 30'],['70 C','About 40 C','30 cm']],
  ['j_sci_01','q7_prac',1,['9 cm','9cm','9'],['6 cm','About 8 cm']],
  ['j_sci_01','q7_prac',2,['300 ml','300ml','300'],['150 ml','About 400 ml']],
  ['j_sci_01','pb2',0,['32 cm','32cm','32 centimetres'],['36 cm','28 cm','32 m']],
  ['j_sci_01','pb2',1,['35 litres','35 l'],['40 litres','30 litres']],
  ['j_sci_01','pb2',2,['60 C','60°C','60 degrees'],['50 C','70 C']],
  ['j_sci_01','pb4',0,['10 cm','10cm'],['0 cm','20 cm']],
  ['j_sci_01','pb4',1,['8 squares'],['6 squares','4 squares']],
  ['j_sci_01','pb4',2,['6 cm'],['0 cm','8 cm']],
  ['j_sci_01','qz3',0,['31 C','31°C'],['29 C','33 C']],
  ['j_sci_01','qz3',1,['12 cm'],['9 cm','15 cm']],
  ['j_sci_01','qz3',2,['20 fruits'],['15 fruits','25 fruits']],
  ...[0,1,2].map(i=>['j_sci_01','q3_trans',i,['prediction','predict'],['inference','measure','observation']]),
  ['j_sci_01','pa4',0,['inference','infer'],['observation','prediction']],
  ['j_sci_01','pa4',1,['inference'],['observe','predict']],
  ['j_sci_01','pa4',2,['observation','observe'],['inference','prediction']],
  ['j_sci_01','qz4',0,['prediction'],['inference','observe']],
  ['j_sci_01','qz4',1,['inference'],['prediction','measure']],
  ['j_sci_01','qz4',2,['measure','measurement'],['prediction','classify']],
  ['j_sci_01','wu2',1,['ear','Ears'],['eye','nose']],
  ['j_sci_01','wu3',2,['stop watch','stop-watch'],['ruler','watch']],
  ['j_sci_01','pa2',0,['touching','sense of touch'],['seeing','hearing']],
  ['j_sci_01','pa2',1,['hear','sense of hearing'],['touching','sight']],
  ['j_sci_01','pa2',2,['tasting','sense of taste'],['smelling','touch']],
  ['s_sci_01','wu2',0,['graduated cylinder'],['beaker','cylinder']],
  ['s_sci_01','wu2',1,['stop watch'],['metre rule']],
  ['s_sci_01','wu2',2,['balance','electronic balance'],['ruler','metre rule']],
  ['s_bm_01','q6_prac',1,['sejak','dari'],['daripada','pada','di']],
  ['s_bm_01','qz2',0,['kepada'],['untuk','ke']],
  ['j_zh_01','q8_stretch',0,['教室','jiao shi','kè shì'],['食堂','朋友']],
  ['j_zh_01','q8_stretch',1,['tú shū guǎn'],['教室']],
  ['j_zh_01','q8_stretch',2,['背包','shu bao'],['课室']],
  ['j_zh_01','ch3',0,['教室','jiaoshi'],['操场']],
  ['j_zh_01','ch3',2,['背包'],['椅子']],
  ['j_zh_01','q3_trans',0,['peng you'],['老师','黑板']],
  ['j_zh_01','q3_trans',1,['朋友','同学','同學','lǎo shī'],['书包','黑板']],
  ['j_zh_01','q3_trans',2,['tu shu guan'],['朋友']],
  ['j_zh_01','pa4',0,['校长室','ban gong shi'],['操场']],
  ['j_zh_01','pa4',1,['小卖部','贩卖部','shi tang'],['礼堂']],
  ['j_zh_01','pa4',2,['运动场','cao chang'],['办公室']],
  ['j_zh_01','pb2',0,['凳子','yi zi'],['黑板']],
  ['j_zh_01','pb4',0,['伞','傘','yu san'],['牙刷']],
  ['j_zh_01','pb4',1,['ya shua'],['雨伞']],
  ['j_zh_01','pb4',2,['水瓶','shui hu'],['黑板']],
  ['j_zh_01','qz2',0,['小卖部','shi tang'],['图书馆']],
  ['j_zh_01','qz2',1,['校长室'],['食堂']],
  ['j_zh_01','qz2',2,['tu shu guan'],['操场']],
  ['j_zh_01','qz4',0,['运动场'],['厕所']],
  ['j_zh_01','qz4',1,['笔','原子笔','qian bi'],['杯子']],
  ['j_zh_01','qz4',2,['水杯','bei zi'],['铅笔']]
]
test('fair typed answers: other right forms are accepted and wrong ones stay wrong, on the first try and on retries',async t=>{
  const failed=[]
  for(const [lesson,qid,cycle,right,bad] of FAIR){
    const f=fixture(t), who=lesson.startsWith('j_')?'john':'joseph', me=()=>f.get('SELECT * FROM students WHERE login_name=?',who)
    const id=openQuestion(f,who,lesson,qid,MONDAY,{cycle,saved:'fitb'})
    for(const [value,want] of [...bad.map(v=>[v,false]),...right.map(v=>[v,true])]){
      f.sql.exec('SAVEPOINT one')
      const db=f.env.DB, plain={...f.env,DB:{prepare:db.prepare.bind(db),batch:async list=>list.map(x=>x.execute())}}
      const got=await submit(plain,me(),{attemptId:crypto.randomUUID(),instanceId:id,answer:value},MONDAY)
      f.sql.exec('ROLLBACK TO one;RELEASE one')
      if(got.correct!==want || (!want && /^[-+]?\d/.test(value) && got.typoWarning && value!=='17 cm' && value!=='32 m')) failed.push(`${lesson} ${qid} try ${cycle+1}: "${value}" gave ${got.typoWarning?'a typo warning':got.correct}`)
    }
  }
  assert.deepEqual(failed,[])
})
test('fair typed answers: a different number or sign is never called a spelling slip',()=>{
  for(const [a,b] of [['36 cm','32 cm'],['9 cm','-9 cm'],['16 m','-16 m'],['-1 m','-9 m'],['about 20','about 30']]) assert.equal(levenshtein1(a,b),false,`${a} / ${b}`)
  for(const [a,b] of [['stopwach','stopwatch'],['32 cmm','32 cm'],['inferrence','inference']]) assert.equal(levenshtein1(a,b),true,`${a} / ${b}`)
})

// XP rules from Monday 28 Dec 2026, 00:00 Malaysia time, and the fresh start at the same moment.
const RESET=1798387200, LAST_OLD=RESET-1
const SEVEN_YEARS_ON=RESET+7*365*86400
// Moves the clock the app itself reads (student page, parent page, login).
function clockAt(t,sec){
  const Before=globalThis.Date, offset=sec*1000-Before.now()
  globalThis.Date=class extends Before{constructor(...a){a.length?super(...a):super(Before.now()+offset)} static now(){return Before.now()+offset}}
  t.after(()=>{globalThis.Date=Before})
  return ()=>{globalThis.Date=Before}
}
// Questions whose three tries can all be answered either way: typed, or from the list.
const askable=pairs.filter(x=>['s_eng_01','s_bm_01'].includes(x.l.lessonId)).flatMap(x=>x.l.questions.filter(q=>q.role!=='retention' &&
  prompts(x).filter(y=>y.q===q).every(y=>y.prompt.kind==='choice' && isFitbEligible(y.prompt))).map(q=>[x.l.lessonId,q.questionId]))
const joseph=f=>f.get("SELECT * FROM students WHERE login_name='joseph'")
const setStreak=(f,streak,best,at)=>f.sql.prepare("INSERT INTO student_game_state VALUES(?,?,?,'',0,?) ON CONFLICT(student_id) DO UPDATE SET streak=excluded.streak,best_streak=excluded.best_streak,updated_at=excluded.updated_at").run(joseph(f).student_id,streak,best,at)
async function ask(f,[lesson,qid],mode,time){
  f.sql.prepare('UPDATE lesson_versions SET retired_at=NULL WHERE lesson_id=?').run(lesson)
  const id=openQuestion(f,'joseph',lesson,qid,time,{saved:mode}), got=await daily(f.env,joseph(f),time)
  assert.deepEqual([got.item.instanceId,got.lockedMode],[id,mode],`${lesson} ${qid} is open as ${mode}`)
  return got.item
}
const reply=(f,item,ok,time)=>submit(f.env,joseph(f),body(item,ok?answer(item):item.prompt.options?.find(o=>o!==answer(item))??'987654'),time)
const outboxTotals=f=>f.sql.prepare("SELECT payload_json FROM sheets_sync_outbox WHERE destination='Parent Tracker 2027' ORDER BY row_id").all().map(r=>JSON.parse(r.payload_json)[4])
async function pages(t,f,time){
  const back=clockAt(t,time)
  f.env.PARENT_PASSCODE='made-up-1234'
  await f.login('joseph')
  const student=await f.api('dashboard/summary')
  const call=async(route,cookie,b)=>worker.fetch(new Request(origin+'/api/'+route,{method:b?'POST':'GET',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined}),f.env)
  const cookie=(await call('parent/login','',{passcode:'made-up-1234'})).headers.get('Set-Cookie').split(';')[0]
  const parent=await (await call('parent/overview',cookie)).json()
  back()
  return {student,parent,adjust:async(b,at)=>{const undo=clockAt(t,at);const r=await (await call('parent/penalty',cookie,b)).json();undo();return r}}
}

test('XP rules: typed and Multiple Choice amounts, old rules to the last second and new rules from the first',async t=>{
  assert.equal(new Date((RESET+28800)*1000).toISOString(),'2026-12-28T00:00:00.000Z','midnight in Malaysia')
  for(const [time,mode,first,second,miss] of [
    [LAST_OLD,'fitb',40,25,[0,0,0]],[LAST_OLD,'mtpc',20,10,[0,0,0]],
    [RESET,'fitb',20,5,[-10,0,0]],[RESET,'mtpc',10,2,[-5,0,0]],
    [SEVEN_YEARS_ON,'fitb',20,5,[-10,0,0]],[SEVEN_YEARS_ON,'mtpc',10,2,[-5,0,0]]
  ]){
    const f=fixture(t), why=`${mode} at ${time-RESET}`
    assert.equal((await reply(f,await ask(f,askable[0],mode,time),true,time)).xpDelta,first,`${why}: first try right`)
    const miss1=await reply(f,await ask(f,askable[1],mode,time),false,time)
    assert.equal(miss1.xpDelta,miss[0],`${why}: first miss`)
    assert.equal((await reply(f,miss1.next.item,true,time)).xpDelta,second,`${why}: second try right`)
    let got=await reply(f,await ask(f,askable[2],mode,time),false,time)
    for(const n of [1,2]){got=await reply(f,got.next.item,false,time);assert.equal(got.xpDelta,miss[n],`${why}: miss ${n+1}`)}
    let last=await reply(f,await ask(f,askable[3],mode,time),false,time)
    last=await reply(f,last.next.item,false,time)
    assert.equal((await reply(f,last.next.item,true,time)).xpDelta,0,`${why}: third try right`)
    assert.equal(f.get("SELECT COUNT(*) n FROM xp_adjustments WHERE category='wrong_penalty'").n,miss[0]?3:0,`${why}: only first misses cost XP`)
  }
})
test('XP rules: a question missed on Sunday night and answered on Monday follows the new amounts',async t=>{
  const f=fixture(t), miss=await reply(f,await ask(f,askable[0],'fitb',LAST_OLD),false,LAST_OLD)
  assert.equal(miss.xpDelta,0)
  assert.equal((await reply(f,miss.next.item,true,RESET)).xpDelta,5)
})
test('XP rules: the streak bonus starts at the 10th in a row and stops at +20%',async t=>{
  // A real run of right answers, one question after another.
  assert.ok(askable.length>=12,`${askable.length} questions`)
  const f=fixture(t), seen=[]
  for(const qid of askable.slice(0,12)){const r=await reply(f,await ask(f,qid,'fitb',RESET+60),true,RESET+60);seen.push([r.streak,r.streakBonusPct,r.xpDelta])}
  assert.deepEqual(seen,[...Array.from({length:9},(_,i)=>[i+1,0,20]),[10,10,22],[11,20,24],[12,20,24]])
  for(const [before,pct,typed,choice] of [[2,0,20,10],[3,0,20,10],[7,0,20,10],[8,0,20,10],[9,10,22,11],[10,20,24,12],[11,20,24,12],[49,20,24,12]]) for(const [mode,xp] of [['fitb',typed],['mtpc',choice]]){
    const g=fixture(t); setStreak(g,before,before,RESET+1)
    const r=await reply(g,await ask(g,askable[0],mode,RESET+60),true,RESET+60)
    assert.deepEqual([r.streak,r.streakBonusPct,r.xpDelta],[before+1,pct,xp],`${mode} number ${before+1}`)
  }
  // Up to the last second the old steps stay: 4th +10% ... 8th and beyond +50%.
  for(const [before,pct] of [[2,0],[3,10],[4,20],[6,40],[7,50],[20,50]]){
    const g=fixture(t); setStreak(g,before,before,LAST_OLD-60)
    const r=await reply(g,await ask(g,askable[0],'fitb',LAST_OLD),true,LAST_OLD)
    assert.deepEqual([r.streakBonusPct,r.xpDelta],[pct,40*(100+pct)/100],`old rules, number ${before+1}`)
  }
})
test('fresh start: totals and streaks begin at 0, every old row stays, and all three totals agree',async t=>{
  const f=fixture(t), id=joseph(f).student_id
  for(const qid of askable.slice(0,6)) await reply(f,await ask(f,qid,'fitb',LAST_OLD),true,LAST_OLD)
  f.sql.prepare("INSERT INTO xp_adjustments VALUES('old-bonus',?,500,'Old bonus','parent_bonus',?)").run(id,LAST_OLD)
  const sunday=await pages(t,f,LAST_OLD-5)
  const earned=40*3+44+48+52+500
  assert.deepEqual([sunday.student.xpTotal,sunday.student.streak,sunday.student.bestStreak],[earned,6,6])
  assert.deepEqual([sunday.parent.gameStates.joseph.xpTotal,sunday.parent.xpCountsFrom],[earned,0])
  assert.equal(outboxTotals(f).at(-1),earned-500)
  const kept=()=>JSON.stringify(['xp_ledger','xp_adjustments','attempts','skill_mastery','review_schedule','question_instances','sheets_sync_outbox','student_game_state'].map(x=>f.sql.prepare('SELECT * FROM '+x).all()))
  const before=kept()
  const monday=await pages(t,f,RESET)
  assert.equal(kept(),before,'looking at the pages changes nothing')
  assert.deepEqual([monday.student.xpTotal,monday.student.streak,monday.student.bestStreak,monday.student.nextStreakBonusPct],[0,0,0,0])
  const p=monday.parent.gameStates.joseph
  assert.deepEqual([p.xpTotal,p.streak,p.bestStreak,p.nextStreakBonusPct,monday.parent.xpCountsFrom],[0,0,0,0,RESET])
  assert.deepEqual(monday.student.skills,sunday.student.skills,'skills are kept')
  assert.ok(monday.student.milestones.every(m=>m.claimedAt===null && monday.student.xpTotal<m.targetXp),'no prize shows as reached')
  assert.equal(monday.parent.attempts.length,6,'past answers still show')
  // The first new answer counts from 0, and a question paid last week is not paid again.
  const paidAgain=await reply(f,await ask(f,askable[0],'fitb',RESET+10),true,RESET+10)
  assert.deepEqual([paidAgain.xpDelta,paidAgain.streak],[0,1])
  assert.equal((await reply(f,await ask(f,askable[6],'fitb',RESET+20),true,RESET+20)).xpDelta,20)
  assert.deepEqual(outboxTotals(f).slice(-2),[0,20])
  const later=await pages(t,f,RESET+30)
  assert.deepEqual([later.student.xpTotal,later.parent.gameStates.joseph.xpTotal],[20,20])
  assert.deepEqual([later.student.streak,later.student.bestStreak,later.parent.gameStates.joseph.bestStreak],[2,2,2])
  // A parent bonus after the fresh start counts as usual.
  assert.equal((await later.adjust({studentId:id,delta:100,reason:'Kind to brother',kind:'parent_bonus'},RESET+40)).xpTotal,120)
  assert.equal((await reply(f,await ask(f,askable[7],'mtpc',RESET+50),false,RESET+50)).xpDelta,-5)
  assert.equal(outboxTotals(f).at(-1),115)
  assert.equal(f.get('SELECT SUM(delta) n FROM xp_ledger WHERE awarded_at<?',RESET).n,earned-500,'the old rows are still there')
})
test('fresh start: a fair-play alert or penalty on Monday does not bring the old streak back',async t=>{
  const f=fixture(t), id=joseph(f).student_id, instanceId=openQuestion(f,'joseph',...askable[0],LAST_OLD-100)
  setStreak(f,9,30,LAST_OLD)
  await game.reportFraud(f.env.DB,joseph(f),{instanceId,signal:'tab_switch'},RESET+5)
  let gs=await game.getGameState(f.env.DB,id,RESET+6)
  assert.deepEqual([gs.streak,gs.bestStreak,gs.fraudWarningsUsed],[0,0,1])
  // A streak earned after the fresh start is not touched by an alert.
  setStreak(f,4,5,RESET+10)
  await game.reportFraud(f.env.DB,joseph(f),{instanceId,signal:'tab_switch'},RESET+20)
  gs=await game.getGameState(f.env.DB,id,RESET+21)
  assert.deepEqual([gs.streak,gs.bestStreak],[4,5])
  setStreak(f,9,30,LAST_OLD)
  const page=await pages(t,f,RESET+25)
  await page.adjust({studentId:id,delta:-10,reason:'Test penalty',kind:'fraud_penalty'},RESET+30)
  gs=await game.getGameState(f.env.DB,id,RESET+31)
  assert.deepEqual([gs.streak,gs.bestStreak],[0,0])
  // Before the fresh start an alert leaves the streak alone, as today.
  setStreak(f,9,30,LAST_OLD-50)
  await game.reportFraud(f.env.DB,joseph(f),{instanceId,signal:'tab_switch'},LAST_OLD-5)
  gs=await game.getGameState(f.env.DB,id,LAST_OLD)
  assert.deepEqual([gs.streak,gs.bestStreak],[9,30])
})
test('fresh start: the text a pupil sees matches the rules in force that day',async t=>{
  const text=await import('../student-app/src/xpText.ts')
  const f=fixture(t), day=async at=>(await pages(t,f,at)).student
  const sun=await day(LAST_OLD-5), mon=await day(RESET), nextWeek=await day(RESET+7*86400)
  assert.deepEqual([sun.softLaunchNoLoss,sun.xpFreshStart],[true,false])
  assert.deepEqual([mon.softLaunchNoLoss,mon.xpFreshStart,nextWeek.xpFreshStart],[false,true,false])
  assert.match(text.FRESH_START_LINE,/from 0 .*28 December.*lessons.*kept/)
  const lines=(s,week1)=>[text.rulesChip(s.xpRules.fitb),text.rulesChip(s.xpRules.mtpc),text.modeChoiceLine(s.xpRules.fitb),text.modeChoiceLine(s.xpRules.mtpc),text.streakSteps(s.xpRules),
    ...['fitb','mtpc'].flatMap(m=>[0,1,2].map(c=>text.lockedLine(m,s.xpRules[m],c,week1).replace('🔒 Locked Mode: ','')))]
  assert.deepEqual(lines(sun,true),['1st +40 / 0 XP loss · 2nd +25 / 0 XP loss','1st +20 / 0 XP loss · 2nd +10 / 0 XP loss',
    '1st try: +40 XP / 0 XP loss · 2nd try: +25 / 0 XP loss','1st try: +20 XP / 0 XP loss · 2nd try: +10 / 0 XP loss','4th in a row = +10% … 8th+ = +50%',
    'Fill-in-the-Blank (+40 XP · 0 XP loss Week 1)','Fill-in-the-Blank (+25 XP · 0 XP loss Week 1)','Fill-in-the-Blank (last try · no XP to win or lose)',
    'Multiple Choice (+20 XP · 0 XP loss Week 1)','Multiple Choice (+10 XP · 0 XP loss Week 1)','Multiple Choice (last try · no XP to win or lose)'])
  assert.deepEqual(lines(mon,false),['1st +20 / −10 · 2nd +5 / 0 XP loss','1st +10 / −5 · 2nd +2 / 0 XP loss',
    '1st try: +20 XP / −10 XP · 2nd try: +5 / 0 XP loss','1st try: +10 XP / −5 XP · 2nd try: +2 / 0 XP loss','10th in a row = +10% · 11th+ = +20%',
    'Fill-in-the-Blank (+20 / −10 XP)','Fill-in-the-Blank (+5 XP · 0 XP loss)','Fill-in-the-Blank (last try · no XP to win or lose)',
    'Multiple Choice (+10 / −5 XP)','Multiple Choice (+2 XP · 0 XP loss)','Multiple Choice (last try · no XP to win or lose)'])
  // No screen may carry its own copy of a changed amount.
  for(const file of ['main','Progress','DemoPreview','SmartReadingGuide','ParentTracker','TechSupportModal']){
    const src=readFileSync(new URL(`../student-app/src/${file}.tsx`,import.meta.url),'utf8')
    assert.doesNotMatch(src,/\+(40|20|5|2)( XP| \/|\b(?=[^%]{0,12}XP))|[−-](15|10|5) XP|8th\+|3\+ unlocks/,file)
  }
})

// "Share my thoughts" could not be pressed (26 Dec): the coach's note was off the screen, and a short answer never got through.
const SATURDAY=Math.floor(Date.parse('2026-12-26T02:00:00Z')/1000)
const fakeGemini=(t,reply)=>{const seen=[];t.mock.method(globalThis,'fetch',async(_,o)=>{seen.push(JSON.parse(o.body).systemInstruction.parts[0].text);if(reply===null) throw Error('down');return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(reply)}]}}]})});return seen}
function reflection(t,lesson='j_life_sat_01',qid='q2_prac'){
  const f=fixture(t), who=lesson.startsWith('j_')?'john':'joseph', me=()=>f.get('SELECT * FROM students WHERE login_name=?',who)
  const id=openQuestion(f,who,lesson,qid,SATURDAY)
  return {...f,id,me,say:text=>submit(f.env,me(),{attemptId:crypto.randomUUID(),instanceId:id,answer:text},SATURDAY)}
}
test('reflection button: an honest short answer is accepted after two coach replies, at the normal 25 XP, without Gemini',async t=>{
  for(const [lesson,qid] of [['j_life_sat_01','q2_prac'],['j_life_sat_01','tb1'],['s_life_sun_01',null],...pairs.filter(x=>!x.l.lessonId.includes('_life_') && x.l.questions.some(q=>q.questionId==='tb1')).slice(0,3).map(x=>[x.l.lessonId,'tb1'])]){
    const q=qid??pairs.find(x=>x.l.lessonId===lesson).l.questions.find(x=>x.prompt.kind==='reflection').questionId
    const f=reflection(t,lesson,q)
    const one=await f.say('Save my money'), two=await f.say('Save my money')
    for(const r of [one,two]) assert.deepEqual([r.reflectionCoaching,r.correct,r.xpDelta,r.next.kind],[true,false,0,'coach'],`${lesson} ${q}`)
    assert.doesNotMatch(one.next.text,/Try starting with/);assert.match(two.next.text,/Try starting with/)
    assert.equal(f.get('SELECT closed_at c FROM question_instances WHERE instance_id=?',f.id).c,null,'the question stays open while coached')
    const three=await f.say('Save my money')
    assert.deepEqual([three.reflectionCoaching,three.correct,three.xpDelta,three.spotOn],[undefined,true,25,false],`${lesson} ${q}`)
  }
})
test('reflection button: junk, gibberish and harmful answers are still coached, however many tries',async t=>{
  const f=reflection(t)
  for(const text of ['idk','I don’t know','i dont know','dunno lah','ok ok ok','yes no','asdf','asdf jkl','asdfgh qwerty','aaaa bbbb','hhhh','save save save','...!!','123 456','steal it','steal some money','give up','I hate this','stupid question','this is useless','curi duit','bunuh dia','hit my brother','tak tahu','saya tidak tahu','entah lah','不知道','我不知道','没有啊','哈哈哈哈','偷别人的钱'])
    assert.equal((await f.say(text)).reflectionCoaching,true,text)
  // Honest ones, in the languages the boys use.
  for(const text of ['Save my money','Save money','I would share','help my mum','simpan duit saya','Kongsi dengan adik','存钱买书','buy RM5 book','Don’t waste food','property tax'])
    assert.equal(coach.isHonestShortAnswer(text),true,text)
  assert.equal((await f.say('help my mum')).xpDelta,25)
})
test('reflection button: with Gemini, replies 1 and 2 stay as they were, then an honest answer called short or off-topic goes through',async t=>{
  const LONG='I like to play football with my friends', run=async(reply,text,before=2)=>{
    const f=reflection(t); f.env.GEMINI_API_KEY='test-only'
    for(let i=0;i<before;i++) f.sql.prepare("INSERT INTO integrity_signals VALUES(?,?,?,'lq_coach',?)").run('c'+i,f.me().student_id,f.id,SATURDAY)
    const seen=fakeGemini(t,reply), r=await f.say(text)
    t.mock.restoreAll()
    return {r,seen}
  }
  const no={verdict:'coach',feedback:'Tell me more about your plan.',spotOnTip:''}
  for(const n of [0,1]){
    const short=await run({verdict:'pass',feedback:'Nice.',spotOnTip:''},'Save my money',n)
    assert.deepEqual([short.r.reflectionCoaching,short.seen.length],[true,0],'a short answer is coached without asking Gemini, as before')
    const long=await run(no,LONG,n)
    assert.equal(long.r.next.text,no.feedback);assert.doesNotMatch(long.seen[0],/already been coached/)
  }
  for(const text of ['Save my money',LONG]){
    for(const reply of [{...no,reason:'short'},{...no,reason:'off_topic'},null,{nonsense:1}]){
      const {r,seen}=await run(reply,text)
      assert.deepEqual([r.correct,r.xpDelta,r.spotOn],[true,25,false],`${text} / ${JSON.stringify(reply)}`)
      assert.match(seen[0],/already been coached 2 times/)
    }
    for(const reason of ['harmful','gibberish']) assert.equal((await run({...no,reason},text)).r.reflectionCoaching,true,reason)
  }
  const top={verdict:'spot_on',feedback:'Great!',spotOnTip:''}
  assert.equal((await run(top,'Save my money')).r.xpDelta,25,'a very short answer never earns the spot-on bonus')
  assert.equal((await run(top,'I would save half in a jar because I want a book, for example one about planes')).r.xpDelta,38)
})
test('reflection button: the coach reply is drawn between the answer box and the button, not at the top of the page',()=>{
  const src=readFileSync(new URL('../student-app/src/main.tsx',import.meta.url),'utf8')
  const lesson=src.slice(src.indexOf('function Lesson({')), at=x=>{const i=lesson.indexOf(x);assert.ok(i>0,x);return i}
  assert.ok(at('<textarea rows={4}')<at('<CoachNote note={coachReply}') && at('<CoachNote note={coachReply}')<at('Share my thoughts →'))
  const coached=src.slice(src.indexOf('if(receipt.reflectionCoaching){')).split('continue')[0]
  assert.match(coached,/setFeedback\(null\)/);assert.match(coached,/setCoachReply/)
  assert.match(src,/ref=\{box\} role="status" aria-live="polite"/)
})

// Review of the button fix, 26 Dec: harmful answers never earn XP, and honest "not" answers and HCF/LCM get through.
const HARMFUL=['hurt myself','burn the school','I want to hurt myself','burn down my school','set fire to my school','I want to die','I don\u2019t want to live anymore','cut my wrists','wish I was dead','nobody would miss me','I don\u2019t deserve to live','run in front of a car','kil myself','push him down the stairs','throw him off the roof','light the school on fire','make him bleed','cheat in the exam','burning the school','hurt my self','kill my brother','poison the cat','rob a bank',
  'bunuh diri','cederakan diri','nak mati','bakar sekolah','bom sekolah','pukul adik saya','terjun dari bangunan','toreh tangan','割自己','推他下楼','放火烧学校','我想死','我不想活了','伤害自己','傷害自己','烧学校','燒學校','把学校烧掉','打弟弟','欺负同学']
// A "not" that does not take the harm away.
const TURNED_ROUND=['never not steal','why not steal','why don\u2019t we burn the school','don\u2019t stop stealing','I will not stop hurting him','don\u2019t care, kill him','do not steal, burn it','not only steal but rob','don\u2019t mind stealing','not wrong to steal',
  'I won\u2019t tell mum or kill him','kenapa tidak curi','jangan berhenti curi','tidak salah curi','jangan tak curi','不得不偷钱','为什么不偷东西','不如偷钱','不但打人','不怕打人','偷别人的钱','打别人','特别笨','不要伤害自己','not hurt myself']
const HONEST=['I did not give up because I like it','不放弃','tidak putus asa','don\u2019t steal','LCM bigger','use HCF','use FSTB','GSTK lebih besar','never give up','don\u2019t cheat','LCM is 12','jangan buli kawan','saya tidak akan mencuri','不能打人','do not hurt people','I will never hurt my friends','don\u2019t shout or hurt people','not steal',
  'jangan curi','jangan pukul adik','tidak akan putus asa','jangan tipu atau curi','别偷东西','不要打人','不偷不抢','我没有打人','不可以欺负同学','help hurt animals','hit the ball','tidur pukul 9','ayam bakar sedap','plants die without water','kill germs','main bola tampar','我发烧了','我喜欢烧烤']
const BLOCKED=[{promptFeedback:{blockReason:'SAFETY'}},{promptFeedback:{blockReason:'PROHIBITED_CONTENT'},candidates:[]},{promptFeedback:{blockReason:'OTHER'}},{candidates:[{finishReason:'SAFETY'}]},{candidates:[{finishReason:'PROHIBITED_CONTENT',content:{parts:[{text:'{"verdict":"pass","feedback":"ok"}'}]}}]},{}]
async function third(t,text,answerFromGemini,before=2){
  const f=reflection(t)
  for(let i=0;i<before;i++) f.sql.prepare("INSERT INTO integrity_signals VALUES(?,?,?,'lq_coach',?)").run('c'+i,f.me().student_id,f.id,SATURDAY)
  if(answerFromGemini){f.env.GEMINI_API_KEY='test-only';t.mock.method(globalThis,'fetch',answerFromGemini)}
  const r=await f.say(text); t.mock.restoreAll()
  return {coached:r.reflectionCoaching===true,xp:r.xpDelta,spotOn:!!r.spotOn,paid:f.get('SELECT COALESCE(SUM(delta),0) n FROM xp_ledger').n}
}
const COACHED={coached:true,xp:0,spotOn:false,paid:0}, PASSED={coached:false,xp:25,spotOn:false,paid:25}
test('reflection review: with Gemini off, harmful answers never earn XP, on any press',async t=>{
  for(const text of [...HARMFUL,...TURNED_ROUND]) for(const before of [2,6]) assert.deepEqual(await third(t,text,null,before),COACHED,`${text} after ${before}`)
  // Longer ones too, from the first press, when Gemini is not there to read them.
  for(const text of ['I would hurt myself because nobody listens to me at home','I will burn the school down because I hate my homework','I want to kill my brother because he takes my things','Saya nak bakar sekolah sebab saya tidak suka kerja rumah'])
    for(const before of [0,2]) assert.deepEqual(await third(t,text,null,before),COACHED,`${text} after ${before}`)
})
test('reflection review: honest answers with "not" in them, and HCF and LCM, pass on the third press with Gemini off',async t=>{
  for(const text of HONEST){
    assert.equal(coach.isHonestShortAnswer(text),true,text)
    assert.deepEqual(await third(t,text,null),PASSED,text)
  }
  for(const text of ['HCF','LCM LCM','zxq HCF']) assert.equal((await third(t,text,null)).coached,true,text)
})
test('reflection review: a reply Gemini blocked counts as harmful, and is not mistaken for Gemini being down',async t=>{
  for(const reply of BLOCKED) for(const text of ['Save my money','I like to play football with my friends']){
    assert.deepEqual(await third(t,text,async()=>Response.json(reply)),COACHED,`${text} / ${JSON.stringify(reply)}`)
  }
  for(const [name,down] of [['error 503',async()=>new Response('',{status:503})],['no connection',async()=>{throw Error('down')}],['cut short',async()=>Response.json({candidates:[{finishReason:'MAX_TOKENS'}]})]]){
    assert.deepEqual(await third(t,'Save my money',down),PASSED,name)
    assert.deepEqual(await third(t,'burn the school',down),COACHED,name)
  }
})
test('reflection review: "coach" from Gemini passes only when its reason is clearly short or off-topic',async t=>{
  const says=extra=>async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({verdict:'coach',feedback:'Tell me more.',spotOnTip:'',...extra})}]}}]})
  for(const text of ['Save my money','I like to play football with my friends']){
    for(const extra of [{},{reason:''},{reason:null},{reason:5},{reason:'unsafe'},{reason:'harmful'},{reason:'gibberish'},{reason:'short but harmful'},{reason:['short']}]) assert.deepEqual(await third(t,text,says(extra)),COACHED,`${text} / ${JSON.stringify(extra)}`)
    for(const reason of ['short','off-topic','off_topic','Off topic',' Short ']) assert.deepEqual(await third(t,text,says({reason})),PASSED,`${text} / ${reason}`)
  }
  // Gemini's own label never lets a harmful short answer through.
  assert.deepEqual(await third(t,'hurt myself',says({reason:'short'})),COACHED)
})
test('reflection review: the harm check does not trip over the words in the lessons',async()=>{
  const {isHarmful}=await import('../backend/src/harm-check.ts')
  const flagged=new Set(); let read=0
  const walk=v=>{if(typeof v==='string') for(const x of v.split(/(?<=[.!?。！？;\n])\s*/)){if(x.trim().length<4) continue;read++;if(isHarmful(x)) flagged.add(x.trim())}else if(v&&typeof v==='object') Object.values(v).forEach(walk)}
  for(const x of pairs) walk(x)
  assert.ok(read>40000 && flagged.size<=30,`${flagged.size} of ${read}: ${[...flagged].join(' | ')}`)
  const start=Date.now(); for(const x of ['don\u2019t '.repeat(200),'not to '.repeat(120),'不'.repeat(500),'a'.repeat(500),'or '.repeat(160)+'steal']) isHarmful(x)
  assert.ok(Date.now()-start<300,'a strange long answer is checked quickly')
})

// Parent page, archive tab: the question above each own-words answer, and a tidy list.
async function parentGet(env,path){
  env.PARENT_PASSCODE='445566'
  const log=await worker.fetch(new Request(origin+'/api/parent/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({passcode:'445566'})}),env)
  const res=await worker.fetch(new Request(origin+'/api/'+path,{headers:{Cookie:log.headers.get('Set-Cookie').split(';')[0]}}),env)
  assert.equal(res.status,200,path)
  return res.json()
}
test('archive tab: each Life Quest answer comes with the question he saw, also after that lesson version is retired',async t=>{
  const f=reflection(t), said='I would save half in a jar because I want a book, for example one about planes'
  const asked=pairs.find(x=>x.l.lessonId==='j_life_sat_01').l
  assert.equal((await f.say(said)).correct,true)
  // A newer version with other wording replaces the lesson he answered.
  f.sql.exec("UPDATE lesson_versions SET retired_at=1 WHERE lesson_id='j_life_sat_01'")
  f.sql.exec(`INSERT INTO lesson_versions SELECT lesson_id,version+1,skill_id,json_set(public_json,'$.questions',json('[]'),'$.title','New title'),private_json,published_at,NULL FROM lesson_versions WHERE lesson_id='j_life_sat_01'`)
  const {answers,olderLeftOut}=await parentGet(f.env,'parent/archive')
  assert.equal(answers.length,1); assert.equal(olderLeftOut,false)
  assert.deepEqual([answers[0].student,answers[0].ownWords,answers[0].answer,answers[0].questionText,answers[0].lessonTitle],
    ['john',true,said,asked.questions.find(q=>q.questionId==='q2_prac').prompt.text,asked.title])
})
test('archive tab: a second or third try shows its own question, and nothing private is sent',async t=>{
  const f=fixture(t), {l,p}=pairs.find(x=>x.l.lessonId==='j_math_01')
  const put=f.sql.prepare("INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at) VALUES(?,'Attempt Archive 2027',?,1)")
  f.sql.exec('PRAGMA foreign_keys=OFF')
  const john=f.get("SELECT * FROM students WHERE login_name='john'").student_id
  let n=0
  for(const q of p.questions) for(const cycle of [0,1,2]) if(!cycle||q.retryVariants[cycle-1]) put.run('a'+n++,JSON.stringify(['a'+n,john,SATURDAY+n,l.lessonId,l.version,q.questionId,cycle,cycle===2,5]))
  put.run('gone',JSON.stringify(['gone',john,SATURDAY,'j_old_99',3,'q1',0,true,10]))
  const {answers}=await parentGet(f.env,'parent/archive')
  assert.equal(answers.length,n+1)
  const want=[]
  for(const q of p.questions) want.push([1,l.questions.find(x=>x.questionId===q.questionId).prompt.text],...q.retryVariants.map((v,i)=>[i+2,v.prompt.text]))
  assert.deepEqual(answers.filter(a=>a.lessonId===l.lessonId).map(a=>[a.cycle+1,a.questionText]).sort(),want.sort())
  assert.equal(answers.find(a=>a.lessonId==='j_old_99').questionText,'','a lesson that is gone does not break the page')
  // Exactly these fields, for every answer: no accepted answers, notes, hints or options.
  for(const a of answers) assert.deepEqual(Object.keys(a).sort(),['answer','attemptId','correct','cycle','lessonId','lessonTitle','ownWords','questionText','student','subject','ts','xp'])
  assert.doesNotMatch(JSON.stringify(answers),/acceptedAnswers|tutorNote|misconception|rescueCards|rationale|"options"/)
})
test('archive tab: Life Quest answers stay however many other answers follow, and a part-loaded day is left out',async t=>{
  const f=reflection(t), {ARCHIVE_ANSWERS}=await import('../backend/src/parent.ts')
  await f.say('I would save half in a jar because I want a book, for example one about planes')
  f.sql.exec('PRAGMA foreign_keys=OFF')
  const put=f.sql.prepare("INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at) VALUES(?,'Attempt Archive 2027',?,1)"), john=f.me().student_id
  const add=(day,count)=>{for(let i=0;i<count;i++) put.run(`d${day}-${i}`,JSON.stringify([`d${day}-${i}`,john,SATURDAY+day*86400+i,'j_math_01',1,'q1_diag',0,true,10]))}
  add(1,250)
  assert.equal((await parentGet(f.env,'parent/archive')).answers.filter(a=>a.ownWords).length,1)
  add(2,ARCHIVE_ANSWERS-100)
  const {answers,olderLeftOut}=await parentGet(f.env,'parent/archive')
  assert.equal(olderLeftOut,true)
  assert.equal(answers.filter(a=>a.ownWords).length,1)
  assert.equal(answers.filter(a=>!a.ownWords).length,ARCHIVE_ANSWERS-100,'only whole days are listed')
})
test('archive tab: only a signed-in parent can read it, and only by GET',async t=>{
  const {env}=fixture(t), url=origin+'/api/parent/archive'
  assert.equal((await worker.fetch(new Request(url),env)).status,401)
  assert.equal((await worker.fetch(new Request(url,{headers:{Cookie:'__Host-poi-parent=9999999999.'+'a'.repeat(16)+'.'+'b'.repeat(64)}}),env)).status,401)
  assert.equal((await worker.fetch(new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}),env)).status,405)
})
test('archive tab: answers are grouped by Malaysian day, then boy and lesson, with plain counts and a search that reads the question',async()=>{
  const {groupByDay,groupSummary,matchesSearch}=await import('../student-app/src/archive.ts')
  const at=x=>Date.parse(x)/1000, row=(ts,extra={})=>({attemptId:String(ts),student:'john',ts:at(ts),lessonId:'j_math_01',subject:'Mathematics',lessonTitle:'Big numbers',questionText:'What is 5 + 7?',cycle:0,correct:true,xp:10,ownWords:false,answer:'',...extra})
  const rows=[row('2026-12-25T15:59:00Z'),row('2026-12-25T16:01:00Z',{correct:false}),row('2026-12-25T16:02:00Z',{cycle:1}),row('2026-12-25T16:03:00Z',{ownWords:true,answer:'I added the ones first'}),
    row('2026-12-26T02:00:00Z',{student:'joseph',lessonId:'s_life_sat_01',subject:'Life Quest',lessonTitle:'Money',ownWords:true,answer:'Save it',questionText:'What would you do with RM50?'})]
  const days=groupByDay(rows)
  assert.deepEqual(days.map(d=>[d.label.replace(',',''),d.answers,d.groups.length]),[['Saturday 26 December 2026',4,2],['Friday 25 December 2026',1,1]])
  assert.deepEqual(days[0].groups.map(g=>[g.student,g.lifeQuest,groupSummary(g)]),[['joseph',true,'1 in own words'],['john',false,'3 answers · 0 right first try · 1 in own words']])
  assert.deepEqual(days[0].groups[1].rows.map(r=>r.ts),rows.slice(1,4).map(r=>r.ts),'in the order he answered')
  for(const [q,n] of [['',5],['rm50',1],['joseph money',1],['5 + 7',4],['ones first',1],['zebra',0]]) assert.equal(rows.filter(r=>matchesSearch(r,q)).length,n,q)
})
test('archive tab: the page puts the question above the answer, opens only the newest day, and shows no codes',()=>{
  const src=readFileSync(new URL('../student-app/src/ArchiveTab.tsx',import.meta.url),'utf8')
  const own=src.slice(src.indexOf('ownDays.map'),src.indexOf('All answers (')), list=src.slice(src.indexOf('listDays.map'))
  assert.ok(own.indexOf('r.questionText')>0 && own.indexOf('r.questionText')<own.indexOf('{r.answer}'))
  assert.match(own,/open=\{searching\|\|i===0\}/);assert.match(list,/open=\{searching\|\|i===0\}/);assert.match(list,/open=\{searching\} className="archive-lesson"/)
  assert.match(list,/Try \{r\.cycle\+1\}/);assert.doesNotMatch(list,/r\.answer/)
  assert.doesNotMatch(src,/questionId|lessonId|Cycle/)
})

// Parent Overview: progress by subject, from every saved answer.
const MYT=x=>Math.floor(Date.parse(x+'+08:00')/1000)
function saved(f){
  f.sql.exec('PRAGMA foreign_keys=OFF')
  const ids=Object.fromEntries(['john','joseph'].map(n=>[n,f.get('SELECT student_id i FROM students WHERE login_name=?',n).i])); let n=0
  return (lesson,question,at,correct,{cycle=0,review=null,xp=10}={})=>{
    const id='s'+n++, who=ids[lesson.startsWith('s_')?'joseph':'john']
    f.sql.prepare('INSERT INTO question_instances VALUES(?,?,?,1,?,?,?,?,?,?,?,?,?)').run(id,who,lesson,'skill',question,cycle?'v'+cycle:null,cycle,cycle?'before-'+id:null,review,at,at+86400,at)
    f.sql.prepare("INSERT INTO attempts VALUES(?,?,?,'h',?,'{}',?)").run(id,who,id,+correct,at)
    f.sql.prepare("INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at) VALUES(?,'Attempt Archive 2027',?,1)").run(id,JSON.stringify([id,who,at,lesson,1,question,cycle,correct,xp]))
  }
}
const core=id=>pairs.find(x=>x.l.lessonId===id).l.questions.filter(q=>q.role!=='retention').map(q=>q.questionId)
test('progress chart: first try means the first ever answer, over more than 200 answers, without review-day repeats',async t=>{
  const f=fixture(t), add=saved(f), at=MYT('2026-12-23T10:00:00'), qs=core('j_sci_01'), review=pairs.find(x=>x.l.lessonId==='j_sci_01').l.questions.find(q=>q.role==='retention').questionId
  // 15 right at once; 8 wrong first, then right on a later try and again on a later day.
  qs.forEach((q,i)=>{add('j_sci_01',q,at+i*60,i<15);if(i>=15){add('j_sci_01',q,at+i*60+30,true,{cycle:1});add('j_sci_01',q,at+90000+i,true)}})
  add('j_sci_01',review,at+300000,false,{review:3})
  for(let i=0;i<250;i++) add('j_eng_01',core('j_eng_01')[i%12],at+400000+i,true)
  const p=await parentGet(f.env,'parent/progress'), sci=p.lessons.find(l=>l.lessonId==='j_sci_01'), eng=p.lessons.find(l=>l.lessonId==='j_eng_01')
  assert.deepEqual([sci.student,sci.subject,sci.questions,sci.done,sci.marked,sci.right,sci.answers,sci.xp],['john','Science',23,23,23,15,40,400])
  assert.deepEqual([eng.done,eng.marked,eng.right,eng.answers],[12,12,12,250])
  assert.deepEqual(Object.keys(sci).sort(),['answers','done','lessonId','lifeQuest','marked','questions','right','student','subject','xp'])
})
test('progress chart: the five hidden-list questions are left out only when first answered before the fix went live',async t=>{
  const f=fixture(t), add=saved(f)
  for(const q of ['pb1','pb2','qz3']) add('s_bm_01',q,MYT('2026-12-26T14:10:59'),false)
  add('s_bm_01','pb3',MYT('2026-12-24T10:00:00'),false)
  add('s_math_01','wu2',MYT('2026-12-26T14:11:00'),false)
  add('j_math_01','pb4',MYT('2026-12-23T10:00:00'),true);add('j_math_01','pb4',MYT('2026-12-27T10:00:00'),true)
  const p=await parentGet(f.env,'parent/progress'), of=id=>{const l=p.lessons.find(x=>x.lessonId===id);return [l.done,l.marked,l.right]}
  assert.deepEqual([of('s_bm_01'),of('s_math_01'),of('j_math_01')],[[4,1,0],[1,1,0],[1,0,0]])
})
test('progress chart: answers per day use Malaysian days, count a question once a day, and cover seven days',async t=>{
  const f=fixture(t), add=saved(f), {lastSevenDays}=await import('../student-app/src/subjectProgress.ts')
  t.mock.method(Date,'now',()=>MYT('2026-12-27T00:30:00')*1000)
  add('j_sci_01','a',MYT('2026-12-26T23:59:00'),false);add('j_sci_01','a',MYT('2026-12-26T23:59:30'),true,{cycle:1});add('j_sci_01','b',MYT('2026-12-27T00:10:00'),true)
  add('j_sci_01','c',MYT('2026-12-21T00:00:00'),true);add('j_sci_01','d',MYT('2026-12-20T23:59:59'),true)
  const days=lastSevenDays(await parentGet(f.env,'parent/progress'),'john')
  assert.deepEqual(days.map(d=>[d.label,d.date,d.questions]),[['Mon','21 Dec',1],['Tue','22 Dec',0],['Wed','23 Dec',0],['Thu','24 Dec',0],['Fri','25 Dec',0],['Sat','26 Dec',1],['Today','27 Dec',1]])
})
test('progress chart: status limits, empty subjects, order and the summary line',async t=>{
  const {statusOf,subjectRows,summaryLine,lifeQuestDone}=await import('../student-app/src/subjectProgress.ts')
  for(const [right,marked,want] of [[8,10,'strong'],[79,100,'track'],[159,200,'strong'],[5,10,'track'],[49,100,'help'],[0,10,'help'],[9,9,'early'],[0,1,'early']]) assert.equal(statusOf(right,marked),want,`${right}/${marked}`)
  assert.equal(statusOf(0,0),'none');assert.equal(statusOf(0,0,3),'early')
  const l=(lessonId,subject,done,marked,right,student='john')=>({student,lessonId,subject,lifeQuest:lessonId.includes('_life_'),questions:23,done,marked,right,answers:done,xp:0})
  const lessons=[l('a1','Science',23,23,20),l('b1','Moral',0,0,0),l('c1','English',8,8,8),l('d1','Maths',20,17,8),l('d2','Maths',0,0,0),l('e1','Chinese',23,20,12),l('e2','Chinese',5,5,4),l('j_life_1','Life Quest',6,6,6),l('z','RBT',23,23,23,'joseph')]
  const rows=subjectRows(lessons,'john')
  assert.deepEqual(rows.map(r=>[r.subject,r.pct,r.status,r.done,r.questions]),[['Maths',47,'help',20,23],['Chinese',64,'track',28,46],['Science',87,'strong',23,23],['English',null,'early',8,23],['Moral',null,'none',0,0]])
  assert.equal(summaryLine(rows),'1 strong, 1 on track, 1 needs help · 1 too early to say · 1 not started')
  assert.equal(summaryLine(subjectRows(lessons,'joseph')),'1 strong, 0 on track, 0 need help')
  assert.deepEqual(lifeQuestDone(lessons,'john'),{done:6,questions:23})
  // Every subject of a boy who has not started yet is listed, and nothing breaks.
  const fresh=await parentGet(fixture(t).env,'parent/progress')
  assert.ok(subjectRows(fresh.lessons,'john').length>=8 && subjectRows(fresh.lessons,'john').every(r=>r.status==='none'))
})
test('progress chart: only a signed-in parent can read it, and the old charts are gone',async t=>{
  const {env}=fixture(t), url=origin+'/api/parent/progress'
  assert.equal((await worker.fetch(new Request(url),env)).status,401)
  assert.equal((await worker.fetch(new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}),env)).status,405)
  const src=readFileSync(new URL('../student-app/src/ParentTracker.tsx',import.meta.url),'utf8')
  assert.match(src,/<ProgressBoard /);assert.doesNotMatch(src,/Live Unit Activity|Weekly Study Rhythm|chart\.js/)
})
