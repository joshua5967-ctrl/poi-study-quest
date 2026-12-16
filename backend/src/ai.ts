import {fail,json,now,shape,stmt} from './core.ts'
import type {Env,Row,Student} from './core.ts'

const MODEL='gemini-3.5-flash-lite'
const ENDPOINT=`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`

async function callGeminiJson<T>(env:Env,prompt:string,maxOutputTokens=320):Promise<T|null>{
  if(!env.GEMINI_API_KEY) return null
  try{
    const r=await fetch(ENDPOINT,{
      method:'POST',
      headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},
      body:JSON.stringify({
        contents:[{parts:[{text:prompt}]}],
        generationConfig:{responseMimeType:'application/json',temperature:0.3,maxOutputTokens}
      }),
      signal:AbortSignal.timeout(8000)
    })
    if(!r.ok) return null
    const data=await r.json() as Row
    const text=data?.candidates?.[0]?.content?.parts?.[0]?.text
    if(typeof text!=='string' || !text.trim()) return null
    return JSON.parse(text) as T
  }catch{
    return null
  }
}

export type LifeQuestResult={
  verdict:'coach'|'pass'|'spot_on'
  feedback:string
  spotOnTip:string
}

function localLifeQuestFallback(answer:string,attempt:number):LifeQuestResult{
  const clean=answer.trim().toLowerCase()
  const words=clean.split(/\s+/).filter(Boolean)
  const junk=/^(idk|dunno|don't know|dont know|nothing|none|boring|whatever|no idea|ok|okay|yes|no|asdf+|qwerty+|test|hi|hello|\.+)$/.test(clean)
  const negative=/\b(give up|waste all|steal|don't care|dont care|hate this|stupid|useless)\b/.test(clean) && words.length<12
  if(junk || negative || words.length<4 || clean.length<16){
    const starter=attempt>=1?' Try starting with: "I would choose ___ because ___."':''
    return {
      verdict:'coach',
      feedback:`Let’s think a bit deeper on this topic! Tell me what you would actually do and why.${starter}`,
      spotOnTip:'Add a clear reason ("because...") and one real-life example to earn +50% Spot-On XP!'
    }
  }
  const hasReason=/\b(because|so that|since|if |when |then |first|next|save|plan|help|share|learn)\b/.test(clean)
  if(hasReason && words.length>=12 && clean.length>=65){
    return {
      verdict:'spot_on',
      feedback:'Awesome thoughtful reflection with clear reasoning and real detail!',
      spotOnTip:''
    }
  }
  return {
    verdict:'pass',
    feedback:'Good honest thought! You stayed on topic and shared your view.',
    spotOnTip:'Next time, explain WHY and add one concrete example or next step to earn the +50% Spot-On Bonus (+38 XP)!'
  }
}

export async function coachLifeQuest(env:Env,args:{
  yearLevel:string,question:string,clarification?:string,answer:string,coachingAttempt:number
}):Promise<LifeQuestResult>{
  const ageNote=args.yearLevel==='Standard 4'?'10-year-old (Standard 4, simple warm language)':'13-year-old (Tingkatan 1, encouraging mature language)'
  const scaffoldNote=args.coachingAttempt>=1?'Because this is coaching nudge #2+, include a gentle sentence starter like "I would ___ because ___." so the student is not stuck.':''
  const prompt=`You are a warm Malaysian family tutor coaching a ${ageNote} on a Weekend Life Quest open-ended reflection.
Question: ${args.question}
${args.clarification?`Simpler explanation: ${args.clarification}`:''}
Student answer: "${args.answer}"

Evaluate honestly into one of 3 verdicts:
- "coach": The answer is junk/gibberish, too short/low-effort (e.g. "idk", "nothing"), completely off-topic, OR negative/cynical/harmful without constructive reflection. Do NOT scold; ask 1 warm Socratic coaching question to guide them to rethink and try again. ${scaffoldNote}
- "pass": The answer is genuinely relevant to the topic and gives an honest personal thought or reason (worthy of +25 XP). Also write a 1-sentence "spotOnTip" telling them what to add next time to earn the +50% Spot-On Bonus (+38 XP).
- "spot_on": The answer directly addresses the topic, clearly explains WHY, AND includes a concrete example, trade-off, or practical next step (worthy of +38 XP, +50% bonus!).

Return strict JSON only: {"verdict":"coach"|"pass"|"spot_on","feedback":"1-2 short warm sentences","spotOnTip":"1 short sentence tip for next time (empty string if spot_on)"}`

  const ai=await callGeminiJson<LifeQuestResult>(env,prompt,260)
  if(ai && (ai.verdict==='coach' || ai.verdict==='pass' || ai.verdict==='spot_on') && typeof ai.feedback==='string' && ai.feedback.trim()){
    return {
      verdict:ai.verdict,
      feedback:ai.feedback.trim().slice(0,320),
      spotOnTip:typeof ai.spotOnTip==='string'?ai.spotOnTip.trim().slice(0,220):''
    }
  }
  return localLifeQuestFallback(args.answer,args.coachingAttempt)
}

export async function checkFitbEquivalence(env:Env,args:{
  yearLevel:string,subject:string,language:string,question:string,acceptedAnswers:string[],studentAnswer:string
}):Promise<boolean>{
  if(!env.GEMINI_API_KEY || args.studentAnswer.trim().length<2) return false
  const prompt=`You are a strict Malaysian ${args.yearLevel} (${args.subject}) exam marker checking a Fill-in-the-Blank answer.
Question: ${args.question}
Accepted official answers: ${JSON.stringify(args.acceptedAnswers.slice(0,6))}
Student typed: "${args.studentAnswer}"

Is the student's answer mathematically or semantically equivalent to an accepted official answer (e.g. "0.5" = "1/2", "RM5" = "RM 5.00", equivalent BM/English wording with the exact same correct concept)?
Be strict: wrong numbers, wrong concepts, or guesses must be false.
Return strict JSON only: {"equivalent":true|false}`
  const ai=await callGeminiJson<{equivalent:boolean}>(env,prompt,60)
  return ai?.equivalent===true
}

export async function coachWrongAnswer(env:Env,args:{
  yearLevel:string,subject:string,language:string,question:string,studentAnswer:string,defaultHint:string
}):Promise<string>{
  if(!env.GEMINI_API_KEY) return args.defaultHint
  const prompt=`You are a supportive Malaysian tutor for a ${args.yearLevel} student (${args.subject}, language: ${args.language}).
Question: ${args.question}
The student's 1st try was: "${args.studentAnswer}" (incorrect).
Standard hint: ${args.defaultHint}

Write a short, friendly 1-2 sentence coaching hint explaining what to rethink about their specific attempt before Try 2.
CRITICAL RULE: NEVER reveal, state, or directly give away the correct answer!
Return strict JSON only: {"hint":"1-2 short sentences"}`
  const ai=await callGeminiJson<{hint:string}>(env,prompt,180)
  if(ai && typeof ai.hint==='string' && ai.hint.trim().length>=8) return ai.hint.trim().slice(0,280)
  return args.defaultHint
}

export async function tutorHelp(env:Env,s:Student,b:Row,t=now()){
  shape(b,'instanceId kind')
  const {instanceId,kind}=b
  if(typeof instanceId!=='string' || (kind!=='simpler' && kind!=='example')) fail(400,'INVALID_REQUEST')
  const row=await stmt(env.DB,`SELECT i.instance_id,i.lesson_id,i.question_id,i.closed_at,v.public_json
    FROM question_instances i JOIN lesson_versions v USING(lesson_id,version)
    WHERE i.instance_id=? AND i.student_id=?`,instanceId,s.student_id).first<Row>()
  if(!row || row.closed_at!==null) fail(404,'NOT_FOUND')

  const usedRow=await stmt(env.DB,
    "SELECT COUNT(*) AS n FROM integrity_signals WHERE student_id=? AND instance_id=? AND signal_code LIKE 'help:%'",
    s.student_id,instanceId).first<Row>()
  const used=Number(usedRow?.n)||0
  if(used>=2){
    return json({
      helpText:'You have used both Gemini Tutor hints for this question — give your best try now! You can do this!',
      kind,used,remaining:0,capped:true
    })
  }

  const pub=JSON.parse(String(row.public_json)) as Row
  const q=(pub.questions as Row[]).find(x=>x.questionId===row.question_id)
  if(!q) fail(404,'NOT_FOUND')

  // Strictly pass ONLY public prompt data — NEVER pass private_json or acceptedAnswers.
  const qText=String(q.prompt?.text??'')
  const subject=String(pub.subject??'')
  const lang=String(pub.language??'en')
  const clarification=typeof q.prompt?.clarification==='string'?q.prompt.clarification:''
  const ageNote=s.year_level==='Standard 4'?'10-year-old (Standard 4)':'13-year-old (Tingkatan 1)'

  const task=kind==='simpler'
    ?`Re-explain what this question is asking in very simple, everyday words for a ${ageNote}. Break down any tricky word or concept in 2-3 short sentences.`
    :`Create a DIFFERENT practice example (use completely different numbers or a different scenario, NEVER the exact numbers/answer from the student's question) and show how to solve that example in 2-3 short steps. End with "Now try your question using the same idea!"`

  const prompt=`You are Gemini Tutor helping a Malaysian ${ageNote} student on ${subject} (language: ${lang}).
Question: ${qText}
${clarification?`Context: ${clarification}`:''}
Task: ${task}
CRITICAL SAFETY RULE: NEVER reveal, solve, or hint at the exact final answer to the student's question. If language is "zh", keep it friendly with simple Chinese + Pinyin/English support.
Return strict JSON only: {"helpText":"2-4 short clear sentences"}`

  const ai=await callGeminiJson<{helpText:string}>(env,prompt,280)
  const fallback=kind==='simpler'
    ?(clarification || `Read the key clue in the question carefully and think step by step about what ${subject} rule applies here.`)
    :`Try breaking the problem into one small step at a time using a simpler number or everyday example first, then apply the same method to your question.`
  const helpText=(ai && typeof ai.helpText==='string' && ai.helpText.trim().length>=8)?ai.helpText.trim().slice(0,500):fallback

  await stmt(env.DB,'INSERT INTO integrity_signals VALUES(?,?,?,?,?)',
    'hlp-'+crypto.randomUUID(),s.student_id,instanceId,'help:'+kind,t).run()

  return json({helpText,kind,used:used+1,remaining:Math.max(0,2-(used+1)),capped:false})
}
