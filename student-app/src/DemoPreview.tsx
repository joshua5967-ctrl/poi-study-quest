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

export function DemoPreview(){
  const [lessons,setLessons]=useState<DemoLesson[]>([])
  const [schedules,setSchedules]=useState<Record<string,ScheduleSummary>>({})
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [level,setLevel]=useState('Standard 4')
  const [lessonId,setLessonId]=useState('')
  const [qIdx,setQIdx]=useState(0)
  const [showIntro,setShowIntro]=useState(false)
  const [showBreak,setShowBreak]=useState(false)
  const [showWeek,setShowWeek]=useState(false)
  const [showClarify,setShowClarify]=useState(false)
  const [picked,setPicked]=useState('')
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

  function selectLevel(nextLevel:string){
    setLevel(nextLevel)
    setShowBreak(false)
    setShowIntro(false)
    setShowClarify(false)
    setPicked('')
    setQIdx(0)
    const first=lessons.find(l=>l.yearLevel===nextLevel)
    setLessonId(first?first.lessonId:'')
  }
  function selectLesson(id:string){
    setLessonId(id)
    setShowBreak(false)
    setShowWeek(false)
    setShowIntro(false)
    setShowClarify(false)
    setPicked('')
    setQIdx(0)
  }
  function selectQ(idx:number){
    setShowBreak(false)
    setShowWeek(false)
    setShowClarify(false)
    setQIdx(idx)
    setPicked('')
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
      <strong>Read-only Parent Demo Mode:</strong> Browse every year level, subject, animation, language helper, and question freely without answering or changing real student progress.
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
          <button type="button" onClick={()=>setShowWeek(false)}>Back to questions →</button>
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
          <button type="button" className="primary" onClick={()=>setShowBreak(false)}>Back to questions →</button>
        </div>
      </section>:q && <section className={'paper lesson '+current.ui.textSize}>
        <div className="flex flex-wrap justify-between gap-3">
          <span className="tag">{current.subject} · {q.role==='stretch'?'level-up challenge':q.role}</span>
          <b>Question {qIdx+1} of {current.questions.length}</b>
        </div>
        {q.role==='stretch' && <div className="stretch-banner" role="note"><span aria-hidden="true">⭐</span> LEVEL-UP CHALLENGE — Unlocked automatically for ≥75% first-try accuracy</div>}
        <h2 className="my-4" lang={current.language}>{current.title}</h2>
        <p className="demo-meta">{current.curriculum} · {current.spCode} · {current.textbookRef}</p>

        <div className="my-4">
          <button type="button" aria-expanded={showIntro} onClick={()=>setShowIntro(v=>!v)}>
            {showIntro?'Hide unit teaching animation':'Show unit teaching animation'}
          </button>
          {showIntro && <div className="mt-3 space-y-3">
            {current.widgets.map((w,i)=><Widget key={current.lessonId+'-'+i} reduced={reduced} w={w}/>)}
          </div>}
        </div>

        <article className="mb-4">
          <span className="tag">Think first (pre-step)</span>
          <p lang={current.language}>{q.preStep}</p>
        </article>

        <div lang={current.language}>
          <QuestionVisual key={current.lessonId+'-'+q.questionId} visual={q.prompt.visual} reduced={reduced}/>
          <p className="question">{q.prompt.text}</p>
          {q.prompt.kind==='reflection' && <div className="reflect-box" lang="en">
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
            q.prompt.kind==='reflection'?<label lang="en">Student own-words reflection preview
              <textarea rows={4} value={picked} placeholder="Demo preview — students type their own real thoughts here (not graded right/wrong)" onChange={e=>setPicked(e.target.value)}/>
            </label>:
            <label lang="en">Student text input preview<input autoComplete="off" value={picked} placeholder="Demo preview — typing here is not graded or saved" onChange={e=>setPicked(e.target.value)}/></label>}
        </div>

        <div className="flex flex-wrap gap-3 justify-between mt-6">
          <button type="button" disabled={qIdx===0} onClick={()=>selectQ(qIdx-1)}>← Previous question</button>
          <button type="button" className="primary" disabled={qIdx>=current.questions.length-1} onClick={()=>selectQ(qIdx+1)}>Next question →</button>
        </div>
      </section>)}
    </>}
  </main>
}
