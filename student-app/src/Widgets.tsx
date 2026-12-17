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
const ZH_META:Record<string,{pinyin:string,en:string,word:string}>={
  学:{pinyin:'xué',en:'study / learn',word:'学校 (xué xiào = school)'},
  校:{pinyin:'xiào',en:'school',word:'学校 (xué xiào = school)'},
  老:{pinyin:'lǎo',en:'old / respected',word:'老师 (lǎo shī = teacher)'},
  师:{pinyin:'shī',en:'teacher / master',word:'老师 (lǎo shī = teacher)'},
  朋:{pinyin:'péng',en:'friend',word:'朋友 (péng you = friend)'},
  友:{pinyin:'yǒu',en:'companion',word:'朋友 (péng you = friend)'},
  图:{pinyin:'tú',en:'picture / map',word:'图书馆 (tú shū guǎn = library)'},
  书:{pinyin:'shū',en:'book',word:'书包 (shū bāo = schoolbag)'},
  馆:{pinyin:'guǎn',en:'hall / building',word:'图书馆 (tú shū guǎn = library)'}
}
function speakZh(text:string){
  if(typeof window==='undefined' || !('speechSynthesis' in window)) return
  try{
    window.speechSynthesis.cancel()
    const u=new SpeechSynthesisUtterance(text)
    u.lang='zh-CN'
    u.rate=0.82
    window.speechSynthesis.speak(u)
  }catch{}
}
const gcd=(a:number,b:number):number=>{
  let x=Math.abs(Math.trunc(a)),y=Math.abs(Math.trunc(b))
  while(y){const t=x%y;x=y;y=t}
  return x||1
}

function Trace({char,reduced,pause}:{char:string,reduced:boolean,pause:()=>void}){
  const host=useRef<HTMLDivElement>(null)
  const writer=useRef<HanziWriter|null>(null)
  const [feedback,setFeedback]=useState('')
  const data=Object.hasOwn(strokes,char)?strokes[char as keyof typeof strokes]:undefined
  const meta=Object.hasOwn(ZH_META,char)?ZH_META[char]:undefined
  useEffect(()=>{
    const el=host.current!
    if(!data) return
    const w=HanziWriter.create(el,char,{width:180,height:180,padding:10,strokeColor:'#155947',
      highlightColor:'#ed773d',drawingColor:'#316fbb',showOutline:true,
      charDataLoader:(_char,onLoad)=>{onLoad(data)}})
    writer.current=w
    setFeedback('')
    if(!reduced) void w.animateCharacter()
    return ()=>{w.cancelQuiz();w.pauseAnimation();writer.current=null;el.replaceChildren()}
  },[char,data,reduced])
  return <div className="text-center">
    {meta && <div className="zh-card-meta" lang="en">
      <div className="zh-card-head">
        <strong className="text-lg">{char}</strong>
        <span className="tag">{meta.pinyin}</span>
        <span>{meta.en}</span>
        <button type="button" className="lang-btn" onClick={()=>speakZh(char)}>🔊 Hear</button>
      </div>
      <div className="text-xs text-[#4f6f62] mt-1">Common word: <strong>{meta.word}</strong></div>
    </div>}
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

function FractionVisual({parts,shaded,i}:{parts:number,shaded:number,i:number}){
  const safeParts=Math.max(1,Math.min(24,Number.isFinite(parts)?Math.round(parts):1))
  const safeShaded=Math.max(0,Math.min(safeParts,Number.isFinite(shaded)?Math.round(shaded):0))
  const safeI=Math.max(0,Math.min(3,i))
  const g=safeShaded>0?gcd(safeShaded,safeParts):1
  const eq=g>1
  const baseParts=eq?safeParts/g:1, baseShaded=eq?safeShaded/g:1
  const x0=74, w=256, cutX=x0+(safeShaded/safeParts)*w
  const topFilled=eq?baseShaded:1
  const botSplit=safeI>=1?safeParts:baseParts
  const botFilled=safeI>=2?safeShaded:0
  const caption=eq?[
    `Start with ${baseShaded}/${baseParts} — ${baseShaded} of ${baseParts} equal piece${baseParts>1?'s':''} shaded.`,
    `Cut each piece into ${g} smaller equal slices (${safeParts} parts total).`,
    `Shade ${safeShaded} of the ${safeParts} slices — notice it reaches the exact same line!`,
    `${baseShaded}/${baseParts} = ${safeShaded}/${safeParts} (same shaded length, both top & bottom ×${g}).`
  ][safeI]:[
    `1 whole bar before splitting into ${safeParts} equal parts.`,
    `Split the whole into ${safeParts} equal parts (each part is 1/${safeParts}).`,
    `Shade ${safeShaded} parts (${safeShaded}/${safeParts}) — ${safeParts-safeShaded}/${safeParts} remains to make 1 whole.`,
    `${safeShaded}/${safeParts} + ${safeParts-safeShaded}/${safeParts} = ${safeParts}/${safeParts} = 1 whole.`
  ][safeI]
  return <>
    <svg viewBox="0 0 360 176" role="img" aria-label={caption}>
      <text x="12" y="45" fontSize="18" fontWeight="800" fill="#155947">{eq?`${baseShaded}/${baseParts}`:'1 whole'}</text>
      {Array.from({length:baseParts},(_,n)=><rect key={'t'+n} x={x0+n*(w/baseParts)} y={18} rx={6}
        width={Math.max(2,w/baseParts-3)} height={42} fill={n<topFilled?(eq?'#ed8144':'#cfe6d6'):'#fffdf5'} stroke="#155947" strokeWidth="2"/>)}
      {safeI>=1 && <line x1={cutX} y1={12} x2={cutX} y2={140} stroke="#155947" strokeWidth="2.5" strokeDasharray="6 4"/>}
      <text x="12" y="114" fontSize="18" fontWeight="800" fill={safeI>=2?'#c9571e':'#5d7d70'}>{safeI>=2?`${safeShaded}/${safeParts}`:`?/${botSplit}`}</text>
      {Array.from({length:botSplit},(_,n)=><rect key={'b'+n} x={x0+n*(w/botSplit)} y={86} rx={5}
        width={Math.max(2,w/botSplit-2)} height={42} fill={n<botFilled?'#ed8144':(safeI===3 && !eq?'#d7ece3':'#fffdf5')} stroke="#155947" strokeWidth="2"/>)}
      {safeI>=3 && <g>
        <rect x="96" y="142" width="168" height="28" rx="14" fill="#155947"/>
        <text x="180" y="161" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fffdf5">
          {eq?`${baseShaded}/${baseParts} = ${safeShaded}/${safeParts}  (×${g})`:`${safeShaded}/${safeParts} + ${safeParts-safeShaded}/${safeParts} = 1`}
        </text>
      </g>}
    </svg>
    <p className="viz-caption">{caption}</p>
  </>
}

function BalanceVisual({left,right,i}:{left:number,right:number,i:number}){
  const safeLeft=Number.isFinite(left)?left:0
  const safeRight=Number.isFinite(right)?right:0
  const safeI=Math.max(0,Math.min(3,i))
  const add=4
  const a=safeI===0?0:safeI===3?safeLeft+add:safeLeft
  const b=safeI<2?0:safeI===3?safeRight+add:safeRight
  const angle=Math.max(-15,Math.min(15,(b-a)*1.4))
  const balanced=a===b
  const equalPair=safeLeft===safeRight
  const leftLabel=safeI===3?`${safeLeft} + ${add}`:String(a)
  const rightLabel=safeI===3?`${safeRight} + ${add}`:String(b)
  const caption=[
    'Empty scale — both sides start at 0 (level).',
    safeLeft===0?'Left side stays at 0 — both sides are still level (0 = 0).':
      `Add ${safeLeft} to the left side only — the scale tips down (${safeLeft} ≠ 0).`,
    equalPair?`Add ${safeRight} to the right side — now ${safeLeft} = ${safeRight}, perfectly level!`:
      `Add ${safeRight} to the right side — ${safeLeft} ≠ ${safeRight}, so the scale stays tilted.`,
    equalPair?`Add +${add} to BOTH sides (${safeLeft}+${add} = ${safeRight}+${add}) — it stays balanced!`:
      `Add +${add} to BOTH sides (${safeLeft}+${add} ≠ ${safeRight}+${add}) — the tilt stays the same.`
  ][safeI]
  return <>
    <svg viewBox="0 0 360 176" role="img" aria-label={caption}>
      <path d="M180 76 L146 150 H214Z" fill="#155947"/>
      <g transform={`rotate(${angle} 180 76)`}>
        <path d="M62 76H298" stroke="#155947" strokeWidth="7" strokeLinecap="round"/>
        {[{x:62,label:leftLabel,val:a},{x:298,label:rightLabel,val:b}].map((p,n)=>
          <g key={n} transform={`translate(${p.x} 76) rotate(${-angle})`}>
            <path d="M-44 2Q0 48 44 2Z" fill="#ed8144"/>
            {p.val>0 && <rect x="-34" y="-34" width="68" height="30" rx="8" fill="#fffdf5" stroke="#155947" strokeWidth="2"/>}
            <text y="-14" textAnchor="middle" fontSize="16" fontWeight="800" fill="#155947">{p.label}</text>
          </g>)}
      </g>
      <circle cx="180" cy="76" r="8" fill="#efc457"/>
      <rect x="122" y="148" width="116" height="24" rx="12" fill={balanced?'#155947':'#c9571e'}/>
      <text x="180" y="164" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fffdf5">
        {balanced?`${a} = ${b} Balanced`:`${a} ≠ ${b} Tilted`}
      </text>
    </svg>
    <p className="viz-caption">{caption}</p>
  </>
}

function StepIcon({text}:{text?:string}){
  const t=(text??'').toLowerCase()
  if(t.includes('observ')||t.includes('senses')) return <g stroke="#155947" strokeWidth="3" fill="none"><circle cx="28" cy="28" r="13" fill="#fff2cc"/><path d="M38 38L50 50" strokeLinecap="round"/></g>
  if(t.includes('classif')||t.includes('sort')) return <g stroke="#155947" strokeWidth="2.5"><rect x="10" y="14" width="18" height="18" rx="4" fill="#ed8144"/><rect x="34" y="14" width="18" height="18" rx="4" fill="#a9ceb4"/><circle cx="19" cy="46" r="8" fill="#efc457"/><circle cx="43" cy="46" r="8" fill="#5da389"/></g>
  if(t.includes('infer')||t.includes('hypoth')) return <g stroke="#155947" strokeWidth="2.5" fill="none"><path d="M31 12a13 13 0 0 0-8 23v6h16v-6a13 13 0 0 0-8-23Z" fill="#fff2cc"/><path d="M25 46h12M27 51h8" strokeLinecap="round"/></g>
  if(t.includes('predict')||t.includes('conclu')||t.includes('analys')) return <g stroke="#155947" strokeWidth="2.5"><rect x="12" y="34" width="9" height="16" rx="2" fill="#a9ceb4"/><rect x="26" y="24" width="9" height="26" rx="2" fill="#5da389"/><rect x="40" y="14" width="9" height="36" rx="2" fill="#ed8144"/></g>
  if(t.includes('tempat')) return <g stroke="#155947" strokeWidth="2.5"><path d="M31 10c-9 0-15 7-15 15 0 11 15 26 15 26s15-15 15-26c0-8-6-15-15-15Z" fill="#ed8144"/><circle cx="31" cy="25" r="5" fill="#fffdf5"/></g>
  if(t.includes('masa')) return <g stroke="#155947" strokeWidth="2.5" fill="#fff2cc"><circle cx="31" cy="31" r="18"/><path d="M31 20v12l8 5" fill="none" strokeLinecap="round"/></g>
  if(t.includes('arah')) return <g stroke="#155947" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M12 31h36M36 19l12 12-12 12"/></g>
  if(t.includes('orang')||t.includes('asal')) return <g stroke="#155947" strokeWidth="2.5"><circle cx="31" cy="20" r="8" fill="#efc457"/><path d="M16 48c2-10 28-10 30 0Z" fill="#5da389"/></g>
  return <g stroke="#155947" strokeWidth="2.5" fill="none"><path d="M24 12h14v10l10 22a5 5 0 0 1-4 7H18a5 5 0 0 1-4-7l10-22Z" fill="#d7ece3"/><path d="M20 38h22" stroke="#ed8144" strokeWidth="4"/></g>
}

function Picture({w,i,onPick}:{w:WidgetReference,i:number,onPick:(n:number)=>void}){
  if(w.id==='fraction-bars') return <FractionVisual parts={w.params.parts} shaded={w.params.shaded} i={i}/>
  if(w.id==='balance-scale') return <BalanceVisual left={w.params.left} right={w.params.right} i={i}/>
  const steps=w.id==='science-process'?w.params.steps:w.params.segments
  if(!steps.length) return null
  const safeI=Math.max(0,Math.min(steps.length-1,i))
  const isZh=w.id==='sentence-character-card' && w.params.language==='zh'
  return <>
    <div className="step-pills" role="group" aria-label="Lesson steps">
      {steps.map((s,n)=><button key={n} type="button" className={'pill'+(n===safeI?' active':n<safeI?' done':'')}
        aria-current={n===safeI?'step':undefined} aria-label={isZh?`Character ${n+1}: ${s}`:`Step ${n+1}`}
        onClick={()=>onPick(n)}>{isZh?s:`${n+1}`}</button>)}
    </div>
    {!isZh && <div className="viz-card">
      <svg viewBox="0 0 62 62" className="viz-icon" aria-hidden="true"><StepIcon text={steps[safeI]}/></svg>
      <div><span className="tag">Step {safeI+1} of {steps.length}</span><p className="viz-caption">{steps[safeI]}</p></div>
    </div>}
  </>
}

export function Widget({w,reduced}:{w:WidgetReference,reduced:boolean}){
  const rawLast=w.id==='fraction-bars'?3:w.id==='balance-scale'?3:
    w.id==='science-process'?w.params.steps.length-1:w.params.segments.length-1
  const safeLast=Math.max(0,rawLast)
  const autoPlay=!reduced && safeLast>0 && (w.id==='fraction-bars' || w.id==='balance-scale')
  const [i,setI]=useState(0),[playing,play]=useState(autoPlay)
  const safeI=Math.max(0,Math.min(safeLast,i))
  const box=useRef<HTMLDivElement>(null)
  useEffect(()=>{setI(0);play(autoPlay)},[w,autoPlay])
  useLayoutEffect(()=>{
    if(reduced){play(false);return}
    const svg=box.current?.querySelector('svg')
    if(!svg) return
    const anim=gsap.fromTo(svg,{y:6,opacity:0.55},{y:0,opacity:1,duration:0.32,ease:'power2.out'})
    return ()=>{anim.revert()}
  },[safeI,reduced])
  useEffect(()=>{
    if(!playing || reduced || safeI>=safeLast){play(false);return}
    const timer=setTimeout(()=>setI(v=>Math.min(safeLast,v+1)),1800)
    return ()=>clearTimeout(timer)
  },[playing,safeI,safeLast,reduced])
  function step(to:number){play(false);setI(Math.max(0,Math.min(safeLast,to)))}
  const zhChar=w.id==='sentence-character-card' && w.params.language==='zh'?w.params.segments[safeI]:undefined
  return <section className="widget" aria-label={w.id}>
    <div ref={box} aria-live="polite"><Picture w={w} i={safeI} onPick={step}/></div>
    {zhChar && <Trace key={zhChar} char={zhChar} reduced={reduced} pause={()=>play(false)}/>}
    <div className="controls">
      <button disabled={safeI<=0} onClick={()=>step(safeI-1)} aria-label="Previous step">←</button>
      {!reduced && <button disabled={safeI>=safeLast} onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button>}
      <button onClick={()=>{setI(0);play(!reduced && safeLast>0)}}>{reduced?'Reset':'Replay'}</button>
      <button disabled={safeI>=safeLast} onClick={()=>step(safeI+1)} aria-label="Next step">→</button>
    </div>
  </section>
}
