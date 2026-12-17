import {useState} from 'react'
import {api,ApiError} from './data'

type IssueCategory='broken_question'|'input_stuck'|'network_error'|'grading_glitch'|'other'

type SupportResponse={
  logId:string
  triageType:'resolved_immediately'|'valid_blocker_skip'|'needs_parent_review'
  kidMessage:string
  canSafeSkip:boolean
  recommendedSkip:boolean
  safeSkipsUsedToday:number
  safeSkipCap:number
  recordedForParent:boolean
}

const CATEGORIES:{id:IssueCategory,icon:string,label:string,hint:string}[]=[
  {id:'broken_question',icon:'🖼️',label:'Question or picture looks broken',hint:'Missing diagram, weird text, or unreadable question'},
  {id:'input_stuck',icon:'⌨️',label:'Keyboard, mic, or button stuck',hint:'Cannot type, mic won’t hear, or button won’t click'},
  {id:'network_error',icon:'🌐',label:'Loading or internet error',hint:'Stuck waiting, timeout, or app error popped up'},
  {id:'grading_glitch',icon:'❓',label:'Answer or grading looks glitchy',hint:'Something unfair or confusing happened when checking'},
  {id:'other',icon:'🔧',label:'Something else went wrong',hint:'Any other tech glitch during study or quiz'}
]

export function TechSupportModal({
  studentId,
  instanceId,
  subject,
  questionId,
  initialCategory,
  autoError,
  onClose,
  onRetrySync,
  onSafeSkipped
}:{
  studentId:string
  instanceId:string
  subject?:string
  questionId?:string
  initialCategory?:IssueCategory
  autoError?:string
  onClose:()=>void
  onRetrySync:()=>void
  onSafeSkipped:(message:string)=>void
}){
  const [category,setCategory]=useState<IssueCategory>(initialCategory??(autoError?'network_error':'broken_question'))
  const [note,setNote]=useState('')
  const [busy,setBusy]=useState(false)
  const [skipping,setSkipping]=useState(false)
  const [err,setErr]=useState('')
  const [reply,setReply]=useState<SupportResponse|null>(null)

  async function submitReport(){
    if(busy) return
    setBusy(true)
    setErr('')
    try{
      const diagnostics={
        online:typeof navigator!=='undefined'?navigator.onLine:true,
        autoError:autoError??'',
        subject:subject??'',
        questionId:questionId??'',
        ua:typeof navigator!=='undefined'?navigator.userAgent.slice(0,180):''
      }
      const res=await api<SupportResponse>('support/report',{
        instanceId,
        category,
        note:note.trim(),
        diagnostics
      },studentId)
      setReply(res)
    }catch{
      setErr('Gemini Tech Help could not reach the server right now. Don’t worry — your XP and streak are still safe! Check Wi-Fi and tap Retry, or let Dad & Mum know.')
    }finally{
      setBusy(false)
    }
  }

  async function handleSafeSkip(){
    if(!reply || !instanceId || skipping) return
    setSkipping(true)
    setErr('')
    try{
      const res=await api<{skipped:boolean,message?:string}>('support/safe-skip',{
        logId:reply.logId,
        instanceId
      },studentId)
      onSafeSkipped(res.message??'🛡️ Question safely skipped with 0 XP penalty! Your winning streak is safe, and this issue is logged for Dad & Mum.')
    }catch(e){
      if(e instanceof ApiError && e.status===409){
        setErr('You’ve already used 2 Safe Skips today (or this question is already closed). Don’t worry — your report is logged for Dad & Mum, and your XP is safe!')
      }else{
        setErr('Could not complete Safe Skip right now. Check Wi-Fi and try again — your XP is safe.')
      }
    }finally{
      setSkipping(false)
    }
  }

  return <div className="tech-backdrop" role="dialog" aria-modal="true" aria-label="Gemini Tech Help" lang="en">
    <div className="tech-modal">
      <div className="tech-head">
        <div>
          <span className="tech-pill">🛡️ XP &amp; Streak Protected</span>
          <h3>🛠️ Gemini Tech Help</h3>
          <p className="tech-sub">Don’t worry — technical glitches will <strong>never</strong> cost you XP or break your streak.</p>
        </div>
        <button type="button" className="tech-close" onClick={onClose} aria-label="Close Tech Help">✕</button>
      </div>

      {autoError && <div className="tech-auto-banner">
        <strong>⚡ App glitch detected automatically:</strong> {autoError}
      </div>}

      {!reply?<>
        <div className="tech-cats">
          {CATEGORIES.map(c=><button key={c.id} type="button"
            className={'tech-cat'+(category===c.id?' active':'')}
            onClick={()=>setCategory(c.id)}>
            <span className="tech-cat-icon">{c.icon}</span>
            <span>
              <strong>{c.label}</strong>
              <small>{c.hint}</small>
            </span>
          </button>)}
        </div>

        <label className="tech-note-label">
          Tell Gemini what happened (optional)
          <input maxLength={350} value={note} onChange={e=>setNote(e.target.value)}
            placeholder="e.g., The picture is blank or the keyboard won’t pop up…"/>
        </label>

        {err && <p className="tech-err" role="alert">{err}</p>}

        <div className="tech-actions">
          <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="primary" disabled={busy} onClick={()=>void submitReport()}>
            {busy?'Gemini is checking…':'🤖 Ask Gemini to Help →'}
          </button>
        </div>
      </>:<>
        <div className={'tech-reply-card '+reply.triageType}>
          <div className="tech-reply-badge">
            {reply.triageType==='valid_blocker_skip'
              ?'🛡️ Valid Tech Issue — Penalty-Free Safe Skip Ready'
              :reply.triageType==='resolved_immediately'
                ?'✅ Quick Fix Suggested · Also Logged for Dad & Mum'
                :'📝 Recorded in Log Report for Dad & Mum'}
          </div>
          <p className="tech-reply-text"><strong>🤖 Gemini:</strong> {reply.kidMessage}</p>
          <div className="tech-reply-meta">
            <span>📋 Saved to Parent Tech Log</span>
            {instanceId && <span>⏭️ Safe Skips used today: {reply.safeSkipsUsedToday}/{reply.safeSkipCap}</span>}
          </div>
        </div>

        {err && <p className="tech-err" role="alert">{err}</p>}

        <div className="tech-actions">
          <button type="button" onClick={()=>{onRetrySync();onClose()}} disabled={skipping}>
            ↻ Try Again / Back to Quiz
          </button>
          {instanceId && reply.canSafeSkip && <button type="button"
            className={reply.recommendedSkip?'primary':'tech-skip-btn'}
            disabled={skipping}
            onClick={()=>void handleSafeSkip()}>
            {skipping?'Skipping safely…':reply.recommendedSkip?'⏭️ Safe Skip Question (0 XP Penalty)':'Still stuck? Safe Skip (0 XP Penalty)'}
          </button>}
        </div>
      </>}
    </div>
  </div>
}
