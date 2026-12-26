import {useState} from 'react'
import {boyName,groupByDay,groupSummary,isLifeQuest,matchesSearch,timeLabel} from './archive'
import type {ArchiveGroup,ArchiveRow} from './archive'

const CARD='bg-[#fffdf6] border border-[#d6e2d8] rounded-2xl p-5 shadow-sm space-y-3'
const NO_TEXT='(The wording of this question is no longer stored.)'

function LessonName({group}:{group:ArchiveGroup}){
  return <><b>{boyName(group.student)}</b> · {group.subject && <>{group.subject} · </>}{group.lessonTitle}</>
}

function Result({row}:{row:ArchiveRow}){
  const [text,color]=row.ownWords?['Own words ✓','#1d5e6d']:row.correct?['Right ✓','#165747']:['Not yet','#b45309']
  return <span className="text-xs font-bold whitespace-nowrap" style={{color}}>{text}</span>
}

export function ArchiveTab({rows,failed,olderLeftOut}:{rows:ArchiveRow[]|null,failed:boolean,olderLeftOut:boolean}){
  const [search,setSearch]=useState('')
  const [lifeOnly,setLifeOnly]=useState(false)
  if(!rows) return <section className={CARD}><p role="status" className="text-sm text-[#4a6b5f]">
    {failed?'Could not load the saved answers. Please press Refresh Live.':'Loading saved answers…'}</p></section>

  const searching=search.trim()!==''
  const found=rows.filter(r=>matchesSearch(r,search))
  const ownDays=groupByDay(found.filter(r=>r.ownWords))
  const listDays=groupByDay(lifeOnly?found.filter(isLifeQuest):found)
  const listed=listDays.reduce((n,d)=>n+d.answers,0)
  // Starting a search opens every match; clearing it goes back to only the newest day.
  const mode=searching?'search':'all'

  return <section className="space-y-6">
    {failed && <p role="status" className="text-sm font-bold text-[#b45309]">Could not refresh just now. These are the answers loaded earlier.</p>}
    <label className="block">
      <span className="text-sm font-bold text-[#143930]">Search both lists</span>
      <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="A word from a question, answer or lesson"
        className="mt-1 w-full px-4 py-2.5 rounded-xl border border-[#bcd2c5] bg-white text-sm"/>
    </label>

    <div className={CARD}>
      <div>
        <h2 className="text-base font-bold text-[#143930]">Life Quest &amp; own-words answers</h2>
        <p className="text-xs text-[#58786c]">The question, then exactly what he wrote. Tap a day or a lesson to open or close it.</p>
      </div>
      {ownDays.length===0 && <p className="text-sm text-[#4a6b5f]">{searching?'No own-words answer matches your search.':'Nothing yet. Answers appear here after a Life Quest or an own-words question.'}</p>}
      {ownDays.map((day,i)=>(
        <details key={mode+day.key} open={searching||i===0} className="archive-day">
          <summary><span className="font-bold">{day.label}</span><span className="archive-count">{day.answers} answer{day.answers===1?'':'s'}</span></summary>
          <div className="space-y-2 pt-3">
            {day.groups.map((g,n)=>(
              <details key={mode+g.key} open={searching||(i===0 && n===0)} className="archive-lesson">
                <summary><span><LessonName group={g}/></span><span className="archive-count">{g.rows.length} answer{g.rows.length===1?'':'s'}</span></summary>
                <div className="space-y-3 pb-3">
                {g.rows.map(r=>(
                  <div key={r.attemptId} className="p-4 rounded-2xl bg-[#f4fbfc] border border-[#9dcad4]">
                    <p className="text-sm font-bold text-[#143930] whitespace-pre-line">{r.questionText||NO_TEXT}</p>
                    <p className="mt-2 pl-3 border-l-4 border-[#9dcad4] text-sm text-[#143930] leading-relaxed whitespace-pre-line break-words">{r.answer}</p>
                    <p className="mt-2 text-xs text-[#58786c]">{timeLabel(r.ts)}</p>
                  </div>
                ))}
                </div>
              </details>
            ))}
          </div>
        </details>
      ))}
    </div>

    <div className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#143930]">All answers ({listed})</h2>
          <p className="text-xs text-[#58786c]">Tap a lesson to see its questions and results.{olderLeftOut?' Older days are not listed here; the Archive Sheet has them.':''}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-pressed={!lifeOnly} onClick={()=>setLifeOnly(false)} className={`pt-btn text-xs ${!lifeOnly?'pt-active':''}`}>All lessons</button>
          <button type="button" aria-pressed={lifeOnly} onClick={()=>setLifeOnly(true)} className={`pt-btn text-xs ${lifeOnly?'pt-active':''}`}>Life Quest only</button>
        </div>
      </div>
      {listDays.length===0 && <p className="text-sm text-[#4a6b5f]">{searching?'No answer matches your search.':'No answers yet.'}</p>}
      {listDays.map((day,i)=>(
        <details key={mode+day.key} open={searching||i===0} className="archive-day">
          <summary><span className="font-bold">{day.label}</span><span className="archive-count">{day.answers} answer{day.answers===1?'':'s'}</span></summary>
          <div className="space-y-2 pt-3">
            {day.groups.map(g=>(
              <details key={mode+g.key} open={searching} className="archive-lesson">
                <summary><span><LessonName group={g}/></span>
                  <span className="archive-count">{searching?`${g.rows.length} match${g.rows.length===1?'':'es'}`:groupSummary(g)}</span></summary>
                <ul className="divide-y divide-[#ebf2ee]">
                  {g.rows.map(r=>(
                    <li key={r.attemptId} className="py-2.5 flex flex-wrap sm:flex-nowrap items-start justify-between gap-x-4 gap-y-1">
                      <p className="text-sm text-[#143930] whitespace-pre-line break-words min-w-0 w-full">{r.questionText||NO_TEXT}</p>
                      <p className="flex items-center gap-3 text-xs text-[#58786c] whitespace-nowrap">
                        <span>{timeLabel(r.ts)}</span><span>Try {r.cycle+1}</span><Result row={r}/><span className="font-bold text-[#143930]">{r.xp} XP</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </details>
      ))}
    </div>
  </section>
}
