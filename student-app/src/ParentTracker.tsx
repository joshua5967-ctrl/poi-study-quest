import {useEffect,useMemo,useRef,useState} from 'react'
import Chart from 'chart.js/auto'
import {api,ApiError} from './data'

type Unit={student:string,lessonId:string,skillId:string,subject:string,title:string,tier:string,questions:number}
type Mastery={student:string,skillId:string,state:string,updatedAt:number}
type ReviewDue={student:string,skillId:string,dayOffset:number,dueAt:number,overdue:boolean}
type OutboxStat={destination:string,total:number,sent:number,unsent:number,last_sent_at:number|null,errors:string|null}
type AttemptRow={attemptId:string,student:string,ts:number,lessonId:string,version:number,questionId:string,cycle:number,correct:boolean,xp:number,reflection:string}
type MilestoneRow={student:string,studentId:string,tier:number,tierName:string,targetXp:number,rewardText:string,claimedAt:number|null,updatedAt:number}
type GameState={xpTotal:number,streak:number,bestStreak:number,nextStreakBonusPct:number,fraudWarningsUsed:number}
type IntegritySignal={signalId:string,student:string,instanceId:string,kind:string,createdAt:number}
type XpAdjustment={adjustmentId:string,student:string,delta:number,reason:string,kind:string,createdAt:number}
type LiveState={
  instanceId:string,lessonId:string,subject:string,questionId:string,questionText:string,
  options:string[],stage:string,mode:string,draftAnswer:string,updatedAt:number
}
type LiveAttempt={
  attemptId:string,student:string,submittedAt:number,lessonId:string,subject:string,
  questionId:string,questionText:string,submittedAnswer:string,correct:boolean,xpDelta:number,mode:string,cycle:number
}
type TechLog={
  logId:string,student:string,instanceId:string,lessonId:string,subject:string,questionId:string,questionText:string,
  category:string,studentNote:string,diagnosticsJson:string,triageType:string,kidMessage:string,parentDiagnosis:string,
  safeSkipUsed:boolean,status:'OPEN'|'RESOLVED'|'DISMISSED',parentNote:string,createdAt:number,resolvedAt:number|null
}
type TeachbackRow={
  teachbackId:string,student:string,lessonId:string,subject:string,lessonTitle:string,
  summaryText:string,verdict:'pass'|'coach',feedback:string,xpAwarded:number,createdAt:number
}
type Overview={
  students:{studentId:string,loginName:string,yearLevel:string}[]
  units:Unit[]
  mastery:Mastery[]
  reviewsDue:ReviewDue[]
  outbox:OutboxStat[]
  attempts:AttemptRow[]
  milestones?:MilestoneRow[]
  gameStates?:Record<string,GameState>
  xpCountsFrom?:number
  integritySignals?:IntegritySignal[]
  adjustments?:XpAdjustment[]
  liveStates?:Record<string,LiveState>
  liveAttempts?:LiveAttempt[]
  techLogs?:TechLog[]
  teachbacks?:TeachbackRow[]
  openTechLogCount?:number
  links?:{parentSheet:string,archiveSheet:string,textbookVault:string}
  fetchedAt:number
}
type RewardDraft={tier:number,tierName:string,targetXp:number,rewardText:string,claimed:boolean}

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
  const [tab,setTab]=useState<'overview'|'live'|'tech'|'rewards'|'archive'|'syllabus'|'sync'>('overview')
  const [techFilter,setTechFilter]=useState<'all'|'OPEN'|'RESOLVED'>('all')
  const [techNotes,setTechNotes]=useState<Record<string,string>>({})
  const [resolvingId,setResolvingId]=useState<string>('')
  const [autoRefresh,setAutoRefresh]=useState(true)
  const [weekMode,setWeekMode]=useState<'A'|'B'>('A')
  const [skillSearch,setSkillSearch]=useState('')
  const [statusFilter,setStatusFilter]=useState('all')
  const [archiveSearch,setArchiveSearch]=useState('')
  const [reflectionsOnly,setReflectionsOnly]=useState(false)

  const [rewardBoy,setRewardBoy]=useState<'john'|'joseph'>('john')
  const [rewardDrafts,setRewardDrafts]=useState<Record<string,RewardDraft[]>>({})
  const [savingRewards,setSavingRewards]=useState(false)
  const [rewardMsg,setRewardMsg]=useState('')

  const [customDelta,setCustomDelta]=useState('-250')
  const [customReason,setCustomReason]=useState('')
  const [customNegKind,setCustomNegKind]=useState<'parent_penalty'|'fraud_penalty'>('parent_penalty')
  const [adjusting,setAdjusting]=useState(false)
  const [adjustMsg,setAdjustMsg]=useState('')

  const subjectCanvasRef=useRef<HTMLCanvasElement|null>(null)
  const scheduleCanvasRef=useRef<HTMLCanvasElement|null>(null)
  const subjectChartRef=useRef<Chart|null>(null)
  const scheduleChartRef=useRef<Chart|null>(null)

  async function loadOverview(silent=false){
    if(!silent) setBusy(true)
    try{
      const res=await api<Overview>('parent/overview')
      setData(res)
      if(!silent){
        const drafts:Record<string,RewardDraft[]>={}
        for(const m of res.milestones??[]){
          (drafts[m.student]??=[]).push({
            tier:m.tier,tierName:m.tierName,targetXp:m.targetXp,rewardText:m.rewardText,claimed:m.claimedAt!==null
          })
        }
        setRewardDrafts(drafts)
      }
      setAuthed(true)
      setAuthErr('')
    }catch(err){
      if(err instanceof ApiError && err.status===401){
        setAuthed(false)
        setData(null)
      }else if(!silent){
        setAuthErr('Could not load live tracker data. Please try again.')
      }
    }finally{if(!silent) setBusy(false)}
  }

  useEffect(()=>{void loadOverview()},[])
  useEffect(()=>{
    if(!authed || tab!=='live' || !autoRefresh) return
    const id=window.setInterval(()=>{void loadOverview(true)},4000)
    return ()=>clearInterval(id)
  },[authed,tab,autoRefresh])
  useEffect(()=>{
    if(student==='john' || student==='joseph') setRewardBoy(student)
  },[student])
  useEffect(()=>{
    if(tab==='rewards' && student==='all') setStudent(rewardBoy)
  },[tab,student,rewardBoy])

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

  async function saveMomRewards(){
    const st=data?.students.find(s=>s.loginName===rewardBoy)
    const list=rewardDrafts[rewardBoy]
    if(!st || !list || savingRewards) return
    setSavingRewards(true)
    setRewardMsg('')
    try{
      await api('parent/rewards',{
        studentId:st.studentId,
        milestones:list.map(m=>({tier:m.tier,targetXp:Number(m.targetXp),rewardText:m.rewardText.trim(),claimed:m.claimed}))
      })
      setRewardMsg(`✓ Saved Mom’s rewards for ${rewardBoy==='john'?'John':'Joseph'}! Both boys can see their updated targets live.`)
      await loadOverview()
    }catch{
      setRewardMsg('Could not save rewards. Check that all XP targets (100–500,000) and reward texts are filled in.')
    }finally{setSavingRewards(false)}
  }

  async function resolveTechLog(logId:string,status:'OPEN'|'RESOLVED'|'DISMISSED'){
    if(resolvingId) return
    setResolvingId(logId)
    try{
      await api('parent/tech-resolve',{logId,status,parentNote:(techNotes[logId]??'').trim()})
      await loadOverview()
    }finally{setResolvingId('')}
  }

  async function applyXpAdjustment(delta:number,reason:string,kind:'fraud_penalty'|'parent_bonus'|'parent_penalty'){
    const st=data?.students.find(s=>s.loginName===rewardBoy)
    if(!st || adjusting) return
    setAdjusting(true)
    setAdjustMsg('')
    try{
      const res=await api<{xpTotal:number}>('parent/penalty',{studentId:st.studentId,delta,reason,kind})
      setAdjustMsg(`✓ Applied ${delta>0?'+':''}${delta} XP to ${rewardBoy==='john'?'John':'Joseph'} (${reason}). New total: ${res.xpTotal.toLocaleString()} XP.`)
      setCustomReason('')
      await loadOverview()
    }catch{
      setAdjustMsg('Could not apply XP adjustment. Enter a non-zero whole number (−2500 to +500) and a short reason.')
    }finally{setAdjusting(false)}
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
      const xp=atts.reduce((s,a)=>s+(a.ts>=(data?.xpCountsFrom??0)?a.xp:0),0)
      const state=masteryMap.get(u.student+':'+u.skillId)?.state??'new'
      return {...u,atts:atts.length,acc,xp,state}
    })
  },[filteredUnits,filteredAttempts,masteryMap,data])

  const kpis=useMemo(()=>{
    const first=filteredAttempts.filter(a=>a.cycle===0)
    const firstOk=first.filter(a=>a.correct).length
    const acc=first.length?((firstOk/first.length)*100).toFixed(1)+'%':'0.0%'
    const gs=data?.gameStates??{}
    const xp=student==='all'
      ?(Number(gs.john?.xpTotal??0)+Number(gs.joseph?.xpTotal??0))
      :Number(gs[student]?.xpTotal??0)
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
        <p className="text-sm text-[#355a4e]">Enter your parent passcode to view John &amp; Joseph’s live D1 mastery, Mom’s reward targets, and Fair-Play controls.</p>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4a6b5f]">Parent Passcode</span>
          <input type="password" inputMode="numeric" autoComplete="current-password" value={passcode} onChange={e=>setPasscode(e.target.value)}
            placeholder="Enter passcode" className="w-full px-4 py-3 rounded-xl border border-[#bcd2c5] bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#165747]"/>
        </label>
        {authErr && <p className="text-sm font-semibold text-[#9b1c1c] bg-[#fde8e8] border border-[#f8b4b4] rounded-xl px-3 py-2">{authErr}</p>}
        <button type="submit" disabled={busy || !passcode.trim()} className="pt-primary w-full text-sm">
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

  const boyState=data?.gameStates?.[rewardBoy]
  const boyDrafts=rewardDrafts[rewardBoy]??[]
  const boyXp=boyState?.xpTotal??0
  const lvl1=rewardBoy==='john'?-250:-300
  const lvl2=rewardBoy==='john'?-800:-1000
  const lvl3=rewardBoy==='john'?-1600:-2000

  function updateDraft(tier:number,patch:Partial<RewardDraft>){
    setRewardDrafts(prev=>({
      ...prev,
      [rewardBoy]:(prev[rewardBoy]??[]).map(m=>m.tier===tier?{...m,...patch}:m)
    }))
  }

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
            John (Std 4 · 🔥 {data?.gameStates?.john?.streak??0} streak) &amp; Joseph (Form 1 · 🔥 {data?.gameStates?.joseph?.streak??0} streak) · Updated {fmtDate(data?.fetchedAt??0)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(tab==='rewards'?(['john','joseph'] as const):(['all','john','joseph'] as const)).map(s=>(
            <button key={s} type="button" onClick={()=>{setStudent(s);if(s!=='all') setRewardBoy(s)}}
              className={`pt-btn text-xs ${student===s?'pt-active':''}`}>
              {s==='all'?'All Family':s==='john'?'John (Std 4)':'Joseph (Form 1)'}
            </button>
          ))}
          <button type="button" onClick={()=>void loadOverview()} disabled={busy}
            className="pt-refresh text-xs">
            {busy?'Refreshing…':'↻ Refresh Live'}
          </button>
          <button type="button" onClick={()=>void handleLogout()}
            className="pt-btn text-xs">
            Sign out
          </button>
        </div>
      </header>

      <nav className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {([
            ['overview','Parent Overview'],
            ['live','🔴 Live Watch'],
            ['tech',`🛠️ Tech Logs${(data?.openTechLogCount??0)>0?` (${data?.openTechLogCount})`:''}`],
            ['rewards','🎁 Mom’s Rewards & Integrity'],
            ['archive','Attempt Archive & Reflections'],
            ['syllabus','18-Unit Syllabus & Schedule'],
            ['sync','Sync Health & Links']
          ] as const).map(([id,label])=>(
            <button key={id} type="button" onClick={()=>setTab(id)}
              className={`pt-tab text-sm ${tab===id?'pt-active':''}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-bold text-[#165747]">
          <a href="/" className="hover:underline">Student App</a>
          <a href="/demo" className="hover:underline">Demo Preview</a>
          {data?.links?.parentSheet && <a href={data.links.parentSheet} target="_blank" rel="noreferrer" className="hover:underline">Parent Sheet ↗</a>}
          {data?.links?.archiveSheet && <a href={data.links.archiveSheet} target="_blank" rel="noreferrer" className="hover:underline">Archive Sheet ↗</a>}
          {data?.links?.textbookVault && <a href={data.links.textbookVault} target="_blank" rel="noreferrer" className="hover:underline">Textbook Vault ↗</a>}
        </div>
      </nav>

      {tab==='tech' && <section className="space-y-4">
        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#143930]">🛠️ Gemini Tech Support &amp; Safe-Skip Log Report</h2>
            <p className="text-xs text-[#58786c]">Every technical issue reported by John or Joseph is logged here with Gemini’s diagnosis so you can follow up or settle later.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['all','OPEN','RESOLVED'] as const).map(f=>(
              <button key={f} type="button" onClick={()=>setTechFilter(f)}
                className={`pt-btn text-xs ${techFilter===f?'pt-active':''}`}>
                {f==='all'?'All Logs':f==='OPEN'?'Open Only':'Resolved'}
              </button>
            ))}
          </div>
        </div>
        {(()=>{
          const logs=(data?.techLogs??[]).filter(lg=>
            (student==='all' || lg.student===student) &&
            (techFilter==='all' || (techFilter==='RESOLVED'?lg.status!=='OPEN':lg.status==='OPEN'))
          )
          if(!logs.length) return <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-6 text-sm text-[#58786c]">
            No technical issues logged for this filter yet.
          </div>
          return <div className="space-y-3">
            {logs.map(lg=>(
              <article key={lg.logId} className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-[#143930] capitalize">{lg.student==='john'?'John (Std 4)':'Joseph (Form 1)'}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${lg.status==='OPEN'?'bg-[#fff2cc] text-[#7a4a09] border-[#d98a2b]':'bg-[#d7f2e3] text-[#124535] border-[#288264]'}`}>
                      {lg.status}
                    </span>
                    {lg.safeSkipUsed && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#e0f2f6] text-[#1d5e6d] border border-[#9dcad4]">
                      ⏭️ Safe Skip Used (0 XP · Streak Kept)
                    </span>}
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#f1f5f3] text-[#4a6b5f] border border-[#cde0d3]">
                      {lg.category.replace(/_/g,' ')}
                    </span>
                  </div>
                  <span className="text-xs text-[#58786c]">{fmtDate(lg.createdAt)}</span>
                </div>

                {(lg.subject || lg.questionId) && <div className="text-xs text-[#4a6b5f] bg-[#f7faf8] border border-[#d5e3db] rounded-xl p-3 space-y-1">
                  <div className="font-bold">{lg.subject || 'General'} · <span className="font-mono">{lg.lessonId}/{lg.questionId}</span></div>
                  {lg.questionText && <div className="text-[#143930]">{lg.questionText}</div>}
                </div>}

                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#fff8e6] border border-[#e6c97a]">
                    <div className="font-bold text-[#7a4a09] mb-1">Student Note</div>
                    <div>{lg.studentNote || <span className="text-[#7a5a18] italic">No extra note typed</span>}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#edf7f1] border border-[#bcd2c5]">
                    <div className="font-bold text-[#165747] mb-1">🤖 Gemini Diagnosis ({lg.triageType.replace(/_/g,' ')})</div>
                    <div>{lg.parentDiagnosis}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e5eee8]">
                  <input value={techNotes[lg.logId]??lg.parentNote}
                    onChange={e=>setTechNotes(prev=>({...prev,[lg.logId]:e.target.value}))}
                    placeholder="Add parent follow-up note (optional)…"
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-[#bcd2c5] bg-white text-xs"/>
                  {lg.status==='OPEN'?<>
                    <button type="button" disabled={resolvingId===lg.logId} onClick={()=>void resolveTechLog(lg.logId,'RESOLVED')} className="pt-primary text-xs">
                      {resolvingId===lg.logId?'Saving…':'✓ Mark Resolved'}
                    </button>
                    <button type="button" disabled={resolvingId===lg.logId} onClick={()=>void resolveTechLog(lg.logId,'DISMISSED')} className="pt-btn text-xs">
                      Dismiss
                    </button>
                  </>:<button type="button" disabled={resolvingId===lg.logId} onClick={()=>void resolveTechLog(lg.logId,'OPEN')} className="pt-btn text-xs">
                    Reopen
                  </button>}
                </div>
              </article>
            ))}
          </div>
        })()}
      </section>}

      {tab==='live' && <section className="space-y-6">
        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#143930]">🔴 Live Watch — Real-Time Student Monitor</h2>
            <p className="text-xs text-[#58786c]">See what John &amp; Joseph are reading, which question they are answering, and their live draft &amp; submitted inputs.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={()=>setAutoRefresh(v=>!v)}
              className={`pt-btn text-xs ${autoRefresh?'pt-active':''}`}>
              {autoRefresh?'● Auto-Refresh 4s: ON':'○ Auto-Refresh: OFF'}
            </button>
            <button type="button" onClick={()=>void loadOverview()} disabled={busy} className="pt-refresh text-xs">
              {busy?'Checking…':'↻ Poll Now'}
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {(['john','joseph'] as const).filter(k=>student==='all' || student===k).map(k=>{
            const lv=data?.liveStates?.[k]
            const ageSec=lv && data?.fetchedAt ? Math.max(0,data.fetchedAt-lv.updatedAt) : 999999
            const isOnline=lv && ageSec<=90
            const isRecent=lv && ageSec>90 && ageSec<=600
            const statusPill=isOnline
              ?{cls:'bg-[#d7f2e3] text-[#124535] border-[#288264]',label:'🟢 LIVE NOW'}
              :isRecent
                ?{cls:'bg-[#fff2cc] text-[#7a4a09] border-[#d98a2b]',label:`🟡 Active ${Math.ceil(ageSec/60)}m ago`}
                :{cls:'bg-[#f1f5f3] text-[#4a6b5f] border-[#cde0d3]',label:'⚪ Offline / Idle'}
            const stageLabel=lv?.stage==='quiz'
              ?`🔒 Locked in Quiz${lv.mode?` (${lv.mode.toUpperCase()})`:''}`
              :lv?.stage==='confirm'
                ?'⚠️ Double-Confirming Before Quiz'
                :lv?.stage==='tutor'
                  ?'📖 Reading Tutor Notes / Flashcards'
                  :'✓ Idle / Waiting'
            return <div key={k} className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-[#143930]">{k==='john'?'John (Standard 4)':'Joseph (Tingkatan 1)'}</h3>
                  <p className="text-xs text-[#58786c]">Last heartbeat: {lv?.updatedAt?fmtDate(lv.updatedAt):'No live activity yet'}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusPill.cls}`}>{statusPill.label}</span>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-[#edf7f1] text-[#165747] font-bold border border-[#bcd2c5]">{stageLabel}</span>
                {lv?.subject && <span className="px-2.5 py-1 rounded-full bg-[#fff8e6] text-[#7a4a09] font-bold border border-[#e6c97a]">{lv.subject}</span>}
              </div>

              <div className="p-3.5 rounded-xl bg-[#f7faf8] border border-[#d5e3db] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#4a6b5f]">Current Question</div>
                {lv?.questionText ? <>
                  <p className="text-sm font-semibold text-[#143930] m-0">{lv.questionText}</p>
                  {lv.options.length>0 && <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {lv.options.map((opt,idx)=>{
                      const picked=lv.draftAnswer===opt
                      return <div key={opt} className={`text-xs px-2.5 py-1.5 rounded-lg border ${picked?'bg-[#d7f2e3] border-[#165747] text-[#124535] font-bold':'bg-white border-[#d5e3db] text-[#355a4e]'}`}>
                        <span className="font-bold mr-1.5">{'ABCDEF'[idx]}.</span>{opt}{picked?' ← selected':''}
                      </div>
                    })}
                  </div>}
                </> : <p className="text-xs text-[#58786c] m-0">No active question on screen right now.</p>}
              </div>

              <div className="p-3.5 rounded-xl bg-[#fff8e6] border border-[#e6c97a] space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[#7a4a09]">Live Typed / Selected Input</div>
                <p className="text-sm font-bold text-[#143930] m-0 break-words">
                  {lv?.draftAnswer ? lv.draftAnswer : <span className="font-normal text-[#7a5a18]">Waiting for student input…</span>}
                </p>
              </div>
            </div>
          })}
        </div>

        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#143930]">Recent Submitted Answers (Live Feed)</h3>
              <p className="text-xs text-[#58786c]">Exact question &amp; answer inputted by John and Joseph, newest first</p>
            </div>
            <span className="text-xs font-bold text-[#58786c]">
              {(data?.liveAttempts??[]).filter(a=>student==='all' || a.student===student).length} recent submissions
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#d6e2d8] text-xs uppercase text-[#58786c]">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Question</th>
                  <th className="py-2 pr-3">Answer Inputted</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3ef]">
                {(data?.liveAttempts??[]).filter(a=>student==='all' || a.student===student).slice(0,30).map(a=>(
                  <tr key={a.attemptId} className="hover:bg-[#f7faf8]">
                    <td className="py-2 pr-3 text-xs whitespace-nowrap text-[#58786c]">{fmtDate(a.submittedAt)}</td>
                    <td className="py-2 pr-3 font-bold capitalize">{a.student}</td>
                    <td className="py-2 pr-3 text-xs font-semibold text-[#165747]">{a.subject}</td>
                    <td className="py-2 pr-3 text-xs max-w-xs">{a.questionText}</td>
                    <td className="py-2 pr-3 text-xs font-bold text-[#143930] max-w-xs break-words">{a.submittedAnswer || <span className="text-[#7a8f85] font-normal">(older attempt)</span>}</td>
                    <td className="py-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${a.correct?'bg-[#d7f2e3] text-[#124535] border-[#288264]':'bg-[#fde8e8] text-[#9b1c1c] border-[#f8b4b4]'}`}>
                        {a.correct?'✓ Correct':'✗ Wrong'} {a.xpDelta>=0?`+${a.xpDelta}`:a.xpDelta} XP
                      </span>
                      {a.mode && <span className="ml-1.5 text-[11px] uppercase font-bold text-[#58786c]">{a.mode}</span>}
                    </td>
                  </tr>
                ))}
                {(data?.liveAttempts??[]).filter(a=>student==='all' || a.student===student).length===0 && (
                  <tr><td colSpan={6} className="py-6 text-center text-xs text-[#58786c]">No submitted attempts recorded yet. Once John or Joseph submits an answer, it appears here immediately.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#143930]">🧠 Smart Reading Teach-Backs (In Their Own Words)</h3>
            <p className="text-xs text-[#58786c]">What John &amp; Joseph explained after closing the tutor notes before locking into each quiz.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#d6e2d8] text-xs uppercase text-[#58786c]">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Chapter</th>
                  <th className="py-2 pr-3">Boy’s Own Explanation</th>
                  <th className="py-2">Coach Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3ef]">
                {(data?.teachbacks??[]).filter(tb=>student==='all' || tb.student===student).slice(0,20).map(tb=>(
                  <tr key={tb.teachbackId} className="hover:bg-[#f7faf8]">
                    <td className="py-2 pr-3 text-xs whitespace-nowrap text-[#58786c]">{fmtDate(tb.createdAt)}</td>
                    <td className="py-2 pr-3 font-bold capitalize">{tb.student}</td>
                    <td className="py-2 pr-3 text-xs"><strong className="text-[#165747]">{tb.subject}</strong> · {tb.lessonTitle}</td>
                    <td className="py-2 pr-3 text-xs font-semibold text-[#143930] max-w-sm break-words">“{tb.summaryText}”</td>
                    <td className="py-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${tb.verdict==='pass'?'bg-[#d7f2e3] text-[#124535] border-[#288264]':'bg-[#fff2cc] text-[#7a4a09] border-[#d98a2b]'}`}>
                        {tb.verdict==='pass'?(tb.xpAwarded>0?`🌟 Clear +${tb.xpAwarded} XP`:'🌟 Clear'):'💬 Coached'}
                      </span>
                    </td>
                  </tr>
                ))}
                {(data?.teachbacks??[]).filter(tb=>student==='all' || tb.student===student).length===0 && (
                  <tr><td colSpan={5} className="py-5 text-center text-xs text-[#58786c]">No Smart Reading teach-backs recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>}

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
            <div className="text-xs font-bold uppercase text-[#58786c]">Net Total XP</div>
            <div className="text-3xl font-extrabold text-[#d98a2b] mt-1">{kpis.xp.toLocaleString()}</div>
            <div className="text-xs text-[#58786c] mt-1">{kpis.attempts} live attempts{data?.xpCountsFrom?' · XP counted since 28 Dec':''}</div>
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
                  <th className="py-2 pl-3 text-right">{data?.xpCountsFrom?'XP since 28 Dec':'XP'}</th>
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

      {tab==='rewards' && <section className="space-y-6">
        <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#143930]">🎁 Mom’s Milestone Reward Box</h2>
              <p className="text-xs text-[#58786c]">Fill in the exact reward for each XP checkpoint. John &amp; Joseph see their next target reward live on their study screen!</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={()=>{setRewardBoy('john');setStudent('john')}} className={`pt-btn text-xs ${rewardBoy==='john'?'pt-active':''}`}>John (Std 4 · {data?.gameStates?.john?.xpTotal??0} XP)</button>
              <button type="button" onClick={()=>{setRewardBoy('joseph');setStudent('joseph')}} className={`pt-btn text-xs ${rewardBoy==='joseph'?'pt-active':''}`}>Joseph (Form 1 · {data?.gameStates?.joseph?.xpTotal??0} XP)</button>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#edf7f1] border border-[#9bc4b1]">
              <span className="font-bold text-[#4a6b5f]">Current Net XP</span>
              <div className="text-2xl font-extrabold text-[#165747]">{boyXp.toLocaleString()} XP</div>
            </div>
            <div className="p-3 rounded-xl bg-[#fff8e6] border border-[#e6c97a]">
              <span className="font-bold text-[#7a4a09]">Live Winning Streak</span>
              <div className="text-2xl font-extrabold text-[#8a520b]">🔥 {boyState?.streak??0} <span className="text-xs font-semibold">(Best: {boyState?.bestStreak??0})</span></div>
            </div>
            <div className="p-3 rounded-xl bg-[#fde8e8] border border-[#f8b4b4]">
              <span className="font-bold text-[#9b1c1c]">Fair-Play Warnings This Week</span>
              <div className="text-2xl font-extrabold text-[#9b1c1c]">{boyState?.fraudWarningsUsed??0} / 1</div>
            </div>
          </div>

          <div className="space-y-3">
            {boyDrafts.map(m=>{
              const reached=boyXp>=m.targetXp
              return <div key={m.tier} className={`p-3.5 rounded-2xl border grid md:grid-cols-[150px_130px_1fr_130px] gap-3 items-center ${m.claimed?'bg-[#e3f2e8] border-[#5da389]':reached?'bg-[#fff8e6] border-[#d98a2b]':'bg-white border-[#d5e3db]'}`}>
                <div>
                  <div className="text-xs font-extrabold uppercase text-[#165747]">Tier {m.tier}</div>
                  <div className="text-sm font-bold text-[#143930]">{m.tierName}</div>
                  <div className="text-xs text-[#58786c]">{m.claimed?'✓ Claimed':reached?'🎉 Unlocked!':`${(m.targetXp-boyXp).toLocaleString()} XP left`}</div>
                </div>
                <label className="text-xs font-bold text-[#4a6b5f]">
                  Target XP
                  <input type="number" min={100} max={500000} step={100} value={m.targetXp}
                    onChange={e=>updateDraft(m.tier,{targetXp:Number(e.target.value)})}
                    className="mt-1 px-3 py-2 rounded-xl border border-[#bcd2c5] bg-white text-sm font-bold"/>
                </label>
                <label className="text-xs font-bold text-[#4a6b5f]">
                  Mom’s Reward (visible to {rewardBoy==='john'?'John':'Joseph'})
                  <input type="text" maxLength={200} value={m.rewardText}
                    placeholder="e.g., Pick Sunday dinner, RM50 Lego fund, Movie outing…"
                    onChange={e=>updateDraft(m.tier,{rewardText:e.target.value})}
                    className="mt-1 px-3 py-2 rounded-xl border border-[#bcd2c5] bg-white text-sm"/>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-[#143930] cursor-pointer pt-4">
                  <input type="checkbox" checked={m.claimed} onChange={e=>updateDraft(m.tier,{claimed:e.target.checked})}
                    className="!w-5 !h-5 !min-h-0 !min-w-0 !m-0 accent-[#165747]"/>
                  Mark Claimed
                </label>
              </div>
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button type="button" disabled={savingRewards} onClick={()=>void saveMomRewards()} className="pt-primary text-sm">
              {savingRewards?'Saving…':`💾 Save Mom’s Rewards for ${rewardBoy==='john'?'John':'Joseph'}`}
            </button>
            {rewardMsg && <p className="text-sm font-bold text-[#165747] m-0">{rewardMsg}</p>}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-[#9b1c1c]">⚖️ Parent Fair-Play Penalty &amp; Bonus Controls</h2>
              <p className="text-xs text-[#58786c]">Deduct XP for confirmed cheating (resets streak to 0, floors total XP at 0) or award a parent bonus for {rewardBoy==='john'?'John':'Joseph'}.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={adjusting} className="pt-warn text-xs"
                onClick={()=>void applyXpAdjustment(lvl1,`Level 1 Fair-Play Warning Penalty (${lvl1} XP)`,'fraud_penalty')}>
                Level 1 Penalty ({lvl1} XP)
              </button>
              <button type="button" disabled={adjusting} className="pt-danger text-xs"
                onClick={()=>void applyXpAdjustment(lvl2,`Level 2 Confirmed Fraud — 1 Full Week (${lvl2} XP)`,'fraud_penalty')}>
                Level 2 Fraud: 1 Week ({lvl2} XP)
              </button>
              <button type="button" disabled={adjusting} className="pt-danger text-xs"
                onClick={()=>void applyXpAdjustment(lvl3,`Level 3 Repeat Fraud — 2 Weeks (${lvl3} XP)`,'fraud_penalty')}>
                Level 3 Repeat: 2 Weeks ({lvl3} XP)
              </button>
            </div>
            <div className="grid sm:grid-cols-[120px_1fr_auto] gap-2 items-end pt-2 border-t border-[#e5eee8]">
              <label className="text-xs font-bold text-[#4a6b5f]">
                Custom XP (−2500 to +500)
                <input type="number" min={-2500} max={500} value={customDelta} onChange={e=>setCustomDelta(e.target.value)}
                  className="mt-1 px-3 py-2 rounded-xl border border-[#bcd2c5] bg-white text-sm"/>
              </label>
              <label className="text-xs font-bold text-[#4a6b5f]">
                Reason Note
                <input type="text" value={customReason} onChange={e=>setCustomReason(e.target.value)}
                  placeholder="e.g., Great focus bonus / Manual correction"
                  className="mt-1 px-3 py-2 rounded-xl border border-[#bcd2c5] bg-white text-sm"/>
              </label>
              <button type="button" disabled={adjusting || !customReason.trim()} className="pt-primary text-xs"
                onClick={()=>{
                  const n=Number(customDelta)
                  if(!Number.isInteger(n) || n===0 || n<-2500 || n>500) return
                  void applyXpAdjustment(n,customReason.trim(),n<0?customNegKind:'parent_bonus')
                }}>
                Apply
              </button>
            </div>
            {Number(customDelta)<0 && <div className="flex flex-wrap items-center gap-3 text-xs text-[#4a6b5f]">
              <span className="font-bold">Deduction type:</span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="negKind" checked={customNegKind==='parent_penalty'} onChange={()=>setCustomNegKind('parent_penalty')} className="!w-4 !h-4 !min-h-0 !min-w-0 !m-0"/>
                Normal deduction (keeps streak)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="negKind" checked={customNegKind==='fraud_penalty'} onChange={()=>setCustomNegKind('fraud_penalty')} className="!w-4 !h-4 !min-h-0 !min-w-0 !m-0"/>
                Fraud penalty (resets streak to 0)
              </label>
            </div>}
            {adjustMsg && <p className="text-xs font-bold text-[#143930] bg-[#edf7f1] border border-[#9bc4b1] rounded-xl p-2.5 m-0">{adjustMsg}</p>}
          </div>

          <div className="bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-base font-extrabold text-[#143930]">🚨 {rewardBoy==='john'?'John':'Joseph'}’s Fair-Play Alerts &amp; XP Adjustments</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {(data?.adjustments??[]).filter(ad=>ad.student===rewardBoy).length===0 && (data?.integritySignals??[]).filter(sg=>sg.student===rewardBoy).length===0 && (
                <p className="text-[#58786c] p-3 rounded-xl bg-[#f7fbf8] border border-dashed border-[#9bc4b1]">
                  Clean record! No fraud alerts or manual XP adjustments for {rewardBoy==='john'?'John':'Joseph'} yet.
                </p>
              )}
              {(data?.adjustments??[]).filter(ad=>ad.student===rewardBoy).map(ad=>(
                <div key={ad.adjustmentId} className={`p-2.5 rounded-xl border flex justify-between gap-2 ${ad.delta<0?'bg-[#fde8e8] border-[#f8b4b4]':'bg-[#edf7f1] border-[#9bc4b1]'}`}>
                  <div>
                    <strong className="capitalize">{ad.student}</strong> · {ad.reason}
                    <div className="text-[#58786c]">{fmtDate(ad.createdAt)}</div>
                  </div>
                  <strong className={ad.delta<0?'text-[#9b1c1c]':'text-[#165747]'}>{ad.delta>0?'+':''}{ad.delta} XP</strong>
                </div>
              ))}
              {(data?.integritySignals??[]).filter(sg=>sg.student===rewardBoy).map(sg=>(
                <div key={sg.signalId} className="p-2.5 rounded-xl border bg-[#fff8e6] border-[#e6c97a] flex justify-between gap-2">
                  <div>
                    <strong className="capitalize">{sg.student}</strong> · Signal: <code>{sg.kind}</code>
                    <div className="text-[#58786c]">{fmtDate(sg.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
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
                className={`pt-btn text-xs ${!reflectionsOnly?'pt-active':''}`}>All Attempts</button>
              <button type="button" onClick={()=>setReflectionsOnly(true)}
                className={`pt-btn text-xs ${reflectionsOnly?'pt-active':''}`}>Reflections Only</button>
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
              <button type="button" onClick={()=>setWeekMode('A')} className={`pt-btn text-xs ${weekMode==='A'?'pt-active':''}`}>Week A (RBT)</button>
              <button type="button" onClick={()=>setWeekMode('B')} className={`pt-btn text-xs ${weekMode==='B'?'pt-active':''}`}>Week B (ASK)</button>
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
          <button type="button" onClick={downloadCsv} className="pt-primary text-xs">
            ⬇ Download Live Attempts CSV ({filteredAttempts.length} rows)
          </button>
          <div className="flex flex-col gap-2 text-sm font-semibold text-[#165747] pt-2 border-t border-[#e5eee8]">
            {data?.links?.parentSheet && <a href={data.links.parentSheet} target="_blank" rel="noreferrer" className="hover:underline">Open Google Sheet: Parent Tracker 2027 ↗</a>}
            {data?.links?.archiveSheet && <a href={data.links.archiveSheet} target="_blank" rel="noreferrer" className="hover:underline">Open Google Sheet: Attempt Archive 2027 ↗</a>}
            {data?.links?.textbookVault && <a href={data.links.textbookVault} target="_blank" rel="noreferrer" className="hover:underline">Open Private Drive: Textbook Vault ↗</a>}
          </div>
        </div>
      </section>}
    </div>
  </div>
}
