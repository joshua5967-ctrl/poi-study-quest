import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {motion,useReducedMotion} from 'motion/react'
import {api,ApiError,list,load,matches,save,settle} from './data'
import type {Attempt,BlockProgress,Item,Receipt,ScheduleSummary,Summary} from './data'
import {Clock,Progress} from './Progress'
import {Widget} from './Widgets'
import {QuestionVisual} from './QuestionVisual'
import {LanguageSupport} from './LanguageSupport'
import {DemoPreview} from './DemoPreview'
import {ParentTracker} from './ParentTracker'
import {TextbookLibrary} from './TextbookLibrary'
import './style.css'

const demo=import.meta.env.DEV && import.meta.env.VITE_DEMO==='true'
type Profile={id:string,name:string}
function Brand(){
  return <div className="brand"><svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
    <rect width="44" height="44" fill="#165747" rx="14"/>
    <path d="M8 15Q15 13 21 19V34Q14 28 8 30M36 15Q29 13 23 19V34Q30 28 36 30" fill="#f8f6e9"/>
    <circle cx="22" cy="11" r="5" fill="#f4bb4d"/></svg>Poi <span>Study club</span></div>
}
const STUDENTS=[
  {loginName:'john',label:'John',sub:'Standard 4 · KSSR'},
  {loginName:'joseph',label:'Joseph',sub:'Tingkatan 1 · KP2027'}
]

function App(){
  const [user,setUser]=useState<Profile|null>(null)
  const [selected,setSelected]=useState<typeof STUDENTS[number]|null>(null)
  const [pin,setPin]=useState('')
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)

  async function submitPin(student:typeof STUDENTS[number],code:string){
    if(busy || code.length!==4) return
    setBusy(true)
    setMessage('')
    try{
      const result=await api<{studentId:string}>('auth/login',{loginName:student.loginName,password:code})
      if(!result.studentId) throw Error()
      setPin('')
      setUser({id:result.studentId,name:student.label})
    }catch(err){
      setPin('')
      if(err instanceof ApiError && err.status===429) setMessage('Too many tries. Wait a moment and try again.')
      else if(err instanceof ApiError && err.status===401) setMessage('Wrong PIN. Please try again.')
      else setMessage('Sign-in unavailable. Please try again later.')
    }finally{setBusy(false)}
  }

  function pressDigit(d:string){
    if(!selected || busy || pin.length>=4) return
    const next=pin+d
    setPin(next)
    setMessage('')
    if(next.length===4) void submitPin(selected,next)
  }

  useEffect(()=>{
    if(!selected || user) return
    const onKey=(e:KeyboardEvent)=>{
      if(/^[0-9]$/.test(e.key)){e.preventDefault();pressDigit(e.key)}
      else if(e.key==='Backspace'){e.preventDefault();setPin(p=>p.slice(0,-1))}
      else if(e.key==='Escape'){e.preventDefault();setSelected(null);setPin('');setMessage('')}
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[selected,user,pin,busy])

  if(user) return <Study key={user.id} user={user} leave={msg=>{setUser(null);setSelected(null);setPin('');setMessage(msg)}}/>
  return <main className="welcome">
    <Brand/>
    <div className="grid md:grid-cols-2 gap-10 items-center flex-1">
      <section>
        <p className="tag">Your daily lesson</p>
        <h1>Little steps.<br/><em>Big ideas.</em></h1>
        <p className="text-xl">Read, explore and try it yourself.</p>
        <svg viewBox="0 0 420 190" className="mt-6 max-w-sm" aria-hidden="true">
          <circle cx="303" cy="73" r="60" fill="#f9c456"/>
          <path d="M0 176Q100 -5 236 176" fill="#a9ceb4"/>
          <path d="M125 176Q300 6 420 176" fill="#39846c"/>
          <path d="M154 176H246L259 150H193L217 128H265L280 114H227L239 101H204L185 121H143L120 147H166Z" fill="#fffdf5"/>
          <path d="M205 101V33" stroke="#173f36" strokeWidth="5"/>
          <path d="M207 32L263 50L207 69" fill="#e9653d"/>
        </svg>
      </section>
      <section className="paper space-y-5" aria-label="Student sign in">
        {!selected?<>
          <h2>Who is studying today?</h2>
          {demo && <p className="notice">Local demo mode</p>}
          <div className="student-grid">
            {STUDENTS.map(st=><button key={st.loginName} type="button" className="student-card"
              onClick={()=>{setSelected(st);setPin('');setMessage('')}}>
              <strong>{st.label}</strong>
              <span>{st.sub}</span>
            </button>)}
          </div>
          {message && <p role="status">{message}</p>}
        </>:<>
          <div className="flex items-center justify-between gap-2">
            <h2>Hi, {selected.label}!</h2>
            <button type="button" onClick={()=>{setSelected(null);setPin('');setMessage('')}}>← Switch</button>
          </div>
          <p className="m-0">Tap your 4-digit PIN to start</p>
          <div className="pin-dots" aria-label={`${pin.length} of 4 digits entered`}>
            {[0,1,2,3].map(i=><span key={i} className={'pin-dot'+(i<pin.length?' filled':'')} aria-hidden="true"/>)}
          </div>
          <div className="pin-pad" role="group" aria-label="PIN keypad">
            {['1','2','3','4','5','6','7','8','9'].map(d=><button key={d} type="button" className="pin-key"
              disabled={busy} onClick={()=>pressDigit(d)}>{d}</button>)}
            <button type="button" className="pin-key pin-util" disabled={busy || !pin} onClick={()=>{setPin('');setMessage('')}}>Clear</button>
            <button type="button" className="pin-key" disabled={busy} onClick={()=>pressDigit('0')}>0</button>
            <button type="button" className="pin-key pin-util" disabled={busy || !pin} aria-label="Backspace" onClick={()=>setPin(p=>p.slice(0,-1))}>⌫</button>
          </div>
          <p role="status">{busy?'Signing in…':message}</p>
        </>}
      </section>
    </div>
  </main>
}

function BrainBreak({completedSubject,nextSubject,onContinue}:{
  completedSubject:string,nextSubject:string,onContinue:()=>void
}){
  const [left,setLeft]=useState(300)
  useEffect(()=>{
    if(left<=0) return
    const id=window.setInterval(()=>setLeft(s=>Math.max(0,s-1)),1000)
    return ()=>clearInterval(id)
  },[left>0])
  const mm=String(Math.floor(left/60)).padStart(2,'0')
  const ss=String(left%60).padStart(2,'0')
  return <section className="paper brain-break">
    <span className="tag" role="status">5-Minute Brain Break</span>
    <h2 className="my-3">Great job finishing {completedSubject}!</h2>
    <p>Stand up, stretch your shoulders, drink some water, and rest your eyes before starting <strong>{nextSubject}</strong>.</p>
    <div className="break-clock" aria-live="off" aria-label={`Break timer ${mm} minutes ${ss} seconds`}>{mm}:{ss}</div>
    <div className="controls">
      <button type="button" onClick={()=>setLeft(300)}>Reset 5:00</button>
      <button type="button" className="primary" onClick={onContinue}>Start {nextSubject} →</button>
    </div>
  </section>
}

function DailyPlanBar({blocks,schedule,activeLessonId}:{blocks:BlockProgress[],schedule?:ScheduleSummary,activeLessonId?:string}){
  if(!blocks.length && !schedule) return null
  const today=schedule?.today
  return <div className="space-y-3">
    {today && <div className="schedule-strip" role="region" aria-label="Today's study plan">
      <div className="schedule-day">
        <span className="tag">{today.dayName} · {today.mode==='life-quest'?'Weekend Life Quest (60m)':today.mode==='booster'?'Friday Mastery Booster':'2-Block Focus (2 × 45m)'}</span>
        {today.alternatingNote && <span className="schedule-note">{today.alternatingNote}</span>}
      </div>
      <div className="schedule-slots">
        {today.blocks.map((sb,i)=><span key={sb.subject} className={'slot-chip '+sb.tier}>
          {today.blocks.length>1?(i===0?'1. Prime':'2. Secondary'):'Life Quest'} · <strong>{sb.subject}</strong> ({sb.minutes}m)
        </span>)}
      </div>
    </div>}
    {blocks.length>0 && <nav className="plan-bar" aria-label="Today's tuition blocks">
      {blocks.map(b=>{
        const isActive=b.lessonId===activeLessonId
        return <div key={b.lessonId} className={'plan-block'+(isActive?' active':'')+(b.completed?' done':'')}>
          <div className="plan-head">
            <strong>{b.subject}</strong>
            <span className="plan-count">{b.completed?'✓ Done':`${b.done}/${b.total}`}</span>
          </div>
          <div className="plan-meta">
            <span>{b.completed?'Completed':isActive?'In progress':'Up next'}</span>
            {b.stretchUnlocked && <span className="stretch-chip">⭐ Level-Up</span>}
          </div>
        </div>
      })}
    </nav>}
  </div>
}

function Study({user:{id,name},leave}:{user:Profile,leave:(msg:string)=>void}){
  const [summary,setSummary]=useState<Summary>(),[history,setHistory]=useState<Summary[]>([])
  const [item,setItem]=useState<Item|null>(),[blocks,setBlocks]=useState<BlockProgress[]>([]),[schedule,setSchedule]=useState<ScheduleSummary>(),[answer,setAnswer]=useState('')
  const [feedback,setFeedback]=useState<{text:string,ok:boolean,id:number,reduced:boolean}|null>(null),[status,setStatus]=useState('Loading your lesson…')
  const [busy,setBusy]=useState(true),[blocked,setBlocked]=useState<(Attempt & {reason:string})[]>([])
  const [minutes,setMinutes]=useState(0)
  const [brainBreak,setBrainBreak]=useState<{completedSubject:string,nextSubject:string}|null>(null)
  const [showLibrary,setShowLibrary]=useState(false)
  const reducedMotion=useReducedMotion()
  const lessonReduced=useRef(false)
  const lastLesson=useRef<{lessonId:string,subject:string}|null>(null)
  const controller=useRef(new AbortController()),running=useRef(false),retry=useRef(0),timer=useRef(0)
  const draftSeq=useRef(0),retryAfter=useRef(0)
  async function refresh(){
    if(running.current) return
    running.current=true
    clearTimeout(timer.current)
    const signal=controller.current.signal
    setBusy(true)
    try{
      // Check the active cookie before reading any per-student work.
      const progress=()=>api<Summary>('dashboard/summary',undefined,id,signal)
      let current=await progress()
      const pending=await list<Attempt>(id,'pending')
      for(const a of pending){
        if(signal.aborted) return
        setStatus('Saved on this device · waiting for confirmation')
        let receipt:Receipt
        try {
          receipt=await api<Receipt>('attempt/submit',a,id,signal)
          if(!matches(receipt,a)) throw Error('Incomplete receipt')
        }catch(e){
          if(e instanceof ApiError && e.status>=400 && e.status<500 && ![401,429,408].includes(e.status)){
            await settle(id,a,e.message)
            continue
          }
          throw e
        }
        await settle(id,a)
        setItem(undefined)
        setAnswer('')
        setFeedback({
          ok:receipt.correct,
          id:Date.now(),
          reduced:lessonReduced.current,
          text:receipt.reflection
            ?('💭 Thanks for sharing your real thoughts!'+(receipt.xpDelta?' +'+receipt.xpDelta+' XP':''))
            :receipt.correct?(receipt.xpDelta?'✨ Correct! +'+receipt.xpDelta+' XP':'✨ Good work on the retry.'):
            '💡 '+(receipt.next.text??(receipt.next.kind==='retry'?'Let’s try another example.':'Let’s revisit an earlier skill.'))
        })
      }
      if(pending.length) current=await progress()
      setSummary(current)
      await save([id,'history',current.day],current)
      setHistory((await list<Summary>(id,'history')).slice(-14))
      setBlocked(await list<Attempt & {reason:string}>(id,'blocked'))
      const data=await api<{item:Item|null,blocks?:BlockProgress[],schedule?:ScheduleSummary}>('session/daily',{},id,signal)
      const nextBlocks=data.blocks??[]
      setBlocks(nextBlocks)
      setSchedule(data.schedule)
      if(data.schedule) setMinutes(data.schedule.today.mode==='life-quest'?60:90)
      if(data.item){
        lessonReduced.current=data.item.lesson.ui.motion==='reduced'
        if(!data.schedule) setMinutes(data.item.lesson.yearLevel==='Standard 4'?72:85)
        setAnswer(await load<string>([id,'draft',data.item.instanceId])??'')
        const prev=lastLesson.current
        if(prev && prev.lessonId!==data.item.lesson.lessonId){
          const prevBlock=nextBlocks.find(b=>b.lessonId===prev.lessonId)
          if(prevBlock?.completed) setBrainBreak({completedSubject:prev.subject,nextSubject:data.item.lesson.subject})
        }
        lastLesson.current={lessonId:data.item.lesson.lessonId,subject:data.item.lesson.subject}
      }
      setItem(data.item)
      setStatus('')
      setBusy(false)
      retry.current=0
    }catch(e){
      if(signal.aborted) return
      if(e instanceof ApiError && e.status===401){leave('Sign in again to resume your saved work.');return}
      retryAfter.current=Date.now()+(e instanceof ApiError?e.delay:0)
      const delay=Math.max(retryAfter.current-Date.now(),Math.min(300000,2000*2**retry.current++))
      const issue=e instanceof DOMException && e.name!=='TimeoutError'?'Device storage unavailable':'Waiting for confirmation'
      setStatus(issue+' · retrying in '+Math.ceil(delay/1000)+'s. Keep this tab open.')
      timer.current=window.setTimeout(refresh,delay)
    }finally{running.current=false}
  }
  useEffect(()=>{
    void refresh()
    const reconnect=()=>{if(retry.current && Date.now()>=retryAfter.current) void refresh()}
    window.addEventListener('online',reconnect)
    return ()=>{controller.current.abort();clearTimeout(timer.current);window.removeEventListener('online',reconnect)}
  },[])
  function change(value:string){
    if(!item || busy) return
    setAnswer(value)
    const seq=++draftSeq.current
    save([id,'draft',item.instanceId],value).then(()=>{
      if(seq===draftSeq.current) setStatus('Draft saved here')
    }).catch(()=>setStatus('Unsaved · device storage unavailable. Keep this page open.'))
  }
  async function send(){
    if(!item || busy || !answer.trim()) return
    setBusy(true)
    draftSeq.current++
    const attemptId=crypto.randomUUID()
    try{
      await save([id,'pending',attemptId],{attemptId,instanceId:item.instanceId,answer})
    }catch{setStatus('Unsaved · check device storage and try again.');setBusy(false);return}
    setStatus('Saved · pending confirmation')
    await refresh()
  }
  return <main>
    <header><Brand/>{minutes>0 && <Clock minutes={minutes}/>}
      <div className="header-actions">
        <button type="button" className="lib-trigger" onClick={()=>setShowLibrary(true)}>📚 Textbook</button>
        <button onClick={async()=>{try{await api('auth/logout',{},id)}catch{}finally{leave('Sign in to continue.')}}}>Switch student</button>
      </div></header>
    {showLibrary && <TextbookLibrary studentId={id} activeLessonId={item?.lesson.lessonId} activeSubject={item?.lesson.subject} onClose={()=>setShowLibrary(false)}/>}
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <div className="space-y-4">
        <DailyPlanBar blocks={blocks} schedule={schedule} activeLessonId={item?.lesson.lessonId}/>
        {feedback && <motion.p key={feedback.id} role="status"
          className={'notice '+(feedback.ok?'feedback-ok':'feedback-try')}
          initial={(reducedMotion || feedback.reduced || item?.lesson.ui.motion==='reduced')?false:(feedback.ok?{scale:0.9,opacity:0}:{x:-6,opacity:0})}
          animate={(reducedMotion || feedback.reduced || item?.lesson.ui.motion==='reduced')?{opacity:1}:{scale:1,x:0,opacity:1}}
          transition={(reducedMotion || feedback.reduced || item?.lesson.ui.motion==='reduced')?{duration:0}:{type:'spring',stiffness:280,damping:18}}>{feedback.text}</motion.p>}
        {blocked.map(a=><details key={a.attemptId}><summary>Answer needs review · {a.reason}</summary>
          <p>{a.answer}</p><small>Keep for your parent · {a.attemptId}</small></details>)}
        {brainBreak?<BrainBreak completedSubject={brainBreak.completedSubject} nextSubject={brainBreak.nextSubject} onContinue={()=>setBrainBreak(null)}/>:
          item?<Lesson key={item.instanceId} item={item} answer={answer} change={change} send={send} busy={busy} onOpenLibrary={()=>setShowLibrary(true)}/>:
          item===null && <section className="paper"><h2>All caught up!</h2><p>{blocks.length>0 && blocks.every(b=>b.completed)?'You completed all your tuition blocks for today. Come back for your next review.':'Good effort today! Come back tomorrow to continue your next block.'}</p></section>}
        <p role="status">{status}</p>
      </div>
      <aside><h2 className="capitalize mb-3">{name}’s progress</h2>
        {summary && <Progress summary={summary} history={history}/>}</aside>
    </div>
  </main>
}

function Lesson({item,answer,change,send,busy,onOpenLibrary}:{item:Item,answer:string,change:(s:string)=>void,send:()=>void,busy:boolean,onOpenLibrary:()=>void}){
  const [step,setStep]=useState(0)
  const [showVisual,setShowVisual]=useState(false)
  const [showClarify,setShowClarify]=useState(false)
  const [zhPractice,setZhPractice]=useState({speakDone:false,writeDone:false})
  const {lesson:l,prompt:p}=item
  const isReflection=p.kind==='reflection'
  const needsZhPractice=l.language==='zh'
  const zhReady=!needsZhPractice || (zhPractice.speakDone && zhPractice.writeDone)
  const answerLen=[...answer.trim()].length
  const answerReady=isReflection?(answerLen>=3 && [...answer].length<=500):(answerLen>0 && [...answer].length<=500)
  const reduced=useReducedMotion() || l.ui.motion==='reduced'
  const isRetry=!!item.hint || item.cycle>0
  const isStretch=item.role==='stretch'
  const showIntroWidgets=!isRetry && item.role==='diagnostic'
  const cards=item.hint?[item.hint]:item.role==='diagnostic' && !isRetry?[item.preStep]:[]
  const widgets=showIntroWidgets?l.widgets:[]
  const total=cards.length+widgets.length
  const canRefresher=!showIntroWidgets && (item.role==='practice' || isStretch || isRetry) && l.widgets.length>0
  return <section className={'paper lesson '+l.ui.textSize}>
    <div className="flex flex-wrap justify-between items-center gap-3"><span className="tag">{l.subject} · {isReflection?'open reflection':isStretch?'level-up challenge':item.role}</span>
      <div className="flex items-center gap-2">
        {!isReflection && <button type="button" className="lib-inline-btn" onClick={onOpenLibrary}>📚 Check Textbook</button>}
        <b>{item.cycle?'Retry '+item.cycle+' / 2':total>0?'Step '+(step+1)+' of '+(total+1):'Question'}</b>
      </div></div>
    {isStretch && !isReflection && <div className="stretch-banner" role="note">⭐ LEVEL-UP CHALLENGE — Unlocked for strong accuracy!</div>}
    <h2 className="my-5" lang={l.language}>{l.title}</h2>
    {total>0 && <progress value={step+1} max={total+1} aria-label="Lesson progress"/>}
    <motion.div className="my-6" key={step} initial={reduced?false:{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:0.28}}>
      {step<cards.length?<article>
        <span className="tag">{item.hint && !step?'A little hint':'Think first'}</span>
        <p lang={l.language}>{cards[step]}</p>
      </article>:step<total?<Widget reduced={!!reduced} w={widgets[step-cards.length]}/>:
      <div lang={l.language}>
        {canRefresher && <div className="mb-4">
          <button type="button" aria-expanded={showVisual} onClick={()=>setShowVisual(v=>!v)}>{showVisual?'Hide visual guide':'Show visual guide'}</button>
          {showVisual && <div className="mt-3 space-y-3">{l.widgets.map((w,idx)=><Widget key={idx} reduced={!!reduced} w={w}/>)}</div>}
        </div>}
        <QuestionVisual visual={p.visual} reduced={!!reduced}/>
        <p className="question">{p.text}</p>
        {isReflection && <div className="reflect-box" lang="en">
          <p className="reflect-note">💭 No right or wrong answer — share what you honestly think in your own words.</p>
          {p.clarification && <>
            <button type="button" className={'lang-btn'+(showClarify?' active':'')} aria-expanded={showClarify}
              onClick={()=>setShowClarify(v=>!v)}>
              {showClarify?'Hide simpler explanation':'💬 Confused? Explain in simpler words'}
            </button>
            {showClarify && <p className="clarify-card">{p.clarification}</p>}
          </>}
        </div>}
        <LanguageSupport language={l.language} text={p.text} support={p.support} requirePractice={needsZhPractice} onPracticeStatus={setZhPractice}/>
        {p.kind==='choice'?(p.options??[]).map((o,i)=><button className="choice" key={o} aria-pressed={answer===o} disabled={busy} onClick={()=>change(o)}>
          <b>{'ABCDEF'[i]}</b>{o}</button>):
          isReflection?<label>Your own words
            <textarea rows={4} maxLength={500} value={answer} disabled={busy}
              placeholder="Write what you really think… there is no right or wrong answer."
              onChange={e=>change(e.target.value)}/>
            <small className="reflect-count">{answerLen < 3 ? 'Write a few words to share your thought' : `${[...answer].length}/500 characters`}</small>
          </label>:
          <label>Your answer<input autoComplete="off" value={answer} disabled={busy} onChange={e=>change(e.target.value)}/></label>}
        {needsZhPractice && <div className={'zh-gate'+(zhReady?' ready':'')} role="status" lang="en">
          {zhReady?'✓ Verbal & Writing practice complete — ready to check your answer!':
            `Complete both before checking answer: ${zhPractice.speakDone?'✓':'○'} Verbal Practice · ${zhPractice.writeDone?'✓':'○'} Writing Pad (2+ strokes)`}
        </div>}
      </div>}
    </motion.div>
    <div className="flex gap-3 justify-end">
      {step>0 && <button disabled={busy} onClick={()=>setStep(step-1)}>Back</button>}
      {step<total?<button className="primary" onClick={()=>setStep(step+1)}>{step+1===total?'Try the question':'Continue'} →</button>:
        <button className="primary" disabled={busy || !zhReady || !answerReady} onClick={send}>{isReflection?'Share my thoughts →':'Check answer'}</button>}
    </div>
  </section>
}
const isDemoPath=window.location.pathname==='/demo' || window.location.pathname==='/demo/'
const isParentPath=window.location.pathname==='/parent' || window.location.pathname==='/parent/'
createRoot(document.getElementById('root')!).render(isDemoPath?<DemoPreview/>:isParentPath?<ParentTracker/>:<App/>)
