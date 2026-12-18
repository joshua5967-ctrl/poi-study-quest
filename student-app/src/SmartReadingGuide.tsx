import {useState} from 'react'

export type ReadingExampleData={
  topic:string,
  step1Label:string,step1:string,
  step2Label:string,step2:string,
  step3Label:string,step3:string,
  source?:'gemini'|'guide',
  angle?:string
}

export function splitReadingChunks(text:string):string[]{
  const clean=text.trim()
  if(!clean) return []
  const bySentence=clean.split(/(?<=[.!?。！？;；])\s+|(?:\s*[→—]\s*)/).map(s=>s.trim()).filter(Boolean)
  if(bySentence.length>=2) return bySentence.slice(0,4)
  const byHinge=clean.split(/\s+(?=(?:because|so that|therefore|which means|then|when|if|kerana|supaya|menyebabkan|sehingga|lalu)\b)/i).map(s=>s.trim()).filter(Boolean)
  if(byHinge.length>=2) return byHinge.slice(0,4)
  return [clean]
}

const ANGLE_NAMES=['Everyday Life','Game / Sports','Mental Picture','Money / Snacks','Spot the Mistake','What-If Twist']

function buildTopicCard(isStd4:boolean,lessonTitle:string,text:string,angleIdx:number):ReadingExampleData{
  const angle=ANGLE_NAMES[angleIdx%ANGLE_NAMES.length]
  const chunks=splitReadingChunks(text)
  const bite=chunks[0]||text.trim()||lessonTitle
  if(isStd4){
    const step2=[
      `Picture "${lessonTitle}" at home or school — turn "${bite}" into a tiny 3-second cartoon in your head.`,
      `Picture "${lessonTitle}" like a game rule before a match: remember "${bite}" so you know your next move!`,
      `Close your eyes and draw a simple mental picture for "${lessonTitle}" using just 2 objects.`,
      `Imagine showing "${lessonTitle}" using snacks, toys, or coins on your table so you can see "${bite}".`,
      `Imagine a friend got "${lessonTitle}" backwards — what simple clue in "${bite}" fixes their mistake?`,
      `Imagine changing one small word or number in "${lessonTitle}" — what changes right away?`
    ]
    return {
      topic:`${lessonTitle} · Angle: ${angle}`,
      angle,
      step1Label:'👀 1. How to Read',
      step1:`Read just this 1 small bite of today’s topic: "${bite}"`,
      step2Label:'🎨 2. How to Picture',
      step2:step2[angleIdx%step2.length],
      step3Label:'🗣️ 3. How to Tell (Book Closed)',
      step3:`Close the book and tell a friend in 1 simple sentence: what is the main idea of "${lessonTitle}"?`
    }
  }
  const step2=[
    `Link today’s rule from "${lessonTitle}" to real life: Cause → Rule ("${bite}") → Result.`,
    `Treat "${lessonTitle}" like a game/tactic rule: Condition → "${bite}" → Outcome.`,
    `Picture "${lessonTitle}" step by step: starting point → apply the rule → final result.`,
    `Connect "${lessonTitle}" to a daily trade-off (time, cost, distance, or score) to see why "${bite}" must work.`,
    `Spot the common trap in "${lessonTitle}": what breaks if someone ignores "${bite}"?`,
    `Test "${lessonTitle}" with a What-If: change one condition in "${bite}" and trace what shifts.`
  ]
  return {
    topic:`${lessonTitle} · Angle: ${angle}`,
    angle,
    step1Label:'❓ 1. How to Question',
    step1:`Focus on today’s topic: Why or how does "${lessonTitle}" work?`,
    step2Label:'🔗 2. How to Chain (Cause → Rule → Result)',
    step2:step2[angleIdx%step2.length],
    step3Label:'🔄 3. How to What-If & Tell (Book Closed)',
    step3:`Close the notes and explain "${lessonTitle}" in 1–2 own sentences — including what shifts if one condition changes.`
  }
}

export function SmartReadingGuide({isStd4,lessonTitle,language,text,onRequestExample,isDemo}:{
  isStd4:boolean,
  lessonTitle:string,
  language:string,
  text:string,
  onRequestExample?:(count:number)=>Promise<ReadingExampleData>,
  isDemo?:boolean
}){
  const [open,setOpen]=useState(false)
  const [examples,setExamples]=useState<ReadingExampleData[]>(()=>[buildTopicCard(isStd4,lessonTitle,text,0)])
  const [busy,setBusy]=useState(false)
  const [err,setErr]=useState('')
  const [count,setCount]=useState(1)

  async function requestAnotherAngle(){
    if(busy) return
    setErr('')
    if(onRequestExample){
      setBusy(true)
      try{
        const next=await onRequestExample(count)
        setExamples(prev=>[...prev,next])
        setCount(c=>c+1)
      }catch{
        setErr('Could not load another angle right now—try pressing again!')
      }finally{
        setBusy(false)
      }
    }else{
      const next=buildTopicCard(isStd4,lessonTitle,text,count)
      setExamples(prev=>[...prev,next])
      setCount(c=>c+1)
    }
  }

  return <div className="smart-read-box" lang="en">
    <div className="smart-read-head">
      <div className="smart-read-title">
        {isStd4?'🧠 Smart Reading Habit: Read → Picture → Tell':'🧠 Smart Reading Habit: Question → Chain → What-If'}
      </div>
      <button type="button" className="smart-ex-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
        {open?'Hide Topic Guide':'✨ Guide Me on This Topic'}
      </button>
    </div>

    {open && <div className="smart-ex-drawer">
      <p className="smart-ex-intro">
        {isStd4
          ?`Every example below stays strictly on "${lessonTitle}" in super-simple words (Standard 3 level). Press the button anytime to see another angle on this same topic!`
          :`Every example below stays strictly on "${lessonTitle}" in clear, plain words. Press the button anytime to explore another angle on this same topic!`}
      </p>
      <div className="smart-ex-list">
        {examples.map((ex,idx)=><div key={idx} className="smart-ex-card">
          <div className="smart-ex-topic">
            <strong>{ex.topic}</strong>
            {ex.source==='gemini' && <span className="tag">✨ Gemini</span>}
          </div>
          <div className="smart-ex-step"><strong>{ex.step1Label}:</strong> {ex.step1}</div>
          <div className="smart-ex-step"><strong>{ex.step2Label}:</strong> {ex.step2}</div>
          <div className="smart-ex-step"><strong>{ex.step3Label}:</strong> {ex.step3}</div>
        </div>)}
      </div>
      {err && <p className="m-0 text-xs text-[#9b1c1c]" role="alert">{err}</p>}
      <div className="smart-ex-actions">
        <button type="button" className="primary" disabled={busy} onClick={()=>void requestAnotherAngle()}>
          {busy?'✨ Gemini is writing another angle on this topic…':'✨ Show Another Angle on This Topic (No Limit)'}
        </button>
        {isDemo && <span className="text-xs text-[#4f6f62]">Demo previews topic-angle cards · Live student app asks Gemini live!</span>}
      </div>
    </div>}

    {!isStd4 && <p className="smart-focus-q"><strong>1. Focus Question:</strong> How or why does <em>{lessonTitle}</em> work?</p>}
    <div className="smart-chunks" lang={language}>
      {splitReadingChunks(text).map((ch,idx)=><div key={idx} className="smart-chunk">
        <span className="smart-chunk-num">{idx+1}</span>
        <span>{ch}</span>
      </div>)}
    </div>
    <p className="smart-cue">
      {isStd4
        ?'💡 Picture this in your head! Before the quiz, you’ll explain this rule in 1 simple sentence (+10 XP bonus).'
        :'💡 Trace the Cause → Rule → Result, and ask: “What if one condition changes?” You’ll explain it in 1–2 own words before the quiz (+10 XP bonus).'}
    </p>
  </div>
}
