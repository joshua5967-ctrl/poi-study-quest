import {useEffect,useMemo,useState} from 'react'
import {api} from './data'

export interface TextbookEntry {
  id: string
  yearLevel: string
  subject: string
  curriculum: string
  textbookRef: string
  chapter: string
  pages: string
  lessonIds: string[]
  summary: string
  keyPoints: string[]
  examples: string[]
  glossary?: { term: string; en: string }[]
  keywords: string[]
}

export interface LibraryData {
  yearLevel: string
  vaultUrl: string
  vaultLabel: string
  entries: TextbookEntry[]
}

export function TextbookLibrary({
  studentId,
  activeLessonId,
  activeSubject,
  onClose
}:{
  studentId:string
  activeLessonId?:string
  activeSubject?:string
  onClose:()=>void
}){
  const [data,setData]=useState<LibraryData|null>(null)
  const [error,setError]=useState('')
  const [query,setQuery]=useState('')
  const [subject,setSubject]=useState<string>('ALL')

  useEffect(()=>{
    let live=true
    api<LibraryData>('library/reference',undefined,studentId)
      .then(res=>{if(live) setData(res)})
      .catch(()=>{if(live) setError('Could not load Textbook Library right now.')})
    return ()=>{live=false}
  },[studentId])

  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape') onClose()}
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[onClose])

  const subjects=useMemo(()=>{
    if(!data) return []
    return Array.from(new Set(data.entries.map(e=>e.subject)))
  },[data])

  const filtered=useMemo(()=>{
    if(!data) return []
    const q=query.trim().toLowerCase()
    const terms=q?q.split(/\s+/).filter(Boolean):[]
    const list=data.entries.filter(e=>{
      if(subject==='CURRENT'){
        if(activeLessonId && e.lessonIds.includes(activeLessonId)) return true
        if(activeSubject && e.subject===activeSubject) return true
        return false
      }
      if(subject!=='ALL' && e.subject!==subject) return false
      if(!terms.length) return true
      const hay=[
        e.subject,e.chapter,e.textbookRef,e.summary,
        ...e.keyPoints,...e.examples,...e.keywords,
        ...(e.glossary??[]).flatMap(g=>[g.term,g.en])
      ].join(' ').toLowerCase()
      return terms.every(t=>hay.includes(t))
    })
    return list.sort((a,b)=>{
      const am=(activeLessonId && a.lessonIds.includes(activeLessonId))?0:(activeSubject && a.subject===activeSubject)?1:2
      const bm=(activeLessonId && b.lessonIds.includes(activeLessonId))?0:(activeSubject && b.subject===activeSubject)?1:2
      return am-bm
    })
  },[data,query,subject,activeLessonId,activeSubject])

  const hasCurrentMatch=!!data && data.entries.some(e=>(activeLessonId && e.lessonIds.includes(activeLessonId)) || (activeSubject && e.subject===activeSubject))

  return <div className="overlay lib-overlay" role="dialog" aria-modal="true" aria-label="Textbook Reference Library"
    onClick={e=>{if(e.target===e.currentTarget) onClose()}}>
    <section className="paper lib-sheet">
      <div className="lib-head">
        <div>
          <span className="tag">Private Family Library · {data?.yearLevel ?? 'Loading…'}</span>
          <h2 className="m-0 mt-1">📚 Textbook Reference Library</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close Textbook Library">✕ Close</button>
      </div>

      {data && <div className="lib-vault-bar">
        <span>Need the full printed diagram or page? Open your private PDF folder:</span>
        <a className="demo-link lib-vault-btn" href={data.vaultUrl} target="_blank" rel="noopener noreferrer">
          📄 Open Textbook PDF Vault (Google Drive) ↗
        </a>
      </div>}

      <div className="lib-controls">
        <label className="lib-search-label">
          Search any topic, formula, word, or chapter
          <input
            type="search"
            value={query}
            onChange={e=>setQuery(e.target.value)}
            placeholder="e.g. fractions, density, bearing, kata sendi, binary, sumber primer…"
            autoFocus
          />
        </label>
        <div className="lib-chips" role="group" aria-label="Filter by subject">
          <button type="button" className={'glossary-pill'+(subject==='ALL'?' active':'')} onClick={()=>setSubject('ALL')}>All subjects</button>
          {hasCurrentMatch && <button type="button" className={'glossary-pill'+(subject==='CURRENT'?' active':'')} onClick={()=>setSubject('CURRENT')}>★ This lesson</button>}
          {subjects.map(s=><button key={s} type="button" className={'glossary-pill'+(subject===s?' active':'')} onClick={()=>setSubject(s)}>{s}</button>)}
        </div>
      </div>

      {error && <p role="alert" className="notice feedback-try">{error}</p>}
      {!data && !error && <p>Loading textbook reference notes…</p>}

      {data && <div className="lib-list">
        {filtered.length===0 && <p className="notice">No textbook notes matched “{query}”. Try a shorter keyword or open the Google Drive PDF Vault above.</p>}
        {filtered.map(entry=>{
          const isCurrent=(activeLessonId && entry.lessonIds.includes(activeLessonId)) || (activeSubject && entry.subject===activeSubject)
          return <article key={entry.id} className={'lib-card'+(isCurrent?' current':'')}>
            <div className="lib-card-head">
              <span className="tag">{entry.subject} · {entry.pages}</span>
              {isCurrent && <span className="stretch-chip">★ Matches current lesson</span>}
            </div>
            <h3>{entry.chapter}</h3>
            <p className="lib-ref">{entry.textbookRef}</p>
            <p className="lib-summary">{entry.summary}</p>
            <div className="lib-section">
              <strong>Key points & formulas</strong>
              <ul>{entry.keyPoints.map((pt,i)=><li key={i}>{pt}</li>)}</ul>
            </div>
            {entry.examples.length>0 && <div className="lib-section lib-examples">
              <strong>Worked examples</strong>
              <ul>{entry.examples.map((ex,i)=><li key={i}>{ex}</li>)}</ul>
            </div>}
            {entry.glossary && entry.glossary.length>0 && <div className="lib-glossary">
              {entry.glossary.map(g=><span key={g.term} className="lib-term"><strong>{g.term}</strong>: {g.en}</span>)}
            </div>}
          </article>
        })}
      </div>}
    </section>
  </div>
}
