import {equal,fail,now,shape,sign,stmt} from './core.ts'
import type {Env,Row,Student} from './core.ts'
import {guard,issue,item,material,shuffleSeed} from './lessons.ts'
import {norm} from './json.ts'

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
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
    return JSON.parse(old.acknowledged_json)
  }
  const row=await stmt(db,'SELECT i.*,l.public_json,l.private_json,l.retired_at,a.attempt_id FROM question_instances i JOIN lesson_versions l USING(lesson_id,version) LEFT JOIN attempts a USING(instance_id) WHERE i.instance_id=? AND i.student_id=?',instanceId,id).first<Row>()
  if(!row) fail(404,'NOT_FOUND')
  if(row.attempt_id) {
    if(row.attempt_id===attemptId){
      const committed=await stmt(db,'SELECT request_hash,acknowledged_json FROM attempts WHERE attempt_id=? AND student_id=?',attemptId,id).first<Row>()
      if(committed && equal(committed.request_hash,hash)) return JSON.parse(committed.acknowledged_json)
      fail(409,'ATTEMPT_CONFLICT')
    }
    fail(409,'INSTANCE_USED')
  }
  if(row.closed_at!==null || row.expires_at<=t || row.retired_at!==null) fail(410,'INSTANCE_EXPIRED')
  const {rules,base,key,variant}=material(row)
  const {cycle,review_day:review,skill_id:skillId}=row
  const prompt=variant?.prompt??base.prompt, value=norm(answer)
  const isReflection=prompt.kind==='reflection'
  if(!value || [...answer].length>500 || (isReflection && [...value].length<3) || (prompt.kind==='choice' && !prompt.options.some((o:string)=>norm(o)===value))) fail(422,'INVALID_ANSWER')
  if((variant?.variantId??null)!==row.variant_id || (base.role==='retention')!==!!review) fail(410,'INSTANCE_EXPIRED')
  if(review && !cycle){
    const due=await stmt(db,'SELECT * FROM review_schedule WHERE student_id=? AND skill_id=? AND completed_at IS NULL ORDER BY due_at LIMIT 1',id,skillId).first<Row>()
    if(!due || due.day_offset!==review || due.due_at>t) fail(410,'INSTANCE_EXPIRED')
  }
  const correct:boolean=isReflection?true:(variant??key).acceptedAnswers.some((a:string|Row)=>
    (typeof a==='string'?[a]:a.reviewed===true?[a.simplified,a.traditional]:[]).some(x=>norm(x)===value))
  const independent=correct && cycle===0
  const paid=independent && await stmt(db,'SELECT 1 FROM attempts JOIN question_instances USING(instance_id,student_id) WHERE student_id=? AND skill_id=? AND question_id=? AND review_day IS ? AND cycle=0 AND correct=1 LIMIT 1',id,skillId,row.question_id,review).first()
  const xpDelta=independent && !paid?rules.mastery.xpPerIndependentCorrect:0
  const transfer=independent && base.role==='transfer'
  let mastery='learning'
  if(!independent) mastery=review || (!correct && cycle===2)?'needs_review':'guided'
  else if(review) mastery=review===14?'mastered':'retained'
  else if(transfer) mastery='provisional'
  const actions=[guard(db,s,instanceId),stmt(db,'UPDATE question_instances SET closed_at=? WHERE instance_id=?',t,instanceId)]
  let next:Row={kind:'daily'}
  if(!correct && cycle<2){
    const match=(variant?.misconceptions??key.rescueCards).find((c:Row)=>c.match.some((x:string)=>norm(x)===value))
    const card=key.rescueCards.find((c:Row)=>c.misconceptionId===(match?.misconceptionId??'default'))
    const retry=issue(db,id,row,key,t,review,row)
    actions.push(retry.insert)
    next={kind:'retry',item:item(retry.row,card.hint,await shuffleSeed(env.ATTEMPT_SECRET,retry.row.instance_id))}
  } else if(!correct){
    const p=rules.prerequisite
    next=p.lessonId?{kind:'prerequisite',lessonId:p.lessonId,version:p.version}:{kind:'foundation',text:p.foundationCard}
  }
  const receipt={acknowledged:true,attemptId,instanceId,submittedAt:t,correct,xpDelta,skillId,mastery,next,...(isReflection?{reflection:true}:{})}
  actions.push(
    stmt(db,'INSERT INTO attempts VALUES(?,?,?,?,?,?,?)',attemptId,id,instanceId,hash,+correct,JSON.stringify(receipt),t),
    stmt(db,'INSERT INTO xp_ledger VALUES(?,?,?,?)',attemptId,id,xpDelta,t),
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
    stmt(db,"INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at) SELECT ?,'Parent Tracker 2027',json_array(?,?,?,?,(SELECT SUM(delta) FROM xp_ledger WHERE student_id=?),COALESCE((SELECT MIN(due_at) FROM review_schedule WHERE student_id=? AND skill_id=? AND completed_at IS NULL),'')),?",attemptId,id,t,skillId,mastery,id,id,skillId,t),
    stmt(db,"INSERT INTO sheets_sync_outbox(attempt_id,destination,payload_json,available_at) VALUES(?,'Attempt Archive 2027',?,?)",attemptId,JSON.stringify(archiveRow),t)
  )
  await db.batch(actions)
  return receipt
}
