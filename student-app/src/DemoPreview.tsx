import {useEffect,useState} from 'react'
import {useReducedMotion} from 'motion/react'
import {ApiError,api} from './data'
import type {PromptSupport,QuestionVisual as QVis,ScheduleSummary} from './data'
import type {LessonUI,WidgetReference} from '../animation-widgets/widget-interfaces'
import {Widget} from './Widgets'
import {QuestionVisual} from './QuestionVisual'
import {LanguageSupport} from './LanguageSupport'
import {SmartReadingGuide} from './SmartReadingGuide'
import {browserLockStore,createDemoLockController} from './demoLock'

type DemoQuestion={
  questionId:string,role:string,preStep:string,
  prompt:{kind:'choice'|'text'|'reflection',text:string,options?:string[],clarification?:string,support?:PromptSupport,visual?:QVis}
}
type DemoLesson={
  lessonId:string,version:number,curriculum:string,edition:string,yearLevel:string,subject:string,
  language:string,spCode:string,textbookRef:string,title:string,ui:LessonUI,widgets:WidgetReference[],
  questions:DemoQuestion[]
}

const LEVELS=[
  {yearLevel:'Standard 4',label:'Standard 4 (KSSR)'},
  {yearLevel:'Tingkatan 1',label:'Tingkatan 1 (KP2027)'}
]



function checkDemoTeachback(text:string,preStep:string):{verdict:'pass'|'coach',feedback:string,xpAwarded:number}{
  const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g,' ').trim()
  const trimmed=text.trim()
  const normUser=norm(trimmed)
  const normPre=norm(preStep)
  const isCopied=normUser.length>=22 && normPre.includes(normUser)
  const isCjk=/[\u4e00-\u9fff]/.test(trimmed)
  const wordCount=normUser.split(/\s+/).filter(Boolean).length
  const lowEffort=/^(idk|dunno|don t know|nothing|none|ok|okay|yes|no|test|hi|hello|asdf+|qwerty+)$/.test(normUser)
    || (isCjk ? trimmed.replace(/\s+/g,'').length<4 : (wordCount<4 || normUser.length<14))
  if(isCopied) return {verdict:'coach',feedback:'Try closing the notes and saying it in your own words instead of copying the exact line—even short, simple words count!',xpAwarded:0}
  if(lowEffort) return {verdict:'coach',feedback:'Add a bit more so I can see the logic! In 1 short sentence, tell me WHAT the main rule is or WHY it works.',xpAwarded:0}
  return {verdict:'pass',feedback:'🌟 Nice! You explained the core idea in your own words — in the live app, Gemini checks the logic and awards +10 XP Smart Reader Bonus!',xpAwarded:10}
}

export function DemoPreview(){
  const [lessons,setLessons]=useState<DemoLesson[]>([])
  const [schedules,setSchedules]=useState<Record<string,ScheduleSummary>>({})
  const [loading,setLoading]=useState(true)
  const [needsParentAuth,setNeedsParentAuth]=useState(false)
  const [passcode,setPasscode]=useState('')
  const [authError,setAuthError]=useState('')
  const [authBusy,setAuthBusy]=useState(false)
  const [logoutFailed,setLogoutFailed]=useState(false)
  const [error,setError]=useState('')
  const [level,setLevel]=useState('Standard 4')
  const [lessonId,setLessonId]=useState('')
  const [qIdx,setQIdx]=useState(0)
  const [stage,setStage]=useState<'tutor'|'teachback'|'quiz'|'all'>('tutor')
  const [showBreak,setShowBreak]=useState(false)
  const [showWeek,setShowWeek]=useState(false)
  const [showClarify,setShowClarify]=useState(false)
  const [picked,setPicked]=useState('')
  const [tbText,setTbText]=useState('')
  const [tbPasteBlocked,setTbPasteBlocked]=useState(false)
  const [tbResult,setTbResult]=useState<{verdict:'pass'|'coach',feedback:string,xpAwarded:number}|null>(null)
  const reducedMotion=useReducedMotion()

  // R4 fix 3b: content loads / logins started before a Lock can never restore content or unlock the view.
  const [lockCtl]=useState(()=>createDemoLockController<{lessons:DemoLesson[],schedules?:Record<string,ScheduleSummary>}>({
    fetchContent:signal=>api<{lessons:DemoLesson[],schedules?:Record<string,ScheduleSummary>}>('demo/lessons',undefined,undefined,signal),
    login:code=>api('parent/login',{passcode:code}),
    logout:()=>api('parent/logout',{}),
    isAuthError:e=>e instanceof ApiError && e.status===401,
    store:browserLockStore()
  },{
    onLoadStart:()=>{
      setLoading(true)
      setError('')
    },
    onContent:d=>{
      setNeedsParentAuth(false)
      setError('')
      setLessons(d.lessons)
      setSchedules(d.schedules??{})
      const first=d.lessons.find(l=>l.yearLevel==='Standard 4')??d.lessons[0]
      if(first){
        setLevel(first.yearLevel)
        setLessonId(first.lessonId)
      }
      setLoading(false)
    },
    onNeedsAuth:()=>{
      setNeedsParentAuth(true)
      setLoading(false)
    },
    onLoadError:()=>{
      setError('Demo preview is unavailable on this environment.')
      setLoading(false)
    },
    onExternalLock:()=>{
      setLessons([])
      setNeedsParentAuth(true)
      setLoading(false)
    }
  }))

  useEffect(()=>{
    lockCtl.load()
    const unwatch=lockCtl.watch()
    return ()=>{ unwatch(); lockCtl.dispose() }
  },[lockCtl])

  const LOGOUT_FAILED_MSG='Demo view is hidden, but the server could not end the parent sign-in yet. Press Retry Lock Session to finish signing out before you reload or close this tab.'

  async function unlockDemo(e:React.FormEvent){
    e.preventDefault()
    if(!passcode.trim() || authBusy) return
    setAuthBusy(true)
    setAuthError('')
    setLogoutFailed(false)
    try{
      const result=await lockCtl.unlock(passcode.trim())
      setPasscode('')
      if(result==='stale-logout-failed'){
        setLogoutFailed(true)
        setAuthError(LOGOUT_FAILED_MSG)
      }
    }catch(err){
      setAuthError(err instanceof ApiError && err.status===429?'Too many tries — wait a moment and try again.':'Wrong parent passcode.')
    }finally{
      setAuthBusy(false)
    }
  }

  async function lockDemo(){
    // Hide demo content immediately before awaiting network logout
    setLessons([])
    setNeedsParentAuth(true)
    setLoading(false)
    setAuthBusy(true)
    setAuthError('')
    setLogoutFailed(false)
    const ok=await lockCtl.lock()
    if(!ok){
      setLogoutFailed(true)
      setAuthError(LOGOUT_FAILED_MSG)
    }
    setAuthBusy(false)
  }

  const levelLessons=lessons.filter(l=>l.yearLevel===level)
  const current=levelLessons.find(l=>l.lessonId===lessonId)??levelLessons[0]
  const q=current?.questions[qIdx]
  const reduced=!!(reducedMotion || current?.ui.motion==='reduced')
  const isStd4=current?.yearLevel==='Standard 4'
  const isReflection=q?.prompt.kind==='reflection'
  const hasTeachback=!isReflection && q?.role==='diagnostic'

  function resetQuestionState(nextRole?:string,nextKind?:string){
    setShowClarify(false)
    setPicked('')
    setTbText('')
    setTbPasteBlocked(false)
    setTbResult(null)
    if(stage!=='all'){
      setStage(nextKind==='reflection'?'quiz':nextRole==='diagnostic'?'tutor':'quiz')
    }
  }
  function selectLevel(nextLevel:string){
    setLevel(nextLevel)
    setShowBreak(false)
    setShowWeek(false)
    setQIdx(0)
    const first=lessons.find(l=>l.yearLevel===nextLevel)
    setLessonId(first?first.lessonId:'')
    const fq=first?.questions[0]
    resetQuestionState(fq?.role,fq?.prompt.kind)
  }
  function selectLesson(id:string){
    setLessonId(id)
    setShowBreak(false)
    setShowWeek(false)
    setQIdx(0)
    const found=lessons.find(l=>l.lessonId===id)
    const fq=found?.questions[0]
    resetQuestionState(fq?.role,fq?.prompt.kind)
  }
  function selectQ(idx:number){
    setShowBreak(false)
    setShowWeek(false)
    setQIdx(idx)
    const nextQ=current?.questions[idx]
    resetQuestionState(nextQ?.role,nextQ?.prompt.kind)
  }
  const activeSchedule=schedules[level]

  return <main className="space-y-5">
    <header>
      <div className="brand">
        <svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
          <rect width="44" height="44" fill="#165747" rx="14"/>
          <path d="M8 15Q15 13 21 19V34Q14 28 8 30M36 15Q29 13 23 19V34Q30 28 36 30" fill="#f8f6e9"/>
          <circle cx="22" cy="11" r="5" fill="#f4bb4d"/>
        </svg>
        Poi <h1 className="text-base font-medium m-0 inline">Parent Demo Preview</h1>
      </div>
      <div className="row" style={{gap:'8px',alignItems:'center'}}>
        {!needsParentAuth && <button type="button" className="demo-link" style={{cursor:'pointer',background:'transparent'}} disabled={authBusy} onClick={lockDemo}>🔒 Lock Demo</button>}
        <a className="demo-link" href="/">Open student login →</a>
      </div>
    </header>

    <div className="notice demo-banner">
      <strong>Read-only Parent Demo Mode:</strong> Mirrors the exact 3-step student tuition flow (<strong>1. Smart Reading Tutor → 2. Book-Closed Teach-Back &amp; Quiz Lock → 3. Quiz</strong>) without changing any student XP or progress.
    </div>

    {loading && !error && !needsParentAuth && <section className="paper"><p role="status">Loading demo lessons…</p></section>}
    {needsParentAuth && <section className="paper space-y-4" aria-label="Parent Demo Passcode">
      <h2 className="m-0">🔒 Parent Passcode Required</h2>
      <p className="m-0 text-sm text-[#4f6f62]">Parent Demo Preview is locked so John and Joseph cannot peek at upcoming quiz or retention questions. Enter your parent passcode to unlock.</p>
      <form className="flex flex-wrap gap-3 items-end" onSubmit={unlockDemo}>
        <label className="flex-1 min-w-[200px]">Parent passcode
          <input type="password" inputMode="numeric" autoComplete="current-password" value={passcode} disabled={authBusy}
            placeholder="Enter parent passcode" onChange={e=>setPasscode(e.target.value)}/>
        </label>
        <button type="submit" className="primary" disabled={authBusy || !passcode.trim()}>{authBusy?'Unlocking…':'Unlock Demo →'}</button>
      </form>
      {authError && <div role="alert" className="space-y-2">
        <p className="text-[#9b1c1c] font-bold m-0">{authError}</p>
        {logoutFailed && <button type="button" disabled={authBusy} onClick={lockDemo}>{authBusy?'Locking…':'Retry Lock Session'}</button>}
      </div>}
    </section>}
    {error && !needsParentAuth && <section className="paper"><p role="alert">{error}</p></section>}

    {!loading && !error && !needsParentAuth && <>
      <section className="paper demo-controls space-y-4">
        <div className="demo-row" role="group" aria-label="Select year level">
          {LEVELS.map(lv=><button key={lv.yearLevel} type="button"
            className={level===lv.yearLevel?'primary':''}
            aria-pressed={level===lv.yearLevel}
            onClick={()=>selectLevel(lv.yearLevel)}>{lv.label}</button>)}
        </div>

        {current ? <>
          <div className="demo-row" role="group" aria-label="Select subject">
            {levelLessons.map(l=>{
              const label=l.subject==='Life Quest'
                ?(l.lessonId.includes('_sat_')?'Life Quest · Sat':l.lessonId.includes('_sun_')?'Life Quest · Sun':l.subject)
                :l.subject
              return <button key={l.lessonId} type="button"
                className={!showBreak && !showWeek && current.lessonId===l.lessonId?'primary':''}
                aria-pressed={!showBreak && !showWeek && current.lessonId===l.lessonId}
                onClick={()=>selectLesson(l.lessonId)}>{label} ({l.questions.length} Qs)</button>
            })}
            <button type="button" className={showWeek?'primary':''} aria-pressed={showWeek}
              onClick={()=>{setShowWeek(w=>!w);setShowBreak(false)}}><span aria-hidden="true">📅</span> Weekly Schedule (Mon–Sun)</button>
            <button type="button" className={showBreak?'primary':''} aria-pressed={showBreak}
              onClick={()=>{setShowBreak(b=>!b);setShowWeek(false)}}><span aria-hidden="true">☕</span> Preview 5-Min Brain Break</button>
          </div>

          {!showBreak && !showWeek && <div className="demo-qnav" role="group" aria-label="Jump to question">
            {current.questions.map((item,idx)=><button key={item.questionId} type="button"
              className={'pill'+(qIdx===idx?' active':'')}
              aria-pressed={qIdx===idx}
              onClick={()=>selectQ(idx)}>Q{idx+1} · {item.role==='stretch'?<><span aria-hidden="true">⭐</span> stretch</>:item.role}</button>)}
          </div>}
        </>:<p role="status">No published lessons found for {level}.</p>}
      </section>

      {showWeek && activeSchedule?<section className="paper space-y-4">
        <div className="flex flex-wrap justify-between gap-2 items-center">
          <span className="tag">{level} · Confirmed Mon–Sun Tuition Schedule</span>
          <button type="button" onClick={()=>setShowWeek(false)}>Back to lesson →</button>
        </div>
        <div className="week-grid">
          {activeSchedule.week.map(d=><div key={d.dow} className={'week-card'+(d.dow===activeSchedule.today.dow?' today':'')}>
            <div className="week-head">
              <strong>{d.dayName}</strong>
              <span className="tag">{d.mode==='life-quest'?'60m Life Quest':d.mode==='booster'?'Mastery Booster':'2 × 45m'}</span>
            </div>
            {d.blocks.map((b,i)=><div key={b.subject+'-'+i} className={'slot-chip '+b.tier}>
              <div>{d.blocks.length>1?(i===0?'1. Prime (45m)':'2. Secondary (45m)'):'Life Quest (60m)'} · <strong>{b.subject}</strong></div>
              <small>{b.style}</small>
            </div>)}
            {d.alternatingNote && <p className="schedule-note m-0">{d.alternatingNote}</p>}
          </div>)}
        </div>
      </section>:current && (showBreak?<section className="paper brain-break">
        <span className="tag" role="status">5-Minute Brain Break (Preview)</span>
        <h2 className="my-3">Great job finishing {current.subject}!</h2>
        <p>Stand up, stretch your shoulders, drink some water, and rest your eyes before starting your next subject block.</p>
        <div className="break-clock" aria-live="off">05:00</div>
        <div className="controls">
          <button type="button" className="primary" onClick={()=>setShowBreak(false)}>Back to lesson →</button>
        </div>
      </section>:q && <section className={'paper lesson '+current.ui.textSize}>
        <div className="flex flex-wrap justify-between gap-3">
          <span className="tag">{current.subject} · {q.role==='stretch'?'level-up challenge':q.role}</span>
          <b>Question {qIdx+1} of {current.questions.length}</b>
        </div>
        {q.role==='stretch' && <div className="stretch-banner" role="note"><span aria-hidden="true">⭐</span> LEVEL-UP CHALLENGE — Unlocked automatically for ≥75% first-try accuracy</div>}
        <h2 className="my-4" lang={current.language}>{current.title}</h2>
        <p className="demo-meta">{current.curriculum} · {current.spCode} · {current.textbookRef}</p>

        <div className="demo-qnav my-4" role="group" aria-label="Preview student flow step">
          <button type="button" className={'pill'+(stage==='tutor'?' active':'')} aria-pressed={stage==='tutor'} onClick={()=>setStage('tutor')}>
            1. 📚 Learn First (Tutor)
          </button>
          {hasTeachback && <button type="button" className={'pill'+(stage==='teachback'?' active':'')} aria-pressed={stage==='teachback'} onClick={()=>setStage('teachback')}>
            2. 📕 Book-Closed Teach-Back
          </button>}
          <button type="button" className={'pill'+(stage==='quiz'?' active':'')} aria-pressed={stage==='quiz'} onClick={()=>setStage('quiz')}>
            {hasTeachback?'3. ':'2. '}📝 Quiz
          </button>
          <button type="button" className={'pill'+(stage==='all'?' active':'')} aria-pressed={stage==='all'} onClick={()=>setStage('all')}>
            👀 Show All
          </button>
        </div>

        {(stage==='tutor' || stage==='all') && <article className="mb-5 space-y-4">
          <span className="tag">Step 1 · Think first · Read for Logic</span>
          {!isReflection ? <SmartReadingGuide key={current.lessonId+'-'+q.questionId+'-'+level} lessonId={current.lessonId} isStd4={isStd4} lessonTitle={current.title} language={current.language} text={q.preStep} isDemo/> : <p lang={current.language}>{q.preStep}</p>}

          {current.widgets.length>0 && <div className="space-y-3">
            <span className="tag">🎬 Interactive Unit Teaching Animation</span>
            {current.widgets.map((w,i)=><Widget key={current.lessonId+'-'+i} reduced={reduced} w={w}/>)}
          </div>}

          {stage==='tutor' && <div className="controls">
            <button type="button" className="primary" onClick={()=>setStage(hasTeachback?'teachback':'quiz')}>
              {hasTeachback?'I understand — Try Book-Closed Teach-Back →':'I understand — Open Quiz →'}
            </button>
          </div>}
        </article>}

        {(stage==='teachback' || (stage==='all' && hasTeachback)) && hasTeachback && <div className="mb-5 space-y-3">
          <div className="book-closed-banner" lang="en">
            <span className="tag">📕 Book Closed · Smart Reading Check</span>
            <p className="m-0">Notes are hidden for a moment! Explain the logic in your own words below before starting the quiz.</p>
          </div>
          <div className="quiz-confirm-box" lang="en">
            <div className="teachback-box">
              <strong>🧠 Close the Book &amp; Teach It Back (+10 XP Smart Reader Bonus)</strong>
              <p>Tell a friend in 1 simple sentence (your own words): what is the main rule you just learned?</p>
              <textarea rows={2} value={tbText}
                placeholder="Example: I learned that…"
                onPaste={e=>{e.preventDefault();setTbPasteBlocked(true)}}
                onChange={e=>{setTbText(e.target.value);if(tbPasteBlocked) setTbPasteBlocked(false)}}/>
              {tbPasteBlocked && <small className="text-[#9b1c1c] font-bold" role="status">No pasting here — use your own words!</small>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <small className="text-[#5a370a]">0 XP risk · English, BM, or Chinese all accepted (Demo: no XP saved)</small>
                <button type="button" className="gemini-help-btn" disabled={tbText.trim().length<3}
                  onClick={()=>setTbResult(checkDemoTeachback(tbText,q.preStep))}>
                  {tbResult?.verdict==='pass'?'✓ Checked!':'🧠 Check My Understanding (+10 XP)'}
                </button>
              </div>
              {tbResult && <p className={'teachback-feedback '+(tbResult.verdict==='pass'?'ok':'coach')} role="status">
                {tbResult.xpAwarded>0?'🌟 +10 XP Smart Reader Bonus! ':''}{tbResult.feedback}
              </p>}
            </div>
            <strong>🔒 Are you sure you understand everything?</strong>
            <p>Once you enter the quiz, the tutor notes and flashcards will be <strong>locked</strong> — you will <strong>not</strong> be able to go back to check answers.</p>
            {stage==='teachback' && <div className="quiz-confirm-actions">
              <button type="button" onClick={()=>setStage('tutor')}>← Review Tutor Again</button>
              <button type="button" className="primary" onClick={()=>setStage('quiz')}>🔒 Yes, Lock &amp; Start Quiz →</button>
            </div>}
          </div>
        </div>}

        {(stage==='quiz' || stage==='all') && <div lang={current.language}>
          {stage==='all' && <span className="tag mb-3 inline-block">Step {hasTeachback?3:2} · Quiz Question</span>}
          {q.preStep && q.role!=='diagnostic' && !isReflection && stage==='quiz' && <div className="prestep-callout" lang={current.language}>
            {q.preStep.includes('\n\n')?<strong className="prestep-head">📘 Tutor</strong>:<strong>💡 Quick Rule:</strong>} {q.preStep}
          </div>}
          <QuestionVisual key={current.lessonId+'-'+q.questionId} visual={q.prompt.visual} reduced={reduced}/>
          <p className="question">{q.prompt.text}</p>
          {isReflection && <div className="reflect-box" lang="en">
            <p className="reflect-note">💭 No right or wrong answer — student shares what they honestly think in their own words (saved for character &amp; interest insights).</p>
            {q.prompt.clarification && <>
              <button type="button" className={'lang-btn'+(showClarify?' active':'')} aria-expanded={showClarify}
                onClick={()=>setShowClarify(v=>!v)}>
                {showClarify?'Hide simpler explanation':'💬 Confused? Explain in simpler words'}
              </button>
              {showClarify && <p className="clarify-card">{q.prompt.clarification}</p>}
            </>}
          </div>}
          <LanguageSupport key={'lang-'+current.lessonId+'-'+q.questionId} language={current.language} text={q.prompt.text} support={q.prompt.support} requirePractice={current.language==='zh'}/>
          {q.prompt.kind==='choice'?(q.prompt.options??[]).map((o,i)=><button type="button" className="choice" key={o}
            aria-pressed={picked===o} onClick={()=>setPicked(o)}>
            <b>{'ABCDEF'[i]}</b>{o}</button>):
            isReflection?<label lang="en">Student own-words reflection preview
              <textarea rows={4} value={picked} placeholder="Demo preview — students type their own real thoughts here (not graded right/wrong)" onChange={e=>setPicked(e.target.value)}/>
            </label>:
            <label lang="en">Student text input preview<input autoComplete="off" value={picked} placeholder="Demo preview — typing here is not graded or saved" onChange={e=>setPicked(e.target.value)}/></label>}
        </div>}

        <div className="flex flex-wrap gap-3 justify-between mt-6">
          <button type="button" disabled={qIdx===0} onClick={()=>selectQ(qIdx-1)}>← Previous question</button>
          <button type="button" className="primary" disabled={qIdx>=current.questions.length-1} onClick={()=>selectQ(qIdx+1)}>Next question →</button>
        </div>
      </section>)}
    </>}
  </main>
}
