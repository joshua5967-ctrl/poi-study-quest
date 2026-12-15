export type ScheduleBlock={
  tier:'prime'|'secondary'|'life-quest'
  subject:string
  matchSubjects:string[]
  minutes:number
  style:string
}
export type DayPlan={
  dow:number
  dayName:string
  mode:'weekday'|'booster'|'life-quest'
  blocks:ScheduleBlock[]
  alternatingNote?:string
}

const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']

export function weekParity(t:number){
  // Malaysia time (UTC+8) week index parity: 0 = Week A (RBT), 1 = Week B (ASK)
  return Math.floor((t+28800)/(7*86400))%2
}

export function weeklySchedule(yearLevel:string,t:number):DayPlan[]{
  const isForm1=yearLevel==='Tingkatan 1'
  const wedTech=weekParity(t)===0?'RBT':'ASK'
  if(isForm1){
    return [
      {dow:1,dayName:'Monday',mode:'weekday',blocks:[
        {tier:'prime',subject:'Mathematics (DLP)',matchSubjects:['Mathematics'],minutes:45,style:'Deep thinking · fill-in-the-blank & HOTS'},
        {tier:'secondary',subject:'Geografi',matchSubjects:['Geografi','Geography'],minutes:45,style:'Relaxed · visual MCQ'}
      ]},
      {dow:2,dayName:'Tuesday',mode:'weekday',blocks:[
        {tier:'prime',subject:'Bahasa Melayu + KOMSAS',matchSubjects:['Bahasa Melayu'],minutes:45,style:'Deep thinking · on-demand English help'},
        {tier:'secondary',subject:'Sejarah',matchSubjects:['Sejarah','History'],minutes:45,style:'Relaxed · timeline MCQ'}
      ]},
      {dow:3,dayName:'Wednesday',mode:'weekday',blocks:[
        {tier:'prime',subject:'Science (DLP)',matchSubjects:['Science'],minutes:45,style:'Deep thinking · inquiry & structured'},
        {tier:'secondary',subject:`${wedTech} (Alternating Week)`,matchSubjects:['RBT','ASK','Teknologi dan Digital'],minutes:45,style:'Relaxed · practical MCQ'}
      ],alternatingNote:`This week: ${wedTech} (alternates RBT / ASK weekly)`},
      {dow:4,dayName:'Thursday',mode:'weekday',blocks:[
        {tier:'prime',subject:'Chinese (Mandarin)',matchSubjects:['Chinese','Bahasa Cina'],minutes:45,style:'Pinyin + audio · Verbal + Writing'},
        {tier:'secondary',subject:'English & Pendidikan Moral',matchSubjects:['English','Pendidikan Moral'],minutes:45,style:'Relaxed · textbook MCQ'}
      ]},
      {dow:5,dayName:'Friday',mode:'booster',blocks:[
        {tier:'prime',subject:'Mastery Booster (Prime)',matchSubjects:[],minutes:45,style:'Auto-picks weakest Prime or due review'},
        {tier:'secondary',subject:'Light Recap (Secondary)',matchSubjects:[],minutes:45,style:'Relaxed · MCQ refresh'}
      ]},
      {dow:6,dayName:'Saturday',mode:'life-quest',blocks:[
        {tier:'life-quest',subject:'Real-World Thinking & Smart Decisions',matchSubjects:['Life Quest'],minutes:60,style:'Money, logic & real-world scenarios'}
      ]},
      {dow:0,dayName:'Sunday',mode:'life-quest',blocks:[
        {tier:'life-quest',subject:'Communication, Habits & Mini-Builder',matchSubjects:['Life Quest'],minutes:60,style:'2-min pitch, habits & hands-on build'}
      ]}
    ]
  }
  return [
    {dow:1,dayName:'Monday',mode:'weekday',blocks:[
      {tier:'prime',subject:'Mathematics (DLP)',matchSubjects:['Mathematics'],minutes:45,style:'Deep thinking · fill-in-the-blank & HOTS'},
      {tier:'secondary',subject:'English',matchSubjects:['English'],minutes:45,style:'Relaxed · textbook reading & grammar MCQ'}
    ]},
    {dow:2,dayName:'Tuesday',mode:'weekday',blocks:[
      {tier:'prime',subject:'Bahasa Melayu',matchSubjects:['Bahasa Melayu'],minutes:45,style:'Deep thinking · on-demand English help'},
      {tier:'secondary',subject:'Sejarah',matchSubjects:['Sejarah','History'],minutes:45,style:'Relaxed · story & timeline MCQ'}
    ]},
    {dow:3,dayName:'Wednesday',mode:'weekday',blocks:[
      {tier:'prime',subject:'Science (DLP)',matchSubjects:['Science'],minutes:45,style:'Deep thinking · visual inquiry'},
      {tier:'secondary',subject:'RBT',matchSubjects:['RBT'],minutes:45,style:'Relaxed · Design & Tech MCQ'}
    ]},
    {dow:4,dayName:'Thursday',mode:'weekday',blocks:[
      {tier:'prime',subject:'Chinese (BC SK L2)',matchSubjects:['Chinese','Bahasa Cina'],minutes:45,style:'Pinyin + audio · Verbal + Writing'},
      {tier:'secondary',subject:'Pendidikan Moral & PJPK',matchSubjects:['Pendidikan Moral','PJPK'],minutes:45,style:'Relaxed · scenario MCQ'}
    ]},
    {dow:5,dayName:'Friday',mode:'booster',blocks:[
      {tier:'prime',subject:'Mastery Booster (Prime)',matchSubjects:[],minutes:45,style:'Auto-picks weakest Prime or due review'},
      {tier:'secondary',subject:'Light Recap (Secondary)',matchSubjects:[],minutes:45,style:'Relaxed · MCQ refresh'}
    ]},
    {dow:6,dayName:'Saturday',mode:'life-quest',blocks:[
      {tier:'life-quest',subject:'Real-World Thinking & Smart Decisions',matchSubjects:['Life Quest'],minutes:60,style:'Money, logic & real-world scenarios'}
    ]},
    {dow:0,dayName:'Sunday',mode:'life-quest',blocks:[
      {tier:'life-quest',subject:'Communication, Habits & Mini-Builder',matchSubjects:['Life Quest'],minutes:60,style:'2-min pitch, habits & hands-on build'}
    ]}
  ]
}

export function todaySchedule(yearLevel:string,t:number){
  const dow=new Date((t+28800)*1000).getUTCDay()
  const week=weeklySchedule(yearLevel,t)
  const today=week.find(d=>d.dow===dow)??{dow,dayName:DAYS[dow],mode:'weekday' as const,blocks:[]}
  return {today,week}
}

export function subjectPriority(subject:string,plan:DayPlan){
  const idx=plan.blocks.findIndex(b=>b.matchSubjects.includes(subject))
  return idx>=0?idx:99
}
