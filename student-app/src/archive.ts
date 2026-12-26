// Groups the parent page's saved answers by day, then boy and lesson. No page code here, so it can be tested on its own.
export type ArchiveRow={
  attemptId:string,student:string,ts:number,lessonId:string,subject:string,lessonTitle:string,
  questionText:string,cycle:number,correct:boolean,xp:number,ownWords:boolean,answer:string
}
export type ArchiveGroup={key:string,student:string,lessonId:string,subject:string,lessonTitle:string,lifeQuest:boolean,rows:ArchiveRow[]}
export type ArchiveDay={key:string,label:string,answers:number,groups:ArchiveGroup[]}

const ZONE='Asia/Kuala_Lumpur'
const dayKey=(ts:number)=>new Date(ts*1000).toLocaleDateString('en-CA',{timeZone:ZONE})
export const dayLabel=(ts:number)=>new Date(ts*1000).toLocaleDateString('en-GB',{timeZone:ZONE,weekday:'long',day:'numeric',month:'long',year:'numeric'})
export const timeLabel=(ts:number)=>new Date(ts*1000).toLocaleTimeString('en-GB',{timeZone:ZONE,hour:'2-digit',minute:'2-digit'})
export const boyName=(student:string)=>student==='john'?'John':'Joseph'
export const isLifeQuest=(r:{lessonId:string})=>r.lessonId.includes('_life_')

/** The word search: who, subject, lesson, the question itself and the boy's own words. */
export function matchesSearch(r:ArchiveRow,search:string):boolean{
  const words=search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const text=[boyName(r.student),r.subject,r.lessonTitle,r.lessonId,r.questionText,r.answer].join(' ').toLowerCase()
  return words.every(w=>text.includes(w))
}

/** Newest day first; inside a day, the newest lesson first; inside a lesson, in the order he answered. */
export function groupByDay(rows:ArchiveRow[]):ArchiveDay[]{
  const days=new Map<string,ArchiveDay>()
  for(const r of [...rows].sort((a,b)=>b.ts-a.ts)){
    const dk=dayKey(r.ts), gk=[dk,r.student,r.lessonId].join('|')
    if(!days.has(dk)) days.set(dk,{key:dk,label:dayLabel(r.ts),answers:0,groups:[]})
    const day=days.get(dk)!
    let g=day.groups.find(x=>x.key===gk)
    if(!g) day.groups.push(g={key:gk,student:r.student,lessonId:r.lessonId,subject:r.subject,lessonTitle:r.lessonTitle,lifeQuest:isLifeQuest(r),rows:[]})
    g.rows.unshift(r)
    day.answers++
  }
  return [...days.values()]
}

/** "18 answers · 14 right first try · 1 in own words", or "16 in own words". Own-words answers have no right or wrong, so they are counted apart. */
export function groupSummary(g:ArchiveGroup):string{
  const marked=g.rows.filter(r=>!r.ownWords), own=g.rows.length-marked.length, n=g.rows.length
  if(own===n) return `${n} in own words`
  return [`${n} answer${n===1?'':'s'}`,
    ...(marked.length?[`${marked.filter(r=>r.cycle===0 && r.correct).length} right first try`]:[]),
    ...(own?[`${own} in own words`]:[])].join(' · ')
}
