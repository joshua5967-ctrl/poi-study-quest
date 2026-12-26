// What the Parent Overview chart shows, worked out from the per-lesson counts the server sends. No page code, so it can be tested.
export type LessonProgress={
  student:string,lessonId:string,subject:string,lifeQuest:boolean
  questions:number   // questions in the lesson, without the review-day one
  done:number        // of those, answered at least once
  marked:number      // answered, and fair to count
  right:number       // of those, right on the first ever answer
  answers:number,xp:number
}
export type DayCount={student:string,day:number,questions:number}
export type ProgressData={lessons:LessonProgress[],days:DayCount[],today:number}
export type Status='strong'|'track'|'help'|'early'|'none'
export type SubjectRow={subject:string,done:number,questions:number,marked:number,right:number,pct:number|null,status:Status}

export const STRONG=80, TRACK=50, ENOUGH=10
export const STATUS:Record<Status,{icon:string,label:string}>={
  strong:{icon:'★',label:'Strong'},track:{icon:'✓',label:'On track'},help:{icon:'!',label:'Needs help'},
  early:{icon:'…',label:'Too early to say'},none:{icon:'○',label:'Not started'}
}

export const percent=(right:number,marked:number)=>marked?Math.round(right/marked*100):null

/** The status uses the same rounded number the page shows, so "80%" always reads as Strong. */
export function statusOf(right:number,marked:number,done=marked):Status{
  if(!done) return 'none'
  if(marked<ENOUGH) return 'early'
  const p=percent(right,marked)!
  return p>=STRONG?'strong':p>=TRACK?'track':'help'
}

/** One row per subject, weakest first; too early and not started go last. Life Quest has no right or wrong, so it is not here. */
export function subjectRows(lessons:LessonProgress[],student:string):SubjectRow[]{
  const by=new Map<string,LessonProgress[]>()
  for(const l of lessons) if(l.student===student && !l.lifeQuest) by.set(l.subject,[...(by.get(l.subject)??[]),l])
  const sum=(ls:LessonProgress[],k:'done'|'questions'|'marked'|'right')=>ls.reduce((n,l)=>n+l[k],0)
  const last=(r:SubjectRow)=>r.status==='none'?2:r.status==='early'?1:0
  return [...by].map(([subject,all]):SubjectRow=>{
    const started=all.filter(l=>l.done>0), marked=sum(all,'marked'), right=sum(all,'right'), done=sum(all,'done'), status=statusOf(right,marked,done)
    return {subject,done,questions:sum(started,'questions'),marked,right,pct:status==='early'||status==='none'?null:percent(right,marked),status}
  }).sort((a,b)=>last(a)-last(b) || (a.pct??0)-(b.pct??0) || a.subject.localeCompare(b.subject))
}

export function lifeQuestDone(lessons:LessonProgress[],student:string){
  const ls=lessons.filter(l=>l.student===student && l.lifeQuest)
  return {done:ls.reduce((n,l)=>n+l.done,0),questions:ls.reduce((n,l)=>n+l.questions,0)}
}

/** "2 strong, 6 on track, 1 needs help · 1 too early to say · 2 not started" */
export function summaryLine(rows:SubjectRow[]):string{
  const n=(s:Status)=>rows.filter(r=>r.status===s).length, help=n('help')
  return [`${n('strong')} strong, ${n('track')} on track, ${help} need${help===1?'s':''} help`,
    ...(n('early')?[`${n('early')} too early to say`]:[]),...(n('none')?[`${n('none')} not started`]:[])].join(' · ')
}

/** The last seven Malaysian days, oldest first, with 0 for a day without answers. Days are counted from 1 January 1970. */
export function lastSevenDays(data:ProgressData,student:string){
  return Array.from({length:7},(_,i)=>{
    const day=data.today-6+i, date=new Date(day*86400000)
    const name=(o:Intl.DateTimeFormatOptions)=>date.toLocaleDateString('en-GB',{timeZone:'UTC',...o})
    return {day,label:i===6?'Today':name({weekday:'short'}),date:name({day:'numeric',month:'short'}),
      questions:data.days.find(d=>d.student===student && d.day===day)?.questions??0}
  })
}
