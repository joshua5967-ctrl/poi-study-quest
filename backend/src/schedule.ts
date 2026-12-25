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

export const SECONDARY_SUBJECTS=new Set([
  'English','Sejarah','Geografi','RBT','ASK','Pendidikan Moral','PJPK'
])

export function isSecondarySubject(subject:string):boolean{
  return SECONDARY_SUBJECTS.has(subject)
}

// A question that can only be answered by looking at its list ("Which of these ...") is multiple choice only.
// student-app/src/main.tsx keeps a copy of these rules; a test checks that the two are the same.
const MCQ_ONLY_STEM=/\b(which (of|fraction|amount|part|one|statement|sentence|option|answer|pair|group|set|order|step|method|action|rule|reason|example|diagram|graph)|not equal|not a|not an|not true|except|choose the|select the|pilih (ayat|pernyataan|jawapan|urutan|langkah|cara)|manakah|yang manakah|(yang|antara) berikut|apakah nilai|bukan)\b/i
const MCQ_ONLY_ZH=/哪一(个|句|项|种)|哪(个|些)|(以下|下面|下列)/

export function isFitbEligible(prompt:{kind?:string,text?:string,options?:string[]} | null | undefined):boolean{
  if(!prompt || prompt.kind!=='choice' || !Array.isArray(prompt.options) || prompt.options.length===0) return false
  const text=String(prompt.text??'')
  if(MCQ_ONLY_STEM.test(text) || MCQ_ONLY_ZH.test(text)) return false
  for(const opt of prompt.options){
    const s=String(opt??'').trim()
    const words=s.split(/\s+/).filter(Boolean)
    if(words.length>=4 || [...s].length>=28) return false
    if(/[\u4e00-\u9fff]/.test(s) && s.replace(/\s+/g,'').length>=8) return false
  }
  return true
}

/** The mode a question really runs in. One that needs its list is never typed, even when an older app version or the
 * first try saved it as Fill in the Blank. */
export function modeFor(prompt:{kind?:string,text?:string,options?:string[]} | null | undefined,saved:unknown):'fitb'|'mtpc'|null{
  if(saved!=='fitb') return saved==='mtpc'?'mtpc':null
  return prompt?.kind==='choice' && !isFitbEligible(prompt)?'mtpc':'fitb'
}

export function weekParity(t:number){
  // Malaysia time (UTC+8) Monday-aligned week index parity: 0 = Week A (RBT), 1 = Week B (ASK)
  // Unix epoch (1970-01-01) was Thursday, so +3 days (259200s) aligns boundaries to Monday 00:00 MYT.
  return Math.floor((t+28800+259200)/(7*86400))%2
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
        {tier:'secondary',subject:`${wedTech} (Alternating Week)`,matchSubjects:[wedTech,'Teknologi dan Digital'],minutes:45,style:'Relaxed · practical MCQ'}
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
