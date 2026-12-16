import {useEffect,useMemo,useRef,useState} from 'react'
import Chart from 'chart.js/auto'
import {api,ApiError} from './data'

type Unit={student:string,lessonId:string,skillId:string,subject:string,title:string,tier:string,questions:number}
type Mastery={student:string,skillId:string,state:string,updatedAt:number}
type ReviewDue={student:string,skillId:string,dayOffset:number,dueAt:number,overdue:boolean}
type OutboxStat={destination:string,total:number,sent:number,unsent:number,last_sent_at:number|null,errors:string|null}
type AttemptRow={attemptId:string,student:string,ts:number,lessonId:string,version:number,questionId:string,cycle:number,correct:boolean,xp:number,reflection:string}
type Overview={
  students:{studentId:string,loginName:string,yearLevel:string}[]
  units:Unit[]
  mastery:Mastery[]
  reviewsDue:ReviewDue[]
  outbox:OutboxStat[]
  attempts:AttemptRow[]
  fetchedAt:number
}

const SHEETS={
  parent:'https://docs.google.com/spreadsheets/d/1Qr-UL_ewUK3HSuo5dGrWCjeh9ydhvI7I-cVlnlQvDRc/edit',
  archive:'https://docs.google.com/spreadsheets/d/1PL5HMCGCxI6aDjrQwmG8cYHKDFKo67SlBjy14hkMQjU/edit',
  vault:'https://drive.google.com/drive/folders/1WUfzIOUIk8lxd1FiP8kpyjOl3K7BpgcZ'
}

const BADGE_STYLE:Record<string,string>={
  new:'bg-[#f1f5f3] text-[#4a6b5f] border-[#cde0d3]',
  learning:'bg-[#e6f4ec] text-[#165747] border-[#9bc4b1]',
  guided:'bg-[#fff2cc] text-[#7a4a09] border-[#d98a2b]',
  provisional:'bg-[#e0f2f6] text-[#1d5e6d] border-[#9dcad4]',
  retained:'bg-[#d7f2e3] text-[#124535] border-[#288264]',
  mastered:'bg-[#165747] text-white border-[#165747]',
  needs_review:'bg-[#fde8e8] text-[#9b1c1c] border-[#f8b4b4]'
}

function fmtDate(epoch:number){
  if(!epoch) return '—'
  return new Date(epoch*1000).toLocaleString('en-MY',{dateStyle:'medium',timeStyle:'short'})
}

export function ParentTracker(){
  const [data,setData]=useState<Overview|null>(null)
  const [authed,setAuthed]=useState<boolean|null>(null)
  const [passcode,setPasscode]=useState('')
  const [authErr,setAuthErr]=useState('')
  const [busy,setBusy]=useState(false)

  const [student,setStudent]=useState<'all'|'john'|'joseph'>('all')
  const [tab,setTab]=useState<'overview'|'archive'|'syllabus'|'sync'>('overview')
  const [weekMode,setWeekMode]=useState<'A'|'B'>('A')
  const [skillSearch,setSkillSearch]=useState('')
  const [statusFilter,setStatusFilter]=useState('all')
  const [archiveSearch,setArchiveSearch]=useState('')
  const [reflectionsOnly,setReflectionsOnly]=useState(false)

  const subjectCanvasRef=useRef<HTMLCanvasElement|null>(null)
  const scheduleCanvasRef=useRef<HTMLCanvasElement|null>(null)
  const subjectChartRef=useRef<Chart|null>(null)
  const scheduleChartRef=useRef<Chart|null>(null)

  async function loadOverview(){
    setBusy(true)
    try{
      const res=await api<Overview>('parent/overview')
      setData(res)
      setAuthed(true)
      setAuthErr('')
    }catch(err){
      if(err instanceof ApiError && err.status===401){
        setAuthed(false)
        setData(null)
      }else{
        setAuthErr('Could not load live tracker data. Please try again.')
      }
    }finally{setBusy(false)}
  }

  useEffect(()=>{void loadOverview()},[])

  async function handleLogin(e:React.FormEvent){
    e.preventDefault()
    if(!passcode.trim() || busy) return
    setBusy(true)
    setAuthErr('')
    try{
      await api('parent/login',{passcode:passcode.trim()})
      setPasscode('')
      await loadOverview()
    }catch(err){
      if(err instanceof ApiError && err.status===429) setAuthErr('Too many attempts. Wait a few minutes and try again.')
      else if(err instanceof ApiError && err.status===401) setAuthErr('Incorrect parent passcode.')
      else setAuthErr('Sign-in unavailable right now.')
    }finally{setBusy(false)}
  }

  async function handleLogout(){
    setBusy(true)
    try{await api('parent/logout',{})}catch{}
    setAuthed(false)
    setData(null)
    setBusy(false)
  }

  const masteryMap=useMemo(()=>{
    const m=new Map<string,Mastery>()
    for(const row of data?.mastery??[]) m.set(row.student+':'+row.skillId,row)
    return m
  },[data])

  const filteredUnits=useMemo(()=>{
    const list=data?.units??[]
    return student==='all'?list:list.filter(u=>u.student===student)
  },[data,student])

  const filteredAttempts=useMemo(()=>{
    const list=data?.attempts??[]
    return student==='all'?list:list.filter(a=>a.student===student)
  },[data,student])

  const unitRows=useMemo(()=>{
    return filteredUnits.map(u=>{
      const atts=filteredAttempts.filter(a=>a.lessonId===u.lessonId)
      const first=atts.filter(a=>a.cycle===0)
      const firstOk=first.filter(a=>a.correct).length
      const acc=first.length?Math.round((firstOk/first.length)*100):null
      const xp=atts.reduce((s,a)=>s+a.xp,0)
      const state=masteryMap.get(u.student+':'+u.skillId)?.state??'new'
      return {...u,atts:atts.length,acc,xp,state}
    })
  },[filteredUnits,filteredAttempts,masteryMap])

  const kpis=useMemo(()=>{
    const first=filteredAttempts.filter(a=>a.cycle===0)
    const firstOk=first.filter(a=>a.correct).length
    const acc=first.length?((firstOk/first.length)*100).toFixed(1)+'%':'0.0%'
    const xp=filteredAttempts.reduce((s,a)=>s+a.xp,0)
    const activeMastery=unitRows.filter(u=>['provisional','retained','mastered'].includes(u.state)).length
    const overdue=(data?.reviewsDue??[]).filter(r=>(student==='all'||r.student===student) && r.overdue).length
    const totalQs=filteredUnits.reduce((s,u)=>s+u.questions,0)
    const totalSynced=(data?.outbox??[]).reduce((s,o)=>s+Number(o.sent||0),0)
    const totalOutbox=(data?.outbox??[]).reduce((s,o)=>s+Number(o.total||0),0)
    return {units:filteredUnits.length,totalQs,activeMastery,acc,xp,attempts:filteredAttempts.length,overdue,totalSynced,totalOutbox}
  },[filteredAttempts,filteredUnits,unitRows,data,student])

  useEffect(()=>{
    if(!authed || !data || tab!=='overview') return
    if(subjectCanvasRef.current){
      subjectChartRef.current?.destroy()
      const bySubj=new Map<string,{mapped:number,active:number}>()
      for(const u of unitRows){
        const k=u.subject.replace(/ \(Week [AB]\)/,'').replace(/ \(Sat\)| \(Sun\)/,'')
        const cur=bySubj.get(k)??{mapped:0,active:0}
        cur.mapped+=1
        if(u.atts>0) cur.active+=1
        bySubj.set(k,cur)
      }
      const labels=[...bySubj.keys()]
      subjectChartRef.current=new Chart(subjectCanvasRef.current,{
        type:'bar',
        data:{
          labels,
          datasets:[
            {label:'Mapped Live Units',data:labels.map(l=>bySubj.get(l)!.mapped),backgroundColor:'#9bc4b1',borderRadius:6},
            {label:'Units With Live Attempts',data:labels.map(l=>bySubj.get(l)!.active),backgroundColor:'#165747',borderRadius:6}
          ]
        },
        options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,scales:{x:{beginAtZero:true,ticks:{stepSize:1}}},plugins:{legend:{position:'bottom'}}}
      })
    }
    if(scheduleCanvasRef.current){
      scheduleChartRef.current?.destroy()
      scheduleChartRef.current=new Chart(scheduleCanvasRef.current,{
        type:'bar',
        data:{
          labels:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
          datasets:[
            {label:'Block 1: Prime (45m)',data:[45,45,45,45,45,0,0],backgroundColor:'#165747',borderRadius:6},
            {label:'Block 2: Secondary MCQ (45m)',data:[45,45,45,45,45,0,0],backgroundColor:'#d98a2b',borderRadius:6},
            {label:'Weekend Life Quest (60m)',data:[0,0,0,0,0,60,60],backgroundColor:'#3c7a89',borderRadius:6}
          ]
        },
        options:{responsive:true,maintainAspectRatio:false,scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true,max:100,title:{display:true,text:'Minutes / Day'}}},plugins:{legend:{position:'bottom'}}}
      })
    }
    return ()=>{subjectChartRef.current?.destroy();scheduleChartRef.current?.destroy()}
  },[authed,data,tab,unitRows])

  function downloadCsv(){
    const header='Attempt_ID,Student,Submitted_At_Epoch,Lesson_ID,Lesson_Version,Question_ID,Cycle,Correct,XP_Delta,Reflection_Text'
    const rows=filteredAttempts.map(a=>[
      a.attemptId,a.student,a.ts,a.lessonId,a.version,a.questionId,a.cycle,a.correct?'TRUE':'FALSE',a.xp,
      '"'+a.reflection.replaceAll('"','""')+'"'
    ].join(','))
    const blob=new Blob([[header,...rows].join('\n')],{type:'text/csv;charset=utf-8'})
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=url
    link.download='poi_tuition_live_attempts.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  if(authed===null){
    return <main className="min-h-screen flex items-center justify-center bg-[#f6f3e7] text-[#173f36] p-6">
      <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-8 text-center shadow-sm">
        <p className="font-bold text-lg">Loading Poi AI Tuition 2027 Parent Tracker…</p>
      </div>
    </main>
  }

  if(!authed){
    return <main className="min-h-screen flex items-center justify-center bg-[#f6f3e7] text-[#173f36] p-4">
      <form onSubmit={handleLogin} className="w-full max-w-md bg-[#fffdf6] border border-[#d6e2d8] rounded-3xl p-7 shadow-md space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#165747] text-[#f8f6e9] flex items-center justify-center font-black text-lg">P</div>
          <div>
            <h1 className="text-xl font-extrabold text-[#143930]">Poi AI Tuition 2027</h1>
            <p className="text-xs font-semibold text-[#58786c]">Parent Tracker · Private Live Dashboard</p>
          </div>
        </div>
        <p className="text-sm text-[#355a4e]">Enter your parent passcode to view John &amp; Joseph’s live D1 mastery, attempt archive, and Weekend Life Quest reflections.</p>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4a6b5f]">Parent Passcode</span>
          <input type="password" inputMode="numeric" autoComplete="current-password" value={passcode} onChange={e=>setPasscode(e.target.value)}
            placeholder="Enter passcode" className="w-full px-4 py-3 rounded-xl border border-[#bcd2c5] bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#165747]"/>
        </label>
        {authErr && <p className="text-sm font-semibold text-[#9b1c1c] bg-[#fde8e8] border border-[#f8b4b4] rounded-xl px-3 py-2">{authErr}</p>}
        <button type="submit" disabled={busy || !passcode.trim()} className="w-full py-3 rounded-xl font-bold bg-[#165747] text-white hover:bg-[#114538] disabled:opacity-50 transition">
          {busy?'Signing in…':'Open Live Parent Tracker'}
        </button>
        <div className="flex justify-between text-xs font-semibold text-[#165747] pt-2 border-t border-[#e5eee8]">
          <a href="/" className="hover:underline">← Student App</a>
          <a href="/demo" className="hover:underline">Parent Demo Preview →</a>
        </div>
      </form>
    </main>
  }

  const visibleUnits=unitRows.filter(u=>{
    if(statusFilter!=='all' && u.state!==statusFilter) return false
    if(!skillSearch.trim()) return true
    const q=skillSearch.trim().toLowerCase()
    return [u.student,u.subject,u.lessonId,u.title,u.tier,u.state].join(' ').toLowerCase().includes(q)
  })

  const visibleAttempts=filteredAttempts.filter(a=>{
    if(reflectionsOnly && !a.reflection) return false
    if(!archiveSearch.trim()) return true
    const q=archiveSearch.trim().toLowerCase()
    return [a.student,a.lessonId,a.questionId,a.reflection].join(' ').toLowerCase().includes(q)
  })

  const reflections=filteredAttempts.filter(a=>a.reflection)
  const wedTech=weekMode==='A'?'RBT (Week A)':'ASK (Week B)'
  const scheduleDays=[
    {day:'Monday',j1:'Mathematics (DLP)',j2:'English (MCQ)',s1:'Mathematics (DLP)',s2:'Geografi (MCQ)',mins:'2 × 45m'},
    {day:'Tuesday',j1:'Bahasa Melayu',j2:'Sejarah (MCQ)',s1:'BM + KOMSAS',s2:'Sejarah (MCQ)',mins:'2 × 45m'},
    {day:'Wednesday',j1:'Science (DLP)',j2:'RBT (MCQ)',s1:'Science (DLP)',s2:wedTech+' (MCQ)',mins:'2 × 45m'},
    {day:'Thursday',j1:'Chinese BC SK L2 (Verbal+Write)',j2:'P. Moral & PJPK',s1:'Chinese (Verbal+Write)',s2:'English & P. Moral',mins:'2 × 45m'},
    {day:'Friday',j1:'Mastery Booster (Weakest Prime)',j2:'Secondary MCQ Recap',s1:'Mastery Booster (Weakest Prime)',s2:'Secondary MCQ Recap',mins:'2 × 45m'},
    {day:'Saturday',j1:'Life Quest: Money & Decisions',j2:'Open Reflection',s1:'Life Quest: Money & Decisions',s2:'Open Reflection',mins:'60m'},
    {day:'Sunday',j1:'Life Quest: Habits & Builder',j2:'Open Reflection',s1:'Life Quest: Habits & Builder',s2:'Open Reflection',mins:'60m'}
  ]

  return <div className="min-h-screen bg-[#f6f3e7] text-[#173f36] p-4 sm:p-6">
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="bg-[#fffdf6] border border-[#d6e2d8] rounded-3xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#143930]">Poi AI Tuition 2027 — Live Parent Tracker</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#d7f2e3] text-[#124535] border border-[#288264]">
              Live Cloudflare D1 · {kpis.totalSynced}/{kpis.totalOutbox} Synced
            </span>
          </div>
          <p className="text-xs text-[#58786c]">
            John (Std 4 · KSSR Semakan) &amp; Joseph (Tingkatan 1 · KP2027) · Updated {fmtDate(data?.fetchedAt??0)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all','john','joseph'] as const).map(s=>(
            <button key={s} type="button" onClick={()=>setStudent(s)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${student===s?'bg-[#165747] text-white border-[#165747]':'bg-white text-[#165747] border-[#9bc4b1] hover:bg-[#edf7f1]'}`}>
              {s==='all'?'All Family':s==='john'?'John (Std 4)':'Joseph (Form 1)'}
            </button>
          ))}
          <button type="button" onClick={()=>void loadOverview()} disabled={busy}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#fff2cc] text-[#6d450a] border border-[#e6c97a] hover:bg-[#fde6a6]">
            {busy?'Refreshing…':'↻ Refresh Live'}
          </button>
          <button type="button" onClick={()=>void handleLogout()}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#58786c] border border-[#d6e2d8] hover:bg-[#f1f5f3]">
            Sign out
          </button>
        </div>
      </header>

      <nav className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {([
            ['overview','Parent Overview'],
            ['archive','Attempt Archive & Reflections'],
            ['syllabus','18-Unit Syllabus & Schedule'],
            ['sync','Sync Health & Links']
          ] as const).map(([id,label])=>(
            <button key={id} type="button" onClick={()=>setTab(id)}
              className={`px-4 py-2 rounded-2xl text-sm font-bold border transition ${tab===id?'bg-[#165747] text-white border-[#165747]':'bg-[#fffdf6] text-[#173f36] border-[#d6e2d8] hover:bg-[#edf7f1]'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-bold text-[#165747]">
          <a href="/" className="hover:underline">Student App</a>
          <a href="/demo" className="hover:underline">Demo Preview</a>
          <a href={SHEETS.parent} target="_blank" rel="noreferrer" className="hover:underline">Parent Sheet ↗</a>
          <a href={SHEETS.archive} target="_blank" rel="noreferrer" className="hover:underline">Archive Sheet ↗</a>
          <a href={SHEETS.vault} target="_blank" rel="noreferrer" className="hover:underline">Textbook Vault ↗</a>
        </div>
      </nav>

      {tab==='overview' && <section className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold uppercase text-[#58786c]">Live Units</div>
            <div className="text-3xl font-extrabold text-[#143930] mt-1">{kpis.units}</div>
            <div className="text-xs text-[#58786c] mt-1">{kpis.totalQs} questions active</div>
          </div>
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold uppercase text-[#58786c]">Provisional / Mastered</div>
            <div className="text-3xl font-extrabold text-[#165747] mt-1">{kpis.activeMastery}</div>
            <div className="text-xs text-[#58786c] mt-1">3/7/14-day review cycle</div>
          </div>
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold uppercase text-[#58786c]">1st-Try Accuracy</div>
            <div className="text-3xl font-extrabold text-[#143930] mt-1">{kpis.acc}</div>
            <div className="text-xs text-[#58786c] mt-1">Cycle 0 diagnostic</div>
          </div>
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold uppercase text-[#58786c]">Total XP</div>
            <div className="text-3xl font-extrabold text-[#d98a2b] mt-1">{kpis.xp}</div>
            <div className="text-xs text-[#58786c] mt-1">{kpis.attempts} live attempts</div>
          </div>
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm col-span-2 md:col-span-1">
            <div className="text-xs font-bold uppercase text-[#58786c]">Overdue Reviews</div>
            <div className="text-3xl font-extrabold text-[#143930] mt-1">{kpis.overdue}</div>
            <div className="text-xs text-[#58786c] mt-1">Due for spaced recall</div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm">
            <h2 className="text-base font-bold text-[#143930] mb-3">Live Unit Activity by Subject</h2>
            <div className="h-64"><canvas ref={subjectCanvasRef}/></div>
          </div>
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm">
            <h2 className="text-base font-bold text-[#143930] mb-3">Weekly Study Rhythm (Mon–Sun)</h2>
            <div className="h-64"><canvas ref={scheduleCanvasRef}/></div>
          </div>
        </div>

        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-base font-bold text-[#143930]">Unit Mastery &amp; Skill Status</h2>
            <div className="flex flex-wrap gap-2">
              <input value={skillSearch} onChange={e=>setSkillSearch(e.target.value)} placeholder="Search subject or unit…"
                className="px-3 py-1.5 rounded-xl border border-[#bcd2c5] bg-white text-sm"/>
              <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#bcd2c5] bg-white text-sm">
                <option value="all">All Statuses</option>
                <option value="provisional">provisional</option>
                <option value="learning">learning</option>
                <option value="guided">guided</option>
                <option value="mastered">mastered</option>
                <option value="new">new</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#d5e3db] text-xs uppercase text-[#4a6b5f]">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Unit</th>
                  <th className="py-2 px-3">Tier</th>
                  <th className="py-2 px-3">Mastery</th>
                  <th className="py-2 px-3 text-right">1st-Try</th>
                  <th className="py-2 pl-3 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebf2ee]">
                {visibleUnits.map(u=>(
                  <tr key={u.lessonId} className="hover:bg-[#f7fbf8]">
                    <td className="py-2.5 pr-3 font-semibold">{u.student==='john'?'John (Std 4)':'Joseph (Form 1)'}</td>
                    <td className="py-2.5 px-3">{u.subject}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#4a6b5f]">{u.lessonId}</td>
                    <td className="py-2.5 px-3 text-xs font-semibold">{u.tier}</td>
                    <td className="py-2.5 px-3"><span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${BADGE_STYLE[u.state]??BADGE_STYLE.new}`}>{u.state}</span></td>
                    <td className="py-2.5 px-3 text-right font-semibold">{u.acc===null?'—':u.acc+'%'}</td>
                    <td className="py-2.5 pl-3 text-right font-bold text-[#165747]">{u.xp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>}

      {tab==='archive' && <section className="space-y-6">
        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#143930]">Weekend Life Quest — Own-Words Character Reflections</h2>
              <p className="text-xs text-[#58786c]">Verbatim reflections from Sat–Sun sessions saved for personality &amp; interest insight</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={()=>setReflectionsOnly(false)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${!reflectionsOnly?'bg-[#165747] text-white border-[#165747]':'bg-white text-[#165747] border-[#9bc4b1]'}`}>All Attempts</button>
              <button type="button" onClick={()=>setReflectionsOnly(true)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${reflectionsOnly?'bg-[#165747] text-white border-[#165747]':'bg-white text-[#165747] border-[#9bc4b1]'}`}>Reflections Only</button>
            </div>
          </div>
          {reflections.length===0?(
            <div className="p-4 rounded-2xl bg-[#f7fbf8] border border-dashed border-[#9bc4b1] text-sm text-[#4a6b5f]">
              No Weekend Life Quest reflections submitted yet. As soon as John or Joseph completes a Saturday or Sunday Life Quest, their verbatim words will appear here automatically.
            </div>
          ):(
            <div className="grid md:grid-cols-2 gap-4">
              {reflections.map(r=>(
                <article key={r.attemptId} className="p-4 rounded-2xl bg-[#f4fbfc] border border-[#9dcad4] space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold uppercase text-[#1d5e6d]">{r.student==='john'?'John · Std 4':'Joseph · Form 1'} · {r.lessonId}</span>
                    <span className="text-[#4a6b5f]">{fmtDate(r.ts)}</span>
                  </div>
                  <p className="text-sm text-[#143930] italic leading-relaxed">“{r.reflection}”</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-base font-bold text-[#143930]">Live Attempt Archive ({visibleAttempts.length} rows)</h2>
            <input value={archiveSearch} onChange={e=>setArchiveSearch(e.target.value)} placeholder="Search lesson, question, or reflection…"
              className="px-3 py-1.5 rounded-xl border border-[#bcd2c5] bg-white text-sm"/>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#d5e3db] text-xs uppercase text-[#4a6b5f]">
                  <th className="py-2 pr-3">Time (MYT)</th>
                  <th className="py-2 px-3">Student</th>
                  <th className="py-2 px-3">Lesson</th>
                  <th className="py-2 px-3">Question</th>
                  <th className="py-2 px-3">Cycle</th>
                  <th className="py-2 px-3">Result</th>
                  <th className="py-2 px-3 text-right">XP</th>
                  <th className="py-2 pl-3">Reflection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebf2ee]">
                {visibleAttempts.map(a=>(
                  <tr key={a.attemptId} className="hover:bg-[#f7fbf8]">
                    <td className="py-2 pr-3 text-xs text-[#4a6b5f] whitespace-nowrap">{fmtDate(a.ts)}</td>
                    <td className="py-2 px-3 font-semibold">{a.student==='john'?'John':'Joseph'}</td>
                    <td className="py-2 px-3 font-mono text-xs">{a.lessonId}</td>
                    <td className="py-2 px-3 font-mono text-xs">{a.questionId}</td>
                    <td className="py-2 px-3 text-xs">{a.cycle}</td>
                    <td className="py-2 px-3">
                      {a.reflection?<span className="text-xs font-bold text-[#1d5e6d]">Reflection ✓</span>
                        :a.correct?<span className="text-xs font-bold text-[#165747]">Correct ✓</span>
                        :<span className="text-xs font-bold text-[#b45309]">Retry</span>}
                    </td>
                    <td className="py-2 px-3 text-right font-bold">{a.xp}</td>
                    <td className="py-2 pl-3 text-xs max-w-xs">{a.reflection||'—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>}

      {tab==='syllabus' && <section className="space-y-6">
        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#143930]">Mon–Sun Study Schedule</h2>
              <p className="text-xs text-[#58786c]">Block 1 Prime Subject → 5-Min Break → Block 2 Secondary MCQ</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#58786c]">Joseph Wed Block 2:</span>
              <button type="button" onClick={()=>setWeekMode('A')} className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${weekMode==='A'?'bg-[#165747] text-white border-[#165747]':'bg-white text-[#165747] border-[#9bc4b1]'}`}>Week A (RBT)</button>
              <button type="button" onClick={()=>setWeekMode('B')} className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${weekMode==='B'?'bg-[#165747] text-white border-[#165747]':'bg-white text-[#165747] border-[#9bc4b1]'}`}>Week B (ASK)</button>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {scheduleDays.map(d=>(
              <div key={d.day} className="p-3.5 rounded-2xl bg-[#f9fbf9] border border-[#cde0d3] space-y-2">
                <div className="flex justify-between items-center">
                  <strong className="text-sm text-[#143930]">{d.day}</strong>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#edf7f1] text-[#165747]">{d.mins}</span>
                </div>
                {(student==='all'||student==='john') && <div className="text-xs p-2 rounded-xl bg-white border-l-4 border-[#165747]">
                  <div className="font-bold text-[#165747]">John (Std 4)</div>
                  <div>1. {d.j1}</div>
                  <div className="text-[#58786c]">2. {d.j2}</div>
                </div>}
                {(student==='all'||student==='joseph') && <div className="text-xs p-2 rounded-xl bg-white border-l-4 border-[#d98a2b]">
                  <div className="font-bold text-[#8a520b]">Joseph (Form 1)</div>
                  <div>1. {d.s1}</div>
                  <div className="text-[#58786c]">2. {d.s2}</div>
                </div>}
              </div>
            ))}
          </div>
        </div>
      </section>}

      {tab==='sync' && <section className="grid md:grid-cols-2 gap-6">
        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-[#143930]">Cloudflare D1 → Google Sheets Sync Health</h2>
          <p className="text-xs text-[#58786c]">Automated hourly cron (`0 * * * *`) on staging Worker</p>
          <div className="space-y-2 text-sm">
            {(data?.outbox??[]).map(o=>(
              <div key={o.destination} className="flex items-center justify-between p-3 rounded-xl bg-[#edf7f1] border border-[#bcd2c5]">
                <div>
                  <div className="font-bold">{o.destination}</div>
                  <div className="text-xs text-[#58786c]">Last sync: {fmtDate(o.last_sent_at??0)}</div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${Number(o.unsent)===0?'bg-[#165747] text-white':'bg-[#d98a2b] text-white'}`}>
                  {o.sent}/{o.total} sent · {o.unsent} pending
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#143930]">Quick Exports &amp; Direct Google Drive Links</h2>
          <p className="text-xs text-[#58786c]">Download a fresh CSV snapshot directly from Cloudflare D1 or open your private Drive trackers.</p>
          <button type="button" onClick={downloadCsv} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#165747] text-white hover:bg-[#114538]">
            ⬇ Download Live Attempts CSV ({filteredAttempts.length} rows)
          </button>
          <div className="flex flex-col gap-2 text-sm font-semibold text-[#165747] pt-2 border-t border-[#e5eee8]">
            <a href={SHEETS.parent} target="_blank" rel="noreferrer" className="hover:underline">Open Google Sheet: Parent Tracker 2027 ↗</a>
            <a href={SHEETS.archive} target="_blank" rel="noreferrer" className="hover:underline">Open Google Sheet: Attempt Archive 2027 ↗</a>
            <a href={SHEETS.vault} target="_blank" rel="noreferrer" className="hover:underline">Open Private Drive: Textbook Vault ↗</a>
          </div>
        </div>
      </section>}
    </div>
  </div>
}
