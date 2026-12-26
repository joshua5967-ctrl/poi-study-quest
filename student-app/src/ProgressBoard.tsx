import {STATUS,STRONG,lastSevenDays,lifeQuestDone,subjectRows,summaryLine} from './subjectProgress'
import type {ProgressData,SubjectRow} from './subjectProgress'

const NAMES:Record<string,string>={john:'John · Standard 4',joseph:'Joseph · Form 1'}

function Row({r}:{r:SubjectRow}){
  const s=STATUS[r.status], detail=r.marked?`${r.right} of ${r.marked} right on the first try`:'No answers yet'
  return <li className="pb-row" title={`${r.subject}: ${detail}`}>
    <div className="pb-head">
      <span className="pb-subject">{r.subject}</span>
      <span className={`pb-status pb-${r.status}`}><span aria-hidden="true">{s.icon}</span> {s.label}</span>
    </div>
    <div className="pb-line">
      <div className="pb-bar" aria-hidden="true">
        {r.pct!==null && <><div className={`pb-fill pb-${r.status}`} style={{width:`${r.pct}%`}}/>
          <div className="pb-goal" style={{left:`${STRONG}%`}}/></>}
      </div>
      <span className="pb-pct">{r.pct===null?'—':<>{r.pct}%<span className="sr-only"> right on the first try</span></>}</span>
    </div>
    {r.done>0 && <p className="pb-small">{r.done} of {r.questions} questions done</p>}
  </li>
}

export function ProgressBoard({data,failed,students}:{data:ProgressData|null,failed:boolean,students:string[]}){
  if(!data) return <p role="status" className="pb-card text-sm text-[#4a6b5f]">{failed?'Could not load the progress chart. Please press Refresh Live.':'Loading progress…'}</p>
  const weeks=students.map(s=>lastSevenDays(data,s)), top=Math.max(1,...weeks.flat().map(d=>d.questions))
  return <div className="space-y-2">
    {failed && <p role="status" className="text-sm font-bold text-[#b45309]">Could not refresh just now. This is the progress loaded earlier.</p>}
    <div className={students.length>1?'grid lg:grid-cols-2 gap-6 items-start':''}>
      {students.map((student,i)=>{
        const rows=subjectRows(data.lessons,student), life=lifeQuestDone(data.lessons,student), total=weeks[i].reduce((n,d)=>n+d.questions,0)
        return <section key={student} className="pb-card" aria-label={`Progress by subject, ${NAMES[student]}`}>
          <h2 className="text-lg font-extrabold text-[#143930]">{NAMES[student]}</h2>
          <p className="text-sm font-bold text-[#143930]">{summaryLine(rows)}</p>
          <p className="pb-small">Bar = right on the first try. Thin line = {STRONG}% (Strong). Weakest subject first.</p>
          <ul className="pb-rows">{rows.map(r=><Row key={r.subject} r={r}/>)}</ul>
          {life.questions>0 && <p className="pb-life"><b>Life Quest</b> · {life.done} of {life.questions} questions done <span className="pb-small">(not marked right or wrong)</span></p>}
          <h3 className="pb-week-title">Questions answered, last 7 days <span className="pb-small">· {total} in all</span></h3>
          <ol className="pb-week">
            {weeks[i].map(d=><li key={d.day} title={`${d.date}: ${d.questions} question${d.questions===1?'':'s'}`}>
              <span className="pb-col"><span className="pb-count">{d.questions}</span><span className="pb-col-fill" aria-hidden="true" style={{height:`${d.questions/top*64}px`}}/></span>
              <span className="pb-day">{d.label}</span><span className="sr-only">{d.date}</span>
            </li>)}
          </ol>
        </section>
      })}
    </div>
  </div>
}
