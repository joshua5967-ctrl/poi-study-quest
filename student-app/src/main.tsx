import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {motion,useReducedMotion} from 'motion/react'
import {api,ApiError,list,load,matches,save,settle} from './data'
import type {Attempt,BlockProgress,Item,Receipt,ScheduleSummary,Summary} from './data'
import {FRESH_START_LINE,lockedLine,modeChoiceLine,rulesChip,streakSteps} from './xpText'
import type {XpRules} from './xpText'
import {Clock,Progress} from './Progress'
import {Widget} from './Widgets'
import {QuestionVisual} from './QuestionVisual'
import {LanguageSupport} from './LanguageSupport'
import {DemoPreview} from './DemoPreview'
import {ParentTracker} from './ParentTracker'
import {TextbookLibrary} from './TextbookLibrary'
import {TechSupportModal} from './TechSupportModal'
import {SmartReadingGuide} from './SmartReadingGuide'
import type {ReadingCard} from './SmartReadingGuide'
import './style.css'

const demo=import.meta.env.DEV && import.meta.env.VITE_DEMO==='true'
const SECONDARY_SUBJECTS=new Set(['English','Sejarah','Geografi','RBT','ASK','Pendidikan Moral','PJPK'])
const MCQ_ONLY_STEM=/\b(which (of|fraction|amount|part|one|statement|sentence|option|answer|pair|group|set|order|step|method|action|rule|reason|example|diagram|graph)|not equal|not a|not an|not true|except|choose the|select the|pilih (ayat|pernyataan|jawapan|urutan|langkah|cara)|manakah|yang manakah|(yang|antara) berikut|apakah nilai|bukan)\b/i
const MCQ_ONLY_ZH=/哪一(个|句|项|种)|哪(个|些)|(以下|下面|下列)/

function isSecondarySubject(subject:string):boolean{
  return SECONDARY_SUBJECTS.has(subject)
}

function isFitbEligible(prompt:{kind?:string,text?:string,options?:string[]} | null | undefined):boolean{
  if(!prompt || prompt.kind!=='choice' || !Array.isArray(prompt.options) || prompt.options.length===0) return false
  const text=String(prompt.text??'')
  if(MCQ_ONLY_STEM.test(text) || MCQ_ONLY_ZH.test(text)) return false
  for(const opt of prompt.options){
    const s=String(opt??'').trim()
    const words=s.split(/\s+/).filter(Boolean)
    if(words.length>=4 || [...s].length>=28) return false
    if(/[\u4e00-\u9fff]/.test(s) && s.replace(/\s+/g,'').length>=8) return false
  }
  return true
}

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

/** The coach's reply, right above the button the pupil just pressed. The box is always there, so screen readers announce
 *  each reply; every reply is numbered, so the same words coming back still look new, even without motion. */
export type CoachReply={text:string,id:number,count:number,instanceId:string}
function CoachNote({note,still}:{note:CoachReply|null,still:boolean}){
  const box=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(note) box.current?.scrollIntoView({block:'center',behavior:still?'auto':'smooth'})
  },[note?.id])
  return <div ref={box} role="status" aria-live="polite" aria-atomic="true" lang="en">
    {note && <motion.div key={note.id} className="notice feedback-try coach-note"
      initial={still?false:{x:-10}} animate={{x:0}} transition={still?{duration:0}:{type:'spring',stiffness:280,damping:14}}>
      <strong>💬 Coach reply {note.count}:</strong> {note.text}
      <small>Your answer is still here. Add a little more, then press the button again. No XP lost.</small>
    </motion.div>}
  </div>
}

function GameRulesBar({summary}:{summary?:Summary}){
  const streak=summary?.streak??0
  const nextBonus=summary?.nextStreakBonusPct??0
  const noLoss=!!summary?.softLaunchNoLoss
  const rules=summary?.xpRules
  return <>
    {summary?.xpFreshStart && <p className="notice feedback-ok" role="note" lang="en">{FRESH_START_LINE}</p>}
    <details className="rules-bar" aria-label="XP and Fair Play Rules">
    <summary className="rules-head">
      <span className="rules-title">🎮 XP &amp; Fair-Play Rules <span className="rules-toggle-hint">(Tap to view)</span></span>
      <span className="rules-streak">{noLoss?'🌱 Week 1 No-Loss · ':''}🔥 Streak: {streak} {nextBonus>0?`(Next 1st-try: +${nextBonus}%)`:rules?`(${streakSteps(rules)})`:''}</span>
    </summary>
    <div className="rules-grid">
      {noLoss && <span className="rules-chip">🌱 Week 1 Soft Launch (21–27 Dec): 0 XP lost on wrong answers while learning the app!</span>}
      {rules && <span className="rules-chip">✍️ FITB: {rulesChip(rules.fitb)} (1 typo free)</span>}
      {rules && <span className="rules-chip">🔘 MTPC: {rulesChip(rules.mtpc)} (50% cap Block 1)</span>}
      <span className="rules-chip">💭 Sat–Sun Life Quest: +25 XP (+38 XP Spot-On +50%)</span>
      <span className="rules-chip warn">⚠️ Fair Play: Alerts logged for Mum &amp; Dad review before any penalty</span>
    </div>
  </details>
  </>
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
            <span>{b.completed?'Completed':b.doneForToday?'Done for today':isActive?'In progress':'Up next'}</span>
            {!b.completed && !!b.later && <span className="later-chip">🔁 {b.later} for another day</span>}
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
  const [coachReply,setCoachReply]=useState<CoachReply|null>(null)
  const [fraudBanner,setFraudBanner]=useState<{message:string,severe:boolean}|null>(null)
  const [modeLocks,setModeLocks]=useState<Record<string,'fitb'|'mtpc'>>({})
  const [quizLockedByInst,setQuizLockedByInst]=useState<Record<string,boolean>>({})
  const [teachbackByLesson,setTeachbackByLesson]=useState<Record<string,boolean>>({})
  const [mtpcByLesson,setMtpcByLesson]=useState<Record<string,number>>({})
  const [mtpcCapByLesson,setMtpcCapByLesson]=useState<Record<string,number>>({})
  const [tutorUsedByInst,setTutorUsedByInst]=useState<Record<string,number>>({})
  const [bookClosedOrQuiz,setBookClosedOrQuiz]=useState(false)
  const [busy,setBusy]=useState(true),[blocked,setBlocked]=useState<(Attempt & {reason:string})[]>([])
  const [minutes,setMinutes]=useState(0)
  const [brainBreak,setBrainBreak]=useState<{completedSubject:string,nextSubject:string}|null>(null)
  const [showLibrary,setShowLibrary]=useState(false)
  const [techHelpOpen,setTechHelpOpen]=useState(false)
  const [techAutoError,setTechAutoError]=useState<string>('')
  const reducedMotion=useReducedMotion()
  const lessonReduced=useRef(false)
  const itemRef=useRef<Item|null|undefined>(undefined)
  itemRef.current=item
  const lastLesson=useRef<{lessonId:string,subject:string}|null>(null)
  const controller=useRef(new AbortController()),running=useRef(false),retry=useRef(0),timer=useRef(0)
  const draftSeq=useRef(0),retryAfter=useRef(0)

  async function handleLockMode(instanceId:string,lessonId:string,mode:'fitb'|'mtpc'){
    try{
      const res=await api<{mode:'fitb'|'mtpc',alreadyLocked?:boolean,mtpcUsed?:number,mtpcCap?:number}>('attempt/mode',{instanceId,mode},id)
      setModeLocks(prev=>({...prev,[instanceId]:res.mode}))
      if(typeof res.mtpcUsed==='number'){
        setMtpcByLesson(prev=>({...prev,[lessonId]:res.mtpcUsed!}))
      }else if(res.mode==='mtpc' && !res.alreadyLocked){
        setMtpcByLesson(prev=>({...prev,[lessonId]:(prev[lessonId]??0)+1}))
      }
      if(typeof res.mtpcCap==='number'){
        setMtpcCapByLesson(prev=>({...prev,[lessonId]:res.mtpcCap!}))
      }
      return res.mode
    }catch(e){
      setFeedback({ok:false,id:Date.now(),reduced:lessonReduced.current,text:e instanceof ApiError && e.status===409?'Multiple Choice cap reached for this block — please use Fill in the Blank!':'Could not lock answer mode right now — please tap again.'})
      return null
    }
  }

  async function handleFraudSignal(instanceId:string,signal:string){
    try{
      const res=await api<{action:string,message:string}>('attempt/fraud',{instanceId,signal},id)
      setFraudBanner({message:res.message,severe:res.action==='deducted'})
      const fresh=await api<Summary>('dashboard/summary',undefined,id)
      setSummary(fresh)
    }catch{}
  }

  async function handleAskTutor(instanceId:string,kind:'simpler'|'example'){
    return api<{helpText:string,remaining:number,capped?:boolean}>('tutor/help',{instanceId,kind},id)
  }

  async function handleTeachback(instanceId:string,lessonId:string,summaryText:string){
    const res=await api<{teachbackId:string,verdict:'pass'|'coach',feedback:string,xpAwarded:number,canProceed:boolean}>('tutor/teachback',{instanceId,summaryText},id)
    if(res.verdict==='pass'){
      setTeachbackByLesson(prev=>({...prev,[lessonId]:true}))
    }
    if(res.xpAwarded>0){
      try{
        const fresh=await api<Summary>('dashboard/summary',undefined,id)
        setSummary(fresh)
      }catch{}
    }
    return res
  }

  async function handleReadingExample(instanceId:string,count:number){
    return api<ReadingCard>('tutor/reading-example',{instanceId,count},id)
  }

  function handleLiveSync(instanceId:string,stage:'tutor'|'confirm'|'quiz'|'idle',draftAnswer:string){
    void api('session/live',{instanceId,stage,draftAnswer},id).catch(()=>{})
  }

  async function handleLockQuiz(instanceId:string):Promise<{ok:boolean,error?:string}>{
    try{
      await api('session/lock-quiz',{instanceId},id)
      setQuizLockedByInst(prev=>({...prev,[instanceId]:true}))
      return {ok:true}
    }catch(e){
      const msg=e instanceof ApiError && e.status===409
        ?'Complete and pass the 1-sentence Book-Closed Teach-Back above first.'
        :'Could not lock the quiz right now — please try again.'
      return {ok:false,error:msg}
    }
  }

  useEffect(()=>{
    if(item===null) handleLiveSync('','idle','')
  },[item])

  async function refresh(){
    if(running.current) return
    running.current=true
    clearTimeout(timer.current)
    const signal=controller.current.signal
    setBusy(true)
    try{
      const progress=()=>api<Summary>('dashboard/summary',undefined,id,signal)
      let current=await progress()
      const pending=await list<Attempt>(id,'pending')
      let keptForTypo=false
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
        if(receipt.typoWarning){
          keptForTypo=true
          setFeedback({
            ok:false,
            id:Date.now(),
            reduced:lessonReduced.current,
            text:'✏️ '+(receipt.next.text??'Almost! Check your spelling — 0 XP lost. Try again!')
          })
          continue
        }
        if(receipt.reflectionCoaching){
          keptForTypo=true
          setFeedback(null)
          setCoachReply(prev=>({
            text:receipt.next.text??'Tell me a bit more and explain why!',id:Date.now(),instanceId:a.instanceId,
            count:prev?.instanceId===a.instanceId?prev.count+1:1
          }))
          continue
        }
        setItem(undefined)
        setAnswer('')
        const bonusNote=(receipt.streakBonusPct && receipt.streakBonusPct>0 && receipt.streak)
          ?` (🔥 ${receipt.streak}-streak · +${receipt.streakBonusPct}%)`:''
        const xpLossNote=receipt.xpDelta<0?`${receipt.xpDelta} XP · `:(receipt.softLaunchNoLoss && !receipt.correct?'0 XP lost (Week 1 Soft Launch) · ':'')
        const lqText=receipt.spotOn
          ?`🌟 SPOT-ON! +${receipt.xpDelta} XP (+50% Bonus!) · ${receipt.coachFeedback||'Amazing thoughtful reflection!'}`
          :`💭 +${receipt.xpDelta} XP · ${receipt.coachFeedback||'Thanks for sharing your real thoughts!'}${receipt.spotOnTip?' ✨ Next time for +50% Spot-On: '+receipt.spotOnTip:''}`
        setFeedback({
          ok:receipt.correct,
          id:Date.now(),
          reduced:lessonReduced.current,
          text:receipt.reflection
            ?lqText
            :receipt.correct?(receipt.xpDelta?'✨ Correct! +'+receipt.xpDelta+' XP'+bonusNote:'✨ Good work on the retry.'):
            '💡 '+xpLossNote+(receipt.next.item?.hint??(receipt.next.text!==undefined?receipt.next.text+(receipt.next.after?'\n\n'+receipt.next.after:''):undefined)??(receipt.next.kind==='retry'?'Let’s read a quick rescue hint before trying again.':'Let’s revisit an earlier skill.'))
        })
      }
      if(pending.length) current=await progress()
      setSummary(current)
      await save([id,'history',current.day],current)
      setHistory((await list<Summary>(id,'history')).slice(-14))
      setBlocked(await list<Attempt & {reason:string}>(id,'blocked'))
      if(!keptForTypo || !itemRef.current){
        const data=await api<{
          item:Item|null,blocks?:BlockProgress[],schedule?:ScheduleSummary,
          lockedMode?:'fitb'|'mtpc'|null,quizLocked?:boolean,teachbackPassed?:boolean,mtpcUsed?:number,mtpcCap?:number,tutorUsed?:number
        }>('session/daily',{},id,signal)
        const nextBlocks=data.blocks??[]
        setBlocks(nextBlocks)
        setSchedule(data.schedule)
        if(data.schedule) setMinutes(data.schedule.today.mode==='life-quest'?60:90)
        if(data.item){
          if(data.lockedMode){
            setModeLocks(prev=>({...prev,[data.item!.instanceId]:data.lockedMode!}))
          }
          if(data.quizLocked){
            setQuizLockedByInst(prev=>({...prev,[data.item!.instanceId]:true}))
          }
          if(data.teachbackPassed){
            setTeachbackByLesson(prev=>({...prev,[data.item!.lesson.lessonId]:true}))
          }
          if(typeof data.mtpcUsed==='number'){
            setMtpcByLesson(prev=>({...prev,[data.item!.lesson.lessonId]:data.mtpcUsed!}))
          }
          if(typeof data.mtpcCap==='number'){
            setMtpcCapByLesson(prev=>({...prev,[data.item!.lesson.lessonId]:data.mtpcCap!}))
          }
          if(typeof data.tutorUsed==='number'){
            setTutorUsedByInst(prev=>({...prev,[data.item!.instanceId]:data.tutorUsed!}))
          }
          lessonReduced.current=data.item.lesson.ui.motion==='reduced'
          if(!data.schedule) setMinutes(data.item.lesson.yearLevel==='Standard 4'?72:85)
          setAnswer(await load<string>([id,'draft',data.item.instanceId])??'')
          const prev=lastLesson.current
          if(prev && prev.lessonId!==data.item.lesson.lessonId){
            const prevBlock=nextBlocks.find(b=>b.lessonId===prev.lessonId)
            if(prevBlock?.completed || prevBlock?.doneForToday) setBrainBreak({completedSubject:prev.subject,nextSubject:data.item.lesson.subject})
          }
          lastLesson.current={lessonId:data.item.lesson.lessonId,subject:data.item.lesson.subject}
        }
        setItem(data.item)
      }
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
      if(retry.current>=2){
        setTechAutoError(issue+' — connection or server error while loading/saving your quiz.')
        setTechHelpOpen(true)
      }
      timer.current=window.setTimeout(refresh,delay)
    }finally{running.current=false}
  }
  useEffect(()=>{
    void refresh()
    // A tablet left open past midnight: fetch the new day's rules and total, so the screen never shows yesterday's numbers.
    const deviceDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
    let shownDay=deviceDay()
    const newDay=()=>{
      const today=deviceDay()
      if(document.hidden || today===shownDay) return
      api<Summary>('dashboard/summary',undefined,id,controller.current.signal).then(fresh=>{
        setSummary(fresh)
        if(fresh.day===today) shownDay=today
      }).catch(()=>{})
    }
    const dayTimer=window.setInterval(newDay,60000)
    document.addEventListener('visibilitychange',newDay)
    const reconnect=()=>{if(retry.current && Date.now()>=retryAfter.current) void refresh()}
    const onWinError=(ev:ErrorEvent)=>{
      if(!ev.message) return
      setTechAutoError('Unexpected page error: '+ev.message.slice(0,140))
      setTechHelpOpen(true)
    }
    const onRejection=(ev:PromiseRejectionEvent)=>{
      const msg=String(ev.reason?.message??ev.reason??'').slice(0,140)
      if(!msg || /abort/i.test(msg)) return
      setTechAutoError('Unexpected app glitch: '+msg)
      setTechHelpOpen(true)
    }
    window.addEventListener('online',reconnect)
    window.addEventListener('error',onWinError)
    window.addEventListener('unhandledrejection',onRejection)
    return ()=>{
      controller.current.abort()
      clearTimeout(timer.current)
      clearInterval(dayTimer)
      document.removeEventListener('visibilitychange',newDay)
      window.removeEventListener('online',reconnect)
      window.removeEventListener('error',onWinError)
      window.removeEventListener('unhandledrejection',onRejection)
    }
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

  const activeBlock=blocks.find(b=>b.lessonId===item?.lesson.lessonId)
  const activeScheduleBlock=schedule?.today.blocks.find(sb=>
    item && sb.matchSubjects.some(ms=>item.lesson.subject.toLowerCase().includes(ms.toLowerCase()))
  )
  const isSecondaryBlock=!!item && (isSecondarySubject(item.lesson.subject) || activeScheduleBlock?.tier==='secondary')

  return <main>
    <header><Brand/>{minutes>0 && <Clock minutes={minutes}/>}
      <div className="header-actions">
        <button type="button" className="tech-trigger" onClick={()=>{setTechAutoError('');setTechHelpOpen(true)}}>🛠️ Tech Help</button>
        {!bookClosedOrQuiz && <button type="button" className="lib-trigger" onClick={()=>setShowLibrary(true)}>📚 Textbook</button>}
        <button onClick={async()=>{try{await api('auth/logout',{},id)}catch{}finally{leave('Sign in to continue.')}}}>Switch student</button>
      </div></header>
    {showLibrary && !bookClosedOrQuiz && <TextbookLibrary studentId={id} activeLessonId={item?.lesson.lessonId} activeSubject={item?.lesson.subject} onClose={()=>setShowLibrary(false)}/>}
    {techHelpOpen && <TechSupportModal
      studentId={id}
      instanceId={item?.instanceId??''}
      subject={item?.lesson.subject}
      questionId={item?.questionId}
      autoError={techAutoError}
      onClose={()=>{setTechHelpOpen(false);setTechAutoError('')}}
      onRetrySync={()=>{retry.current=0;void refresh()}}
      onSafeSkipped={async msg=>{
        setTechHelpOpen(false)
        setTechAutoError('')
        if(item){
          const pending=await list<Attempt>(id,'pending')
          for(const a of pending){
            if(a.instanceId===item.instanceId) await settle(id,a)
          }
        }
        setItem(undefined)
        setAnswer('')
        setFeedback({ok:true,id:Date.now(),reduced:lessonReduced.current,text:msg})
        retry.current=0
        void refresh()
      }}
    />}
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <div className="space-y-4">
        <DailyPlanBar blocks={blocks} schedule={schedule} activeLessonId={item?.lesson.lessonId}/>
        <GameRulesBar summary={summary}/>
        {fraudBanner && <div className="fraud-alert" role="alert">
          <span>{fraudBanner.message}</span>
          <button type="button" className="pt-btn text-xs" onClick={()=>setFraudBanner(null)}>Got it</button>
        </div>}
        {feedback && <motion.p key={feedback.id} role="status"
          className={'notice '+(feedback.ok?'feedback-ok':'feedback-try')}
          initial={(reducedMotion || feedback.reduced || item?.lesson.ui.motion==='reduced')?false:(feedback.ok?{scale:0.9,opacity:0}:{x:-6,opacity:0})}
          animate={(reducedMotion || feedback.reduced || item?.lesson.ui.motion==='reduced')?{opacity:1}:{scale:1,x:0,opacity:1}}
          transition={(reducedMotion || feedback.reduced || item?.lesson.ui.motion==='reduced')?{duration:0}:{type:'spring',stiffness:280,damping:18}}>{feedback.text}</motion.p>}
        {blocked.map(a=><details key={a.attemptId}><summary>Answer needs review · {a.reason}</summary>
          <p>{a.answer}</p><small>Keep for your parent · {a.attemptId}</small></details>)}
        {brainBreak?<BrainBreak completedSubject={brainBreak.completedSubject} nextSubject={brainBreak.nextSubject} onContinue={()=>setBrainBreak(null)}/>:
          item?<Lesson key={item.instanceId} item={item} answer={answer} change={change} send={send} busy={busy}
            lockedMode={modeLocks[item.instanceId]??null}
            quizLockedServer={!!quizLockedByInst[item.instanceId]}
            teachbackPassedServer={!!teachbackByLesson[item.lesson.lessonId]}
            noLossWeek={!!summary?.softLaunchNoLoss}
            xpRules={summary?.xpRules}
            coachReply={coachReply?.instanceId===item.instanceId?coachReply:null}
            still={!!(reducedMotion || item.lesson.ui.motion==='reduced')}
            isSecondaryBlock={isSecondaryBlock}
            mtpcUsed={mtpcByLesson[item.lesson.lessonId]??0}
            mtpcCapServer={mtpcCapByLesson[item.lesson.lessonId]}
            tutorUsedServer={tutorUsedByInst[item.instanceId]??0}
            blockTotal={activeBlock?.total??4}
            onLockMode={mode=>handleLockMode(item.instanceId,item.lesson.lessonId,mode)}
            onLockQuiz={()=>handleLockQuiz(item.instanceId)}
            onStageLockChange={locked=>{setBookClosedOrQuiz(locked);if(locked) setShowLibrary(false)}}
            onFraudSignal={sig=>handleFraudSignal(item.instanceId,sig)}
            onAskTutor={kind=>handleAskTutor(item.instanceId,kind)}
            onTeachback={text=>handleTeachback(item.instanceId,item.lesson.lessonId,text)}
            onReadingExample={count=>handleReadingExample(item.instanceId,count)}
            onLiveSync={(stage,draft)=>handleLiveSync(item.instanceId,stage,draft)}
            onOpenLibrary={()=>setShowLibrary(true)}/>:
          item===null && <section className="paper"><h2>All caught up!</h2><p>{blocks.length>0 && blocks.every(b=>b.completed)?'You completed all your tuition blocks for today. Come back for your next review.':'Good effort today! Come back tomorrow to continue your next block.'}</p></section>}
        <p role="status">{status}</p>
      </div>
      <aside><h2 className="capitalize mb-3">{name}’s progress</h2>
        {summary && <Progress summary={summary} history={history}/>}</aside>
    </div>
  </main>
}

function Lesson({item,answer,change,send,busy,lockedMode,quizLockedServer,teachbackPassedServer,noLossWeek,xpRules,coachReply,still,isSecondaryBlock,mtpcUsed,mtpcCapServer,tutorUsedServer,blockTotal,onLockMode,onLockQuiz,onStageLockChange,onFraudSignal,onAskTutor,onTeachback,onReadingExample,onLiveSync,onOpenLibrary}:{
  item:Item,answer:string,change:(s:string)=>void,send:()=>void,busy:boolean,
  lockedMode:'fitb'|'mtpc'|null,quizLockedServer:boolean,teachbackPassedServer:boolean,noLossWeek:boolean,xpRules?:XpRules,coachReply:CoachReply|null,still:boolean,isSecondaryBlock:boolean,mtpcUsed:number,mtpcCapServer?:number,tutorUsedServer:number,blockTotal:number,
  onLockMode:(mode:'fitb'|'mtpc')=>Promise<'fitb'|'mtpc'|null>,
  onLockQuiz:()=>Promise<{ok:boolean,error?:string}>,
  onStageLockChange:(locked:boolean)=>void,
  onFraudSignal:(signal:string)=>Promise<void>,
  onAskTutor:(kind:'simpler'|'example')=>Promise<{helpText:string,remaining:number,capped?:boolean}>,
  onTeachback:(summaryText:string)=>Promise<{teachbackId:string,verdict:'pass'|'coach',feedback:string,xpAwarded:number,canProceed:boolean}>,
  onReadingExample:(count:number)=>Promise<ReadingCard>,
  onLiveSync:(stage:'tutor'|'confirm'|'quiz'|'idle',draftAnswer:string)=>void,
  onOpenLibrary:()=>void
}){
  const {lesson:l,prompt:p}=item
  const isRetry=!!item.hint || item.cycle>0
  const showIntroWidgets=!isRetry && item.role==='diagnostic'
  const cards=item.role==='diagnostic' && !isRetry?[item.preStep]:[]
  const widgets=showIntroWidgets?l.widgets:[]
  const total=cards.length+widgets.length
  const [quizLocked,setQuizLocked]=useState(()=>{
    if(total===0 || isRetry || !!lockedMode || quizLockedServer) return true
    try{return sessionStorage.getItem('poi_quiz_lock_'+item.instanceId)==='1'}catch{return false}
  })
  const [rescueDismissed,setRescueDismissed]=useState(()=>{
    if(!isRetry || !item.hint) return true
    try{return sessionStorage.getItem('poi_rescue_seen_'+item.instanceId)==='1'}catch{return false}
  })
  const [step,setStep]=useState(()=>quizLocked?total:0)
  const [confirmStart,setConfirmStart]=useState(false)
  const [lockQuizBusy,setLockQuizBusy]=useState(false)
  const [lockQuizError,setLockQuizError]=useState('')
  const [tbText,setTbText]=useState('')
  const [tbBusy,setTbBusy]=useState(false)
  const [tbResult,setTbResult]=useState<{verdict:'pass'|'coach',feedback:string,xpAwarded:number}|null>(null)
  const [tbCopyMsg,setTbCopyMsg]=useState('')
  const [showVisual,setShowVisual]=useState(false)
  const [showClarify,setShowClarify]=useState(false)
  const [locking,setLocking]=useState(false)
  const [tutorReply,setTutorReply]=useState<string>('')
  const [tutorBusy,setTutorBusy]=useState(false)
  const [tutorLeft,setTutorLeft]=useState(()=>Math.max(0,2-tutorUsedServer))
  const [zhPractice,setZhPractice]=useState({speakDone:false,writeDone:false})
  const blurCount=useRef(0)
  const questionShownAt=useRef(Date.now())
  const fraudTriggered=useRef(false)
  const isReflection=p.kind==='reflection'
  const needsZhPractice=l.language==='zh'
  const zhReady=!needsZhPractice || (zhPractice.speakDone && zhPractice.writeDone)
  const answerLen=[...answer.trim()].length
  const answerReady=isReflection?(answerLen>=3 && [...answer].length<=500):(answerLen>0 && [...answer].length<=500)
  const reduced=useReducedMotion() || l.ui.motion==='reduced'
  const isStretch=item.role==='stretch'
  const canRefresher=!showIntroWidgets && !quizLocked && l.widgets.length>0
  const showingRescue=isRetry && !!item.hint && !rescueDismissed
  const onQuestionStep=step>=total && !showingRescue

  useEffect(()=>{
    onStageLockChange(confirmStart || quizLocked || onQuestionStep)
    return ()=>onStageLockChange(false)
  },[confirmStart,quizLocked,onQuestionStep,item.instanceId])

  useEffect(()=>{
    if((lockedMode || quizLockedServer) && !quizLocked){
      setQuizLocked(true)
      setStep(total)
      setConfirmStart(false)
      try{sessionStorage.setItem('poi_quiz_lock_'+item.instanceId,'1')}catch{}
    }
  },[lockedMode,quizLockedServer,quizLocked,total,item.instanceId])

  useEffect(()=>{
    const stage:'tutor'|'confirm'|'quiz'=onQuestionStep?'quiz':(confirmStart?'confirm':'tutor')
    const draft=onQuestionStep?answer:''
    const tid=window.setTimeout(()=>{
      onLiveSync(stage,draft)
    },450)
    const iv=window.setInterval(()=>{
      if(!document.hidden) onLiveSync(stage,draft)
    },30000)
    return ()=>{clearTimeout(tid);clearInterval(iv)}
  },[onQuestionStep,confirmStart,answer,lockedMode,item.instanceId])

  const fitbEligible=isFitbEligible(p)
  const canChooseMode=!isReflection && !isSecondaryBlock && p.kind==='choice' && fitbEligible && item.cycle===0
  const mtpcCap=mtpcCapServer??Math.max(1,Math.floor(blockTotal/2))
  const mtpcCapped=mtpcUsed>=mtpcCap

  useEffect(()=>{
    setTutorLeft(Math.max(0,2-tutorUsedServer))
  },[tutorUsedServer,item.instanceId])

  useEffect(()=>{
    if(!onQuestionStep) return
    questionShownAt.current=Date.now()
    if(isReflection || lockedMode) return
    if(item.cycle>0 || isSecondaryBlock || p.kind!=='choice' || !fitbEligible){
      const autoMode=p.kind==='choice'?'mtpc':'fitb'
      void onLockMode(autoMode)
    }
  },[onQuestionStep,item.instanceId,lockedMode,isReflection,isSecondaryBlock,p.kind,fitbEligible,item.cycle])

  useEffect(()=>{
    if(!onQuestionStep || isReflection) return
    let awaySince:number|null=null
    const markAway=()=>{if(awaySince===null) awaySince=Date.now()}
    const markBack=()=>{
      if(awaySince!==null){
        if(Date.now()-awaySince>=4000) blurCount.current+=1
        awaySince=null
      }
    }
    const onVis=()=>{if(document.hidden) markAway(); else markBack()}
    document.addEventListener('visibilitychange',onVis)
    window.addEventListener('blur',markAway)
    window.addEventListener('focus',markBack)
    return ()=>{
      document.removeEventListener('visibilitychange',onVis)
      window.removeEventListener('blur',markAway)
      window.removeEventListener('focus',markBack)
    }
  },[onQuestionStep,isReflection,item.instanceId])

  async function chooseMode(mode:'fitb'|'mtpc'){
    if(locking || busy) return
    setLocking(true)
    try{await onLockMode(mode)}finally{setLocking(false)}
  }

  function handlePaste(){
    if(isReflection || fraudTriggered.current) return
    if(blurCount.current>0){
      fraudTriggered.current=true
      void onFraudSignal('tab_switch_paste')
    }
  }

  async function askGemini(kind:'simpler'|'example'){
    if(tutorBusy || busy || tutorLeft<=0) return
    setTutorBusy(true)
    try{
      const res=await onAskTutor(kind)
      setTutorReply(res.helpText)
      setTutorLeft(res.remaining)
    }catch{
      setTutorReply('Gemini Tutor is busy right now — try reading the clue one more time!')
    }finally{setTutorBusy(false)}
  }

  function handleCheck(){
    if(!isReflection && !fraudTriggered.current && blurCount.current>0 && p.text.length>=80 && (Date.now()-questionShownAt.current)<2000){
      fraudTriggered.current=true
      void onFraudSignal('tab_switch_fast')
    }
    send()
  }

  const effectiveMode=isReflection?null:(lockedMode??(p.kind==='choice'?'mtpc':'fitb'))
  const waitingForModeChoice=onQuestionStep && canChooseMode && !lockedMode
  const isStd4=l.yearLevel==='Standard 4'
  const needsTeachback=!isReflection && !isRetry && item.role==='diagnostic' && total>0
  const tbUnlocked=!needsTeachback || tbResult?.verdict==='pass' || teachbackPassedServer

  async function checkTeachback(){
    if(tbBusy || busy || [...tbText.trim()].length<3) return
    setTbBusy(true)
    setTbCopyMsg('')
    setLockQuizError('')
    try{
      const res=await onTeachback(tbText.trim())
      setTbResult({verdict:res.verdict,feedback:res.feedback,xpAwarded:res.xpAwarded})
    }catch{
      setTbResult({verdict:'coach',feedback:'Could not reach Gemini Coach right now — please tap Check again in a moment (0 XP risk).',xpAwarded:0})
    }finally{setTbBusy(false)}
  }

  async function confirmAndLockQuiz(){
    if(lockQuizBusy || busy || !tbUnlocked) return
    setLockQuizBusy(true)
    setLockQuizError('')
    const res=await onLockQuiz()
    setLockQuizBusy(false)
    if(!res.ok){
      setLockQuizError(res.error??'Could not lock the quiz right now — please try again.')
      return
    }
    setConfirmStart(false)
    setQuizLocked(true)
    try{sessionStorage.setItem('poi_quiz_lock_'+item.instanceId,'1')}catch{}
    setStep(total)
  }

  function dismissRescue(){
    setRescueDismissed(true)
    try{sessionStorage.setItem('poi_rescue_seen_'+item.instanceId,'1')}catch{}
  }

  return <section className={'paper lesson '+l.ui.textSize}>
    <div className="flex flex-wrap justify-between items-center gap-3"><span className="tag">{l.subject} · {isReflection?'open reflection':isStretch?'level-up challenge':item.role}</span>
      <div className="flex items-center gap-2">
        {!isReflection && !quizLocked && !confirmStart && <button type="button" className="lib-inline-btn" onClick={onOpenLibrary}>📚 Check Textbook</button>}
        <b>{showingRescue?'💡 Rescue Tutor':item.cycle?'Retry '+item.cycle+' / 2':onQuestionStep?'🔒 Quiz Locked':total>0?'Tutor Step '+(step+1)+' of '+total:'Question'}</b>
      </div></div>
    {isStretch && !isReflection && <div className="stretch-banner" role="note">⭐ LEVEL-UP CHALLENGE — Unlocked for strong accuracy!</div>}
    <h2 className="my-5" lang={l.language}>{l.title}</h2>
    {total>0 && <progress value={step+1} max={total+1} aria-label="Lesson progress"/>}
    <motion.div className="my-6" key={showingRescue?'rescue':confirmStart && needsTeachback?'book-closed':step} initial={reduced?false:{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:0.28}}>
      {showingRescue?<article className="teachback-box space-y-3" role="region" aria-label="Rescue Tutor Hint">
        <span className="tag">💡 Rescue Tutor · Before Your Next Try</span>
        <p className="m-0 font-semibold text-[#133b30]" lang={l.language}>{item.hint}</p>
        <p className="m-0 text-sm text-[#4f6f62]" lang="en">Take 5 seconds to see what to fix — your original tutor notes stay locked, and now you can try a fresh question!</p>
        <div className="flex justify-end">
          <button type="button" className="primary" onClick={dismissRescue}>I understand — Let me try again →</button>
        </div>
      </article>:confirmStart && !onQuestionStep && needsTeachback?<div className="book-closed-banner" lang="en">
        <span className="tag">📕 Book Closed · Smart Reading Check</span>
        <p className="m-0">Notes are hidden for a moment! Explain the logic in your own words below before starting the quiz.</p>
      </div>:step<cards.length?<article className="space-y-3">
        <span className="tag">Think first · Read for Logic</span>
        {!isReflection && <SmartReadingGuide key={item.instanceId} lessonId={l.lessonId} isStd4={isStd4} lessonTitle={l.title} language={l.language} text={cards[step]} onRequestExample={onReadingExample}/>}
        {isReflection && <p lang={l.language}>{cards[step]}</p>}
      </article>:step<total?<Widget reduced={!!reduced} w={widgets[step-cards.length]}/>:
      <div lang={l.language}>
        {canRefresher && <div className="mb-4">
          <button type="button" aria-expanded={showVisual} onClick={()=>setShowVisual(v=>!v)}>{showVisual?'Hide visual guide':'Show visual guide'}</button>
          {showVisual && <div className="mt-3 space-y-3">{l.widgets.map((w,idx)=><Widget key={idx} reduced={!!reduced} w={w}/>)}</div>}
        </div>}
        {item.preStep && item.role!=='diagnostic' && !isRetry && <div className="prestep-callout" lang={l.language}>
          {item.preStep.includes('\n\n')?<strong className="prestep-head">📘 Tutor</strong>:<strong>💡 Quick Rule:</strong>} {item.preStep}
        </div>}
        <QuestionVisual visual={p.visual} reduced={!!reduced}/>
        <p className="question">{p.text}</p>
        {isReflection && <div className="reflect-box" lang="en">
          <p className="reflect-note">💭 Think honestly in your own words! Gemini Coach will guide you if your answer is too short or off-topic (0 XP lost).</p>
          <p className="spoton-tip">✨ <strong>How to earn +50% Spot-On Bonus (+38 XP instead of +25 XP):</strong> 1) Stay on the topic · 2) Explain <em>why</em> clearly · 3) Add a real-life example or next step.</p>
          <p className="reflect-note">👨‍👩‍👦 <strong>Parent note:</strong> Mum &amp; Dad read your Life Quest answers so they can understand your interests and support you.</p>
          {p.clarification && <>
            <button type="button" className={'lang-btn'+(showClarify?' active':'')} aria-expanded={showClarify}
              onClick={()=>setShowClarify(v=>!v)}>
              {showClarify?'Hide simpler explanation':'💬 Quick simpler explanation'}
            </button>
            {showClarify && <p className="clarify-card">{p.clarification}</p>}
          </>}
        </div>}
        <div className="gemini-bar" lang="en">
          <div className="gemini-bar-head">
            <span>🤖 Need help understanding? Ask Gemini Tutor (never gives away the answer)</span>
            <span>{tutorLeft}/2 left</span>
          </div>
          <div className="gemini-bar-btns">
            <button type="button" className="gemini-help-btn" disabled={tutorBusy || busy || tutorLeft<=0} onClick={()=>void askGemini('simpler')}>
              {tutorBusy?'Thinking…':'💬 Explain in simpler words'}
            </button>
            <button type="button" className="gemini-help-btn" disabled={tutorBusy || busy || tutorLeft<=0} onClick={()=>void askGemini('example')}>
              {tutorBusy?'Thinking…':'💡 Give me a similar example'}
            </button>
          </div>
          {tutorReply && <p className="gemini-help-card" role="status"><strong>🤖 Gemini Tutor:</strong> {tutorReply}</p>}
        </div>
        <LanguageSupport language={l.language} text={p.text} support={p.support} requirePractice={needsZhPractice} onPracticeStatus={setZhPractice}/>

        {waitingForModeChoice?<div className="mode-gate" lang="en">
          <div>
            <strong>Choose your answer mode (locked once chosen — no switching!)</strong>
            <p className="m-0 text-sm text-[#4f6f62]">Higher challenge = double XP! {mtpcCapped?'Multiple Choice 50% cap reached for this block — type your answer'+(xpRules?` for +${xpRules.fitb.first} XP!`:'!'):`MTPC used in block: ${mtpcUsed}/${mtpcCap}`}</p>
          </div>
          <div className="mode-grid">
            <button type="button" className="mode-choice-btn" disabled={locking || busy} onClick={()=>void chooseMode('fitb')}>
              <strong>✍️ Fill in the Blank (FITB)</strong>
              <span>{xpRules?modeChoiceLine(xpRules.fitb):''}</span>
            </button>
            <button type="button" className="mode-choice-btn" disabled={locking || busy || mtpcCapped} onClick={()=>void chooseMode('mtpc')}>
              <strong>🔘 Multiple Choice (MTPC)</strong>
              <span>{mtpcCapped?'50% block cap reached':xpRules?modeChoiceLine(xpRules.mtpc):''}</span>
            </button>
          </div>
        </div>:<>
          {!isReflection && effectiveMode && <div className="mode-locked-pill" lang="en">
            {lockedLine(effectiveMode,xpRules?.[effectiveMode],item.cycle,noLossWeek)}
          </div>}
          {p.kind==='choice' && effectiveMode==='mtpc'?(p.options??[]).map((o,i)=><button className="choice" key={o} aria-pressed={answer===o} disabled={busy} onClick={()=>change(o)}>
            <b>{'ABCDEF'[i]}</b>{o}</button>):
            isReflection?<label>Your own words
              <textarea rows={4} maxLength={500} value={answer} disabled={busy}
                placeholder="Write what you really think… there is no right or wrong answer."
                onChange={e=>change(e.target.value)}/>
              <small className="reflect-count">{answerLen < 3 ? 'Write a few words to share your thought' : `${[...answer].length}/500 characters`}</small>
            </label>:
            <label>Your answer (Fill in the Blank)
              <input autoComplete="off" value={answer} disabled={busy} placeholder="Type your exact answer here…"
                onPaste={handlePaste} onChange={e=>change(e.target.value)}/>
            </label>}
        </>}

        {needsZhPractice && <div className={'zh-gate'+(zhReady?' ready':'')} role="status" lang="en">
          {zhReady?'✓ Verbal & Writing practice complete — ready to check your answer!':
            `Complete both before checking answer: ${zhPractice.speakDone?'✓':'○'} Verbal Practice · ${zhPractice.writeDone?'✓':'○'} Writing Pad (2+ strokes)`}
        </div>}
      </div>}
    </motion.div>
    {confirmStart && !onQuestionStep && <div className="quiz-confirm-box" role="alertdialog" aria-label="Confirm starting quiz" lang="en">
      {needsTeachback && <div className="teachback-box">
        <strong>🧠 Close the Book &amp; Teach It Back (+10 XP Smart Reader Bonus)</strong>
        <p>Tell a friend in 1 simple sentence (your own words): what is the main rule you just learned?</p>
        <textarea rows={2} maxLength={300} value={tbText} disabled={tbBusy || busy}
          placeholder="Example: I learned that…"
          onPaste={e=>{e.preventDefault();setTbCopyMsg('No pasting here — use your own words!')}}
          onChange={e=>setTbText(e.target.value)}/>
        {tbCopyMsg && <small className="text-[#9b1c1c] font-bold">{tbCopyMsg}</small>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <small className="text-[#5a370a]">0 XP risk · English, BM, or Chinese all accepted</small>
          <button type="button" className="gemini-help-btn" disabled={tbBusy || busy || [...tbText.trim()].length<3} onClick={()=>void checkTeachback()}>
            {tbBusy?'Checking your logic…':tbResult?.verdict==='pass'?'✓ Checked!':'🧠 Check My Understanding (+10 XP)'}
          </button>
        </div>
        {tbResult && <p className={'teachback-feedback '+(tbResult.verdict==='pass'?'ok':'coach')} role="status">
          {tbResult.xpAwarded>0?`🌟 +${tbResult.xpAwarded} XP Smart Reader Bonus! `:''}{tbResult.feedback}
        </p>}
      </div>}
      <strong>🔒 Are you sure you understand everything?</strong>
      <p>Once you enter the quiz, the tutor notes and flashcards will be <strong>locked</strong> — you will <strong>not</strong> be able to go back to check answers.</p>
      <div className="quiz-confirm-actions">
        <button type="button" disabled={busy || lockQuizBusy} onClick={()=>{setConfirmStart(false);setLockQuizError('');setStep(0)}}>← Review Tutor Again</button>
        <button type="button" className="primary" disabled={busy || lockQuizBusy || !tbUnlocked} onClick={()=>void confirmAndLockQuiz()}>{lockQuizBusy?'Locking Quiz…':'🔒 Yes, Lock & Start Quiz →'}</button>
      </div>
      {!tbUnlocked && <small className="text-[#5a370a]">Complete the 1-sentence check above to unlock the quiz.</small>}
      {lockQuizError && <small className="text-[#9b1c1c] font-bold" role="alert">{lockQuizError}</small>}
    </div>}
    {isReflection && onQuestionStep && <CoachNote note={coachReply} still={still}/>}
    {!showingRescue && <div className="flex gap-3 justify-end">
      {step>0 && !onQuestionStep && !quizLocked && <button disabled={busy} onClick={()=>{setConfirmStart(false);setStep(step-1)}}>Back</button>}
      {step<total?(!confirmStart && <button className="primary" onClick={()=>{if(step+1===total) setConfirmStart(true); else setStep(step+1)}}>{step+1===total?(needsTeachback?'I understand — Try Book-Closed Teach-Back':'I understand — Ready for Quiz'):'Continue'} →</button>):
        <button className="primary" disabled={busy || waitingForModeChoice || !zhReady || !answerReady} onClick={handleCheck}>{isReflection?(busy?'Sending…':'Share my thoughts →'):'Check answer'}</button>}
    </div>}
  </section>
}
const isDemoPath=window.location.pathname==='/demo' || window.location.pathname==='/demo/'
const isParentPath=window.location.pathname==='/parent' || window.location.pathname==='/parent/'
createRoot(document.getElementById('root')!).render(isDemoPath?<DemoPreview/>:isParentPath?<ParentTracker/>:<App/>)
if('serviceWorker' in navigator && window.isSecureContext){
  window.addEventListener('load',()=>{void navigator.serviceWorker.register('/sw.js').catch(()=>{})})
}
