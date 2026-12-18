import {useState} from 'react'
import {getReviewedCard} from '../../backend/src/reading-examples'
import type {ReadingCard} from '../../backend/src/reading-examples'

export type {ReadingCard}

export function splitReadingChunks(text:string):string[]{
  const clean=text.trim()
  if(!clean) return []
  const bySentence=clean.split(/(?<=[.!?。！？;；])\s+|(?:\s*[→—]\s*)/).map(s=>s.trim()).filter(Boolean)
  if(bySentence.length>=2) return bySentence.slice(0,4)
  const byHinge=clean.split(/\s+(?=(?:because|so that|therefore|which means|then|when|if|kerana|supaya|menyebabkan|sehingga|lalu)\b)/i).map(s=>s.trim()).filter(Boolean)
  if(byHinge.length>=2) return byHinge.slice(0,4)
  return [clean]
}

export function SmartReadingGuide({lessonId,isStd4,lessonTitle,language,text,onRequestExample,isDemo}:{
  lessonId:string,
  isStd4:boolean,
  lessonTitle:string,
  language:string,
  text:string,
  onRequestExample?:(count:number)=>Promise<ReadingCard>,
  isDemo?:boolean
}){
  const [open,setOpen]=useState(false)
  const [examples,setExamples]=useState<ReadingCard[]>(()=>[getReviewedCard(lessonId,isStd4,0,lessonTitle)])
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
        setErr('Could not load another example right now—try pressing again!')
      }finally{
        setBusy(false)
      }
    }else{
      const next=getReviewedCard(lessonId,isStd4,count,lessonTitle)
      setExamples(prev=>[...prev,next])
      setCount(c=>c+1)
    }
  }

  return <div className="smart-read-box" lang="en">
    <div className="smart-read-head">
      <div className="smart-read-title">
        🧠 Smart Reading: Read → Picture → Tell
      </div>
      <button type="button" className="smart-ex-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
        {open?'Hide Example':'✨ Show Me an Example'}
      </button>
    </div>

    {open && <div className="smart-ex-drawer">
      <div className="smart-ex-list">
        {examples.map((ex,idx)=><div key={idx} className="smart-ex-card">
          <div className="smart-ex-topic">
            <strong>{ex.topic} · {ex.angle}</strong>
            {ex.source==='gemini' && <span className="tag">✨ Gemini</span>}
          </div>
          <div className="smart-ex-step">
            <div className="smart-ex-step-head">{ex.read.label}</div>
            <div className="smart-ex-step-cue">{ex.read.cue}</div>
            <div className="smart-ex-step-box">{ex.read.example}</div>
          </div>
          <div className="smart-ex-step">
            <div className="smart-ex-step-head">{ex.picture.label}</div>
            <div className="smart-ex-step-cue">{ex.picture.cue}</div>
            <div className="smart-ex-step-box">{ex.picture.example}</div>
          </div>
          <div className="smart-ex-step">
            <div className="smart-ex-step-head">{ex.tell.label}</div>
            <div className="smart-ex-step-cue">{ex.tell.cue}</div>
            <div className="smart-ex-step-box">{ex.tell.example}</div>
          </div>
        </div>)}
      </div>
      {err && <p className="m-0 text-xs text-[#9b1c1c]" role="alert">{err}</p>}
      <div className="smart-ex-actions">
        <button type="button" className="primary" disabled={busy} onClick={()=>void requestAnotherAngle()}>
          {busy?'✨ Writing another simple example…':'✨ Show Another Example (No Limit)'}
        </button>
        {isDemo && <span className="text-xs text-[#4f6f62]">Demo cycles 3 reviewed examples · Live app adds unlimited Gemini angles</span>}
      </div>
    </div>}

    <div className="smart-chunks" lang={language}>
      {splitReadingChunks(text).map((ch,idx)=><div key={idx} className="smart-chunk">
        <span className="smart-chunk-num">{idx+1}</span>
        <span>{ch}</span>
      </div>)}
    </div>
    <p className="smart-cue">
      💡 Read 1 bite, picture it, then close the book and tell it in 1 simple sentence (+10 XP bonus).
    </p>
  </div>
}
