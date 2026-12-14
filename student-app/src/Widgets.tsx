import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {gsap} from 'gsap'
import HanziWriter from 'hanzi-writer'
import type {WidgetReference} from '../animation-widgets/widget-interfaces'
import learn from 'hanzi-writer-data/学.json'
import school from 'hanzi-writer-data/校.json'
import old from 'hanzi-writer-data/老.json'
import teacher from 'hanzi-writer-data/师.json'
import friend from 'hanzi-writer-data/朋.json'
import companion from 'hanzi-writer-data/友.json'
import picture from 'hanzi-writer-data/图.json'
import book from 'hanzi-writer-data/书.json'
import hall from 'hanzi-writer-data/馆.json'

const strokes={学:learn,校:school,老:old,师:teacher,朋:friend,友:companion,图:picture,书:book,馆:hall}
function Trace({char,reduced,pause}:{char:string,reduced:boolean,pause:()=>void}){
  const host=useRef<HTMLDivElement>(null)
  const writer=useRef<HanziWriter|null>(null)
  const [feedback,setFeedback]=useState('')
  const data=strokes[char as keyof typeof strokes]
  useEffect(()=>{
    const el=host.current!
    if(!data) return
    const w=HanziWriter.create(el,char,{width:176,height:176,padding:10,strokeColor:'#155947',
      highlightColor:'#ed773d',drawingColor:'#316fbb',showOutline:true,
      charDataLoader:(_char,onLoad)=>{onLoad(data)}})
    writer.current=w
    setFeedback('')
    return ()=>{w.cancelQuiz();w.pauseAnimation();writer.current=null;el.replaceChildren()}
  },[char,data,reduced])
  return <div className="text-center">
    <div ref={host} className="trace" aria-label={'Trace '+char}/>
    {!data?<p>{char} · Stroke data unavailable</p>:<div className="controls">
      {!reduced && <button onClick={()=>{pause();writer.current?.cancelQuiz();void writer.current?.animateCharacter()}}>Watch strokes</button>}
      <button onClick={()=>{pause();setFeedback('Trace inside the square.');writer.current?.quiz({
        showHintAfterMisses:reduced?Number.MAX_SAFE_INTEGER:2,highlightOnComplete:!reduced,
        onComplete:()=>setFeedback('Complete!'),onCorrectStroke:e=>setFeedback(e.strokesRemaining+' strokes left')
      })}}>Trace {char}</button>
    </div>}
    <p role="status">{feedback}</p>
  </div>
}

function Picture({w,i}:{w:WidgetReference,i:number}){
  if(w.id==='fraction-bars'){
    const {parts,shaded}=w.params
    return <><svg viewBox="0 0 320 82" role="img" aria-label={i+' of '+parts+' shaded'}>
      {Array.from({length:parts},(_,n)=><rect key={n} x={6+n*308/parts} y={10} rx={3} width={308/parts-2} height={62} fill={n<i?'#ed8144':'#fffdf5'} stroke="#155947" strokeWidth="1.5"/>)}
    </svg><b>{i} / {parts} · Shade {shaded} pieces</b></>
  }
  if(w.id==='balance-scale'){
    const {left,right}=w.params
    const a=i?left:0,b=i===2?right:0,angle=Math.max(-16,Math.min(16,(b-a)*2))
    return <svg viewBox="0 0 320 158" role="img" aria-label={a+' versus '+b}>
      <path d="M160 70 L130 147 H190Z" fill="#155947"/>
      <g transform={'rotate('+angle+' 160 70)'}>
        <path d="M53 70H267" stroke="#155947" strokeWidth="7" strokeLinecap="round"/>
        {[a,b].map((value,n)=><g key={n} transform={'translate('+(53+n*214)+' 70) rotate('+(-angle)+')'}>
          <path d="M-38 1Q0 46 38 1Z" fill="#ed8144"/><text y="-9" textAnchor="middle" fontSize="21" fill="#155947">{value}</text>
        </g>)}
      </g><circle cx="160" cy="70" r="7" fill="#efc457"/>
    </svg>
  }
  const steps=w.id==='science-process'?w.params.steps:w.params.segments
  return <><svg viewBox="0 0 320 48" aria-hidden="true">
    <path d="M16 24H304" stroke="#b4cdbe" strokeWidth="4"/>
    {steps.map((_,n)=><circle key={n} cx={16+n*288/Math.max(1,steps.length-1)} cy="24" r={n===i?10:5} fill={n===i?'#ec7334':n<i?'#155947':'#b4cdbe'}/>)}
  </svg><strong>{steps[i]}</strong></>
}

export function Widget({w,reduced}:{w:WidgetReference,reduced:boolean}){
  const [i,setI]=useState(0),[playing,play]=useState(false)
  const last=w.id==='fraction-bars'?w.params.shaded:w.id==='balance-scale'?2:
    w.id==='science-process'?w.params.steps.length-1:w.params.segments.length-1
  const box=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(reduced){play(false);return}
    const anim=gsap.fromTo(box.current!.querySelector('svg'),{y:6,opacity:0.45},{y:0,opacity:1,duration:0.32,ease:'power2.out'})
    return ()=>{anim.revert()}
  },[i,reduced])
  useEffect(()=>{
    if(!playing || reduced || i===last){play(false);return}
    const timer=setTimeout(()=>setI(i+1),1600)
    return ()=>clearTimeout(timer)
  },[playing,i,last,reduced])
  function step(to:number){play(false);setI(Math.max(0,Math.min(last,to)))}
  return <section className="widget" aria-label={w.id}>
    <div ref={box} aria-live="polite"><Picture w={w} i={i}/></div>
    {w.id==='sentence-character-card' && w.params.language==='zh' && <Trace key={w.params.segments[i]} char={w.params.segments[i]} reduced={reduced} pause={()=>play(false)}/>}
    <div className="controls">
      <button disabled={!i} onClick={()=>step(i-1)} aria-label="Previous step">←</button>
      {!reduced && <button disabled={i===last} onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button>}
      <button onClick={()=>{setI(0);play(!reduced && last>0)}}>{reduced?'Reset':'Replay'}</button>
      <button disabled={i===last} onClick={()=>step(i+1)} aria-label="Next step">→</button>
    </div>
  </section>
}
