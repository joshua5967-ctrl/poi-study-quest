import {useEffect,useRef,useState} from 'react'

type Point={x:number,y:number}
type Stroke=Point[]

type SpeechRecEvent={results:ArrayLike<ArrayLike<{transcript:string}>>}
type SpeechRecInstance={
  lang:string
  interimResults:boolean
  maxAlternatives:number
  onresult:((e:SpeechRecEvent)=>void)|null
  onerror:((e:{error?:string})=>void)|null
  onend:(()=>void)|null
  start:()=>void
  stop:()=>void
}
type SpeechRecCtor=new()=>SpeechRecInstance

function getSpeechRecognition():SpeechRecCtor|null{
  if(typeof window==='undefined') return null
  const w=window as unknown as {SpeechRecognition?:SpeechRecCtor,webkitSpeechRecognition?:SpeechRecCtor}
  return w.SpeechRecognition??w.webkitSpeechRecognition??null
}

function hanziList(text:string){
  const matches=text.match(/[\u4e00-\u9fff]/g)??[]
  return Array.from(new Set(matches)).slice(0,10)
}

function scoreMandarin(target:string,heard:string){
  const tChars=target.match(/[\u4e00-\u9fff]/g)??[]
  if(!tChars.length) return 100
  const hSet=new Set(heard.match(/[\u4e00-\u9fff]/g)??[])
  const hits=tChars.filter(c=>hSet.has(c)).length
  return Math.round((hits/tChars.length)*100)
}

export type ChinesePracticeStatus={speakDone:boolean,writeDone:boolean}

export function ChinesePractice({promptText,audioText,onSpeak,required,onReadyChange}:{
  promptText:string,audioText:string,onSpeak:(phrase:string)=>void,
  required?:boolean,onReadyChange?:(status:ChinesePracticeStatus)=>void
}){
  const [openTab,setOpenTab]=useState<'none'|'speak'|'write'>(required?'speak':'none')

  // Verbal speaking state
  const [listening,setListening]=useState(false)
  const [heard,setHeard]=useState('')
  const [score,setScore]=useState<number|null>(null)
  const [speakMsg,setSpeakMsg]=useState('')
  const [selfChecked,setSelfChecked]=useState(false)
  const recRef=useRef<SpeechRecInstance|null>(null)
  const hasRec=!!getSpeechRecognition()

  // Writing canvas state
  const chars=hanziList(promptText)
  const [guideChar,setGuideChar]=useState<string>(chars[0]??'')
  const [showGuide,setShowGuide]=useState(true)
  const [strokes,setStrokes]=useState<Stroke[]>([])
  const [writeDone,setWriteDone]=useState(false)
  const drawing=useRef(false)
  const canvasRef=useRef<HTMLCanvasElement|null>(null)

  const speakDone=selfChecked || (score!==null && score>=50)

  useEffect(()=>{
    onReadyChange?.({speakDone,writeDone})
  },[speakDone,writeDone,onReadyChange])

  useEffect(()=>{
    recRef.current?.stop()
    recRef.current=null
    setListening(false)
    setHeard('')
    setScore(null)
    setSpeakMsg('')
    setSelfChecked(false)
    setStrokes([])
    setWriteDone(false)
    const nextChars=hanziList(promptText)
    setGuideChar(nextChars[0]??'')
    setShowGuide(true)
    return ()=>{recRef.current?.stop()}
  },[promptText,audioText])

  useEffect(()=>{
    if(openTab!=='write') return
    const canvas=canvasRef.current
    if(!canvas) return
    const ctx=canvas.getContext('2d')
    if(!ctx) return
    const size=canvas.width
    ctx.clearRect(0,0,size,size)

    // Tianzige grid
    ctx.save()
    ctx.strokeStyle='#d79a8a'
    ctx.lineWidth=1.5
    ctx.strokeRect(2,2,size-4,size-4)
    ctx.setLineDash([6,6])
    ctx.beginPath()
    ctx.moveTo(size/2,0); ctx.lineTo(size/2,size)
    ctx.moveTo(0,size/2); ctx.lineTo(size,size/2)
    ctx.moveTo(0,0); ctx.lineTo(size,size)
    ctx.moveTo(size,0); ctx.lineTo(0,size)
    ctx.stroke()
    ctx.restore()

    // Faint trace guide (only from public prompt characters)
    if(showGuide && guideChar){
      ctx.save()
      ctx.fillStyle='rgba(22, 87, 71, 0.14)'
      ctx.font=`${Math.round(size*0.72)}px "KaiTi","STKaiti","Noto Serif SC",serif`
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.fillText(guideChar,size/2,size/2+6)
      ctx.restore()
    }

    // Student brush strokes
    ctx.save()
    ctx.strokeStyle='#173f36'
    ctx.lineWidth=9
    ctx.lineCap='round'
    ctx.lineJoin='round'
    for(const st of strokes){
      if(!st.length) continue
      ctx.beginPath()
      ctx.moveTo(st[0].x,st[0].y)
      for(let i=1;i<st.length;i++) ctx.lineTo(st[i].x,st[i].y)
      if(st.length===1) ctx.lineTo(st[0].x+0.1,st[0].y+0.1)
      ctx.stroke()
    }
    ctx.restore()
  },[openTab,strokes,guideChar,showGuide])

  function startSpeaking(){
    const Ctor=getSpeechRecognition()
    if(!Ctor) return
    if(listening){
      recRef.current?.stop()
      setListening(false)
      return
    }
    const rec=new Ctor()
    rec.lang='zh-CN'
    rec.interimResults=false
    rec.maxAlternatives=1
    rec.onresult=e=>{
      const transcript=e.results?.[0]?.[0]?.transcript??''
      setHeard(transcript)
      const pct=scoreMandarin(audioText,transcript)
      setScore(pct)
      setSpeakMsg(pct>=70?'Great speaking! Clear Mandarin pronunciation.':'Good try! Listen to the model once more and speak slowly.')
    }
    rec.onerror=e=>{
      setListening(false)
      setSpeakMsg(e.error==='not-allowed'?'Microphone permission blocked. Use Listen & Repeat self-check below.':'Could not hear clearly. Tap Speak Aloud to try again.')
    }
    rec.onend=()=>setListening(false)
    recRef.current=rec
    setHeard('')
    setScore(null)
    setSpeakMsg('Listening… read the Mandarin sentence aloud.')
    setListening(true)
    try{rec.start()}catch{setListening(false);setSpeakMsg('Microphone unavailable. Use Listen & Repeat self-check below.')}
  }

  function pointerPos(e:React.PointerEvent<HTMLCanvasElement>):Point{
    const rect=e.currentTarget.getBoundingClientRect()
    return {
      x:((e.clientX-rect.left)/rect.width)*e.currentTarget.width,
      y:((e.clientY-rect.top)/rect.height)*e.currentTarget.height
    }
  }
  function onDown(e:React.PointerEvent<HTMLCanvasElement>){
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current=true
    const pt=pointerPos(e)
    setStrokes(prev=>{
      const next=[...prev,[pt]]
      if(next.length>=2) setWriteDone(true)
      return next
    })
  }
  function onMove(e:React.PointerEvent<HTMLCanvasElement>){
    if(!drawing.current) return
    const pt=pointerPos(e)
    setStrokes(prev=>{
      if(!prev.length) return [[pt]]
      const copy=prev.slice()
      copy[copy.length-1]=[...copy[copy.length-1],pt]
      return copy
    })
  }
  function onUp(){drawing.current=false}

  return <div className="zh-practice" lang="en">
    <div className="lang-bar">
      <button type="button" className={'lang-btn'+(openTab==='speak'?' active':'')+(speakDone?' done':'')} aria-expanded={openTab==='speak'}
        onClick={()=>setOpenTab(t=>t==='speak'?'none':'speak')}><span aria-hidden="true">🎙️</span> Verbal Practice {speakDone?'✓':required?'(Required)':''}</button>
      <button type="button" className={'lang-btn'+(openTab==='write'?' active':'')+(writeDone?' done':'')} aria-expanded={openTab==='write'}
        onClick={()=>setOpenTab(t=>t==='write'?'none':'write')}><span aria-hidden="true">✍️</span> Writing Pad (田字格) {writeDone?'✓':required?'(Required)':''}</button>
    </div>

    {openTab==='speak' && <div className="zh-panel" role="region" aria-label="Chinese verbal practice">
      <p className="zh-panel-title"><strong>Read aloud in Mandarin:</strong> <span lang="zh">{audioText}</span></p>
      <div className="lang-bar">
        <button type="button" className="lang-btn" onClick={()=>onSpeak(audioText)}><span aria-hidden="true">🔊</span> Hear model</button>
        {hasRec && <button type="button" className={listening?'primary':'lang-btn'} onClick={startSpeaking}>
          <span aria-hidden="true">{listening?'⏹️':'🎙️'}</span> {listening?'Stop listening':'Speak aloud'}
        </button>}
        <button type="button" className={'lang-btn'+(selfChecked?' active':'')} aria-pressed={selfChecked}
          onClick={()=>setSelfChecked(v=>!v)}>{selfChecked?'✓ Read aloud done':'I read it aloud ✓'}</button>
      </div>
      {speakMsg && <p className="zh-status" role="status">
        {speakMsg}{heard && <> · Heard: <strong lang="zh">{heard}</strong>{score!==null && ` (${score}% match)`}</>}
      </p>}
      {!hasRec && <p className="zh-hint">Tip: Your browser does not support automatic speech checking—tap <strong>Hear model</strong>, repeat aloud clearly, then tick <strong>I read it aloud</strong>.</p>}
    </div>}

    {openTab==='write' && <div className="zh-panel" role="region" aria-label="Chinese character writing pad">
      <div className="zh-write-top">
        <span className="glossary-label">Pick a character to trace, or use Blank Grid for memory writing:</span>
        <div className="glossary-row" role="group" aria-label="Choose trace character">
          <button type="button" className={'glossary-pill'+(!showGuide?' active':'')} aria-pressed={!showGuide}
            onClick={()=>setShowGuide(false)}>Blank Grid (默写)</button>
          {chars.map(ch=><button key={ch} type="button"
            className={'glossary-pill'+(showGuide && guideChar===ch?' active':'')}
            aria-pressed={showGuide && guideChar===ch}
            onClick={()=>{setGuideChar(ch);setShowGuide(true);setStrokes([]);onSpeak(ch)}}>{ch}</button>)}
        </div>
      </div>

      <div className="zh-canvas-wrap">
        <canvas ref={canvasRef} width={260} height={260} className="tianzige"
          aria-label={showGuide && guideChar?`Writing pad with trace guide for ${guideChar}`:'Blank Tianzige writing pad'}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}/>
        <div className="zh-write-actions">
          <span className="zh-strokes" role="status">Strokes: <strong>{strokes.length}</strong></span>
          <button type="button" className="lang-btn" disabled={!strokes.length} onClick={()=>setStrokes(s=>s.slice(0,-1))}>Undo</button>
          <button type="button" className="lang-btn" disabled={!strokes.length} onClick={()=>setStrokes([])}>Clear</button>
        </div>
      </div>
    </div>}
  </div>
}
