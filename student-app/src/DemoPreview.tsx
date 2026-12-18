import {useEffect,useState} from 'react'
import {useReducedMotion} from 'motion/react'
import {api} from './data'
import type {PromptSupport,QuestionVisual as QVis,ScheduleSummary} from './data'
import type {LessonUI,WidgetReference} from '../animation-widgets/widget-interfaces'
import {Widget} from './Widgets'
import {QuestionVisual} from './QuestionVisual'
import {LanguageSupport} from './LanguageSupport'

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

function splitReadingChunks(text:string):string[]{
  const clean=text.trim()
  if(!clean) return []
  const bySentence=clean.split(/(?<=[.!?。！？;；])\s+|(?:\s*[→—]\s*)/).map(s=>s.trim()).filter(Boolean)
  if(bySentence.length>=2) return bySentence.slice(0,4)
  const byHinge=clean.split(/\s+(?=(?:because|so that|therefore|which means|then|when|if|kerana|supaya|menyebabkan|sehingga|lalu)\b)/i).map(s=>s.trim()).filter(Boolean)
  if(byHinge.length>=2) return byHinge.slice(0,4)
  return [clean]
}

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

  useEffect(()=>{
    const c=new AbortController()
    setLoading(true)
    api<{lessons:DemoLesson[],schedules?:Record<string,ScheduleSummary>}>('demo/lessons',undefined,undefined,c.signal)
      .then(d=>{
        setError('')
        setLessons(d.lessons)
        setSchedules(d.schedules??{})
        const first=d.lessons.find(l=>l.yearLevel==='Standard 4')??d.lessons[0]
        if(first){
          setLevel(first.yearLevel)
          setLessonId(first.lessonId)
        }
        setLoading(false)
      })
      .catch(()=>{
        if(c.signal.aborted) return
        setError('Demo preview is unavailable on this environment.')
        setLoading(false)
      })
    return ()=>c.abort()
  },[])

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
      <a className="demo-link" href="/">Open student login →</a>
    </header>

    <div className="notice demo-banner">
      <strong>Read-only Parent Demo Mode:</strong> Mirrors the exact 3-step student tuition flow (<strong>1. Smart Reading Tutor → 2. Book-Closed Teach-Back &amp; Quiz Lock → 3. Quiz</strong>) without changing any student XP or progress.
    </div>

    {loading && !error && <section className="paper"><p role="status">Loading demo lessons…</p></section>}
    {error && <section className="paper"><p role="alert">{error}</p></section>}

    {!loading && !error && <>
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
          {!isReflection ? <div className="smart-read-box" lang="en">
            <div className="smart-read-title">
              {isStd4?'🧠 Smart Reading Habit: Read → Picture → Tell':'🧠 Smart Reading Habit: Question → Chain → What-If'}
            </div>
            {!isStd4 && <p className="smart-focus-q"><strong>1. Focus Question:</strong> How or why does <em>{current.title}</em> work?</p>}
            <div className="smart-chunks" lang={current.language}>
              {splitReadingChunks(q.preStep).map((ch,idx)=><div key={idx} className="smart-chunk">
                <span className="smart-chunk-num">{idx+1}</span>
                <span>{ch}</span>
              </div>)}
            </div>
            <p className="smart-cue">
              {isStd4
                ?'💡 Picture this in your head! Before the quiz, you’ll explain this rule in 1 simple sentence (+10 XP bonus).'
                :'💡 Trace the Cause → Rule → Result, and ask: “What if one condition changes?” You’ll explain it in 1–2 own words before the quiz (+10 XP bonus).'}
            </p>
          </div> : <p lang={current.language}>{q.preStep}</p>}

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
          <div className="confirm-quiz-box" lang="en">
            <div className="teachback-box">
              <div className="teachback-head">
                <strong>🧠 Quick Teach-Back (+10 XP Smart Reader Bonus · 0 XP Risk)</strong>
                <span className="tag">Step 1 of 2</span>
              </div>
              <p className="m-0 text-sm">
                {isStd4
                  ?'Pretend you are teaching a friend! In 1 simple sentence, what is the main idea or rule you just learned?'
                  :'In 1–2 sentences of your own words, explain the main rule or cause → effect logic you just read.'}
              </p>
              <textarea rows={2} value={tbText}
                placeholder={isStd4?'Example: To compare big numbers, check the biggest place value first…':'Example: Because the rule works by…, changing one part causes…'}
                onPaste={e=>{e.preventDefault();setTbPasteBlocked(true)}}
                onChange={e=>{setTbText(e.target.value);if(tbPasteBlocked) setTbPasteBlocked(false)}}/>
              {tbPasteBlocked && <p className="m-0 text-xs text-[#a15c00]" role="status">Paste is turned off here—type a quick sentence in your own words!</p>}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="primary" disabled={tbText.trim().length<3}
                  onClick={()=>setTbResult(checkDemoTeachback(tbText,q.preStep))}>
                  ✨ Check My Understanding (Demo)
                </button>
                <span className="text-xs text-[#4f6f62]">Demo preview · no XP saved</span>
              </div>
              {tbResult && <div className={'teachback-feedback '+tbResult.verdict} role="status">
                <strong>{tbResult.verdict==='pass'?'🌟 Smart Reader! (+10 XP Bonus)':'💡 Quick Coach Tip:'}</strong> {tbResult.feedback}
              </div>}
            </div>
            <strong>🔒 Ready to lock into the quiz?</strong>
            <p className="m-0">Once the student confirms in the live app, <b>tutor notes lock server-side</b> and cannot be reopened until the question is answered.</p>
            {stage==='teachback' && <div className="controls">
              <button type="button" onClick={()=>setStage('tutor')}>← Review Tutor Again</button>
              <button type="button" className="primary" onClick={()=>setStage('quiz')}>🔒 Yes, Lock &amp; Start Quiz →</button>
            </div>}
          </div>
        </div>}

        {(stage==='quiz' || stage==='all') && <div lang={current.language}>
          {stage==='all' && <span className="tag mb-3 inline-block">Step {hasTeachback?3:2} · Quiz Question</span>}
          {q.preStep && q.role!=='diagnostic' && !isReflection && stage==='quiz' && <div className="prestep-callout" lang={current.language}>
            <strong>💡 Quick Rule:</strong> {q.preStep}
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
