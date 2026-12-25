import type {XpRules} from './xpText'
import type {LessonUI,WidgetReference} from '../animation-widgets/widget-interfaces'
export type GlossaryItem={term:string,pinyin?:string,en:string}
export type PromptSupport={pinyin?:string,audioText?:string,englishGuide?:string,glossary?:GlossaryItem[]}
export type QuestionVisual=
  |{kind:'fraction-bar',caption?:string,params:{parts:number,shaded:number,targetParts?:number,groupSize?:number}}
  |{kind:'fraction-compare',caption?:string,params:{aLabel:string,aParts:number,aShaded:number,bLabel:string,bParts:number,bShaded:number}}
  |{kind:'number-line',caption?:string,params:{start:number,delta:number,delta2?:number,unit?:string,mode:'vertical'|'horizontal'|'diver'}}
  |{kind:'equation-balance',caption?:string,params:{leftExpr:string,rightExpr:string}}
  |{kind:'science-scene',caption?:string,params:{scene:'droopy-plant'|'cold-glass'|'growth-chart'|'sort-baskets'|'temp-beakers'|'stopwatch-beaker'|'unfair-plants'|'mass-balance'}}
  |{kind:'context-scene',caption?:string,params:{scene:'school'|'library'|'canteen'|'classroom'|'clock-club'|'preposition-strip'|'komsas-poem'|'teak-desk'|'wallet-budget'|'pitch-stage'|'habit-loop'|'mini-builder'|'compass-map'|'timeline-scroll'|'workshop-blueprint'}}
export type BlockProgress={
  lessonId:string,subject:string,title:string,done:number,total:number,completed:boolean,stretchUnlocked:boolean,later?:number,doneForToday?:boolean
}
export type ScheduleBlock={
  tier:'prime'|'secondary'|'life-quest',subject:string,matchSubjects:string[],minutes:number,style:string
}
export type DayPlan={
  dow:number,dayName:string,mode:'weekday'|'booster'|'life-quest',blocks:ScheduleBlock[],alternatingNote?:string
}
export type ScheduleSummary={today:DayPlan,week:DayPlan[]}
export type Milestone={
  tier:number,tierName:string,targetXp:number,rewardText:string,claimedAt:number|null
}
export type Item={
  instanceId:string,questionId:string,role:string,preStep:string,hint:string|null,cycle:number,
  lesson:{lessonId:string,title:string,subject:string,yearLevel:string,language:string,widgets:WidgetReference[],ui:LessonUI},
  prompt:{text:string,kind:'choice'|'text'|'reflection',options?:string[],clarification?:string,support?:PromptSupport,visual?:QuestionVisual}
}
export type Summary={
  xpTotal:number,attemptsToday:number,correctToday:number,reviewsDue:number,day:string,
  streak?:number,bestStreak?:number,nextStreakBonusPct?:number,fraudWarningsUsed?:number,
  softLaunchNoLoss?:boolean,xpRules?:XpRules,xpFreshStart?:boolean,
  milestones?:Milestone[],
  skills:{skillId:string,mastery:string,nextDueAt:number|null}[]
}
export type Attempt={instanceId:string,attemptId:string,answer:string}
type Entry={key:string[],value:unknown}
let opening:Promise<IDBDatabase>|undefined
function open(){
  return opening??=new Promise<IDBDatabase>((resolve,reject)=>{
    const r=indexedDB.open('poi-study',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('work',{keyPath:'key'})
    r.onsuccess=()=>resolve(r.result)
    r.onerror=()=>{opening=undefined;reject(r.error)}
  })
}
async function transaction<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>){
  const db=await open()
  return new Promise<T>((resolve,reject)=>{
    const tx=db.transaction('work',mode)
    tx.onabort=()=>reject(tx.error)
    const result=action(tx.objectStore('work'))
    tx.oncomplete=()=>resolve(result.result)
  })
}
export const save=(key:string[],value:unknown)=>transaction('readwrite',s=>s.put({key,value}))
export const load=async<T>(key:string[])=> (await transaction<Entry|undefined>('readonly',s=>s.get(key)))?.value as T|undefined
export const list=async<T>(id:string,type:string)=>(await transaction<Entry[]>('readonly',s=>s.getAll(
  IDBKeyRange.bound([id,type],[id,type,'\uffff'])))).map(r=>r.value as T)
export function settle(id:string,a:Attempt,reason?:string){
  return transaction('readwrite',store=>{
    if(reason) store.put({key:[id,'blocked',a.attemptId],value:{...a,reason}})
    else store.delete([id,'draft',a.instanceId])
    return store.delete([id,'pending',a.attemptId])
  })
}
export class ApiError extends Error {
  status:number
  delay:number
  constructor(r:Response){
    super('HTTP '+r.status)
    this.status=r.status
    this.delay=Number(r.headers.get('Retry-After'))*1000||0
  }
}
export async function api<T>(route:string,body?:object,id?:string,signal?:AbortSignal):Promise<T>{
  const r=await fetch('/api/'+route,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(id?{'X-Poi-Student':id}:{})},
    body:JSON.stringify(body),cache:'no-store',redirect:'error',
    signal:AbortSignal.any([AbortSignal.timeout(15000),...(signal?[signal]:[])])
  })
  if(r.status!==200) throw new ApiError(r)
  return r.json()
}
export type Receipt=Omit<Attempt,'answer'> & {
  acknowledged:boolean,correct:boolean,xpDelta:number,reflection?:boolean,
  reflectionCoaching?:boolean,spotOn?:boolean,spotOnTip?:string,coachFeedback?:string,
  typoWarning?:boolean,mode?:'fitb'|'mtpc',streak?:number,streakBonusPct?:number,
  softLaunchNoLoss?:boolean,
  next:{kind:string,text?:string,after?:string,item?:{hint?:string}}
}
export function matches(r:Receipt,a:Attempt){
  return r?.acknowledged===true && r.attemptId===a.attemptId && r.instanceId===a.instanceId &&
    typeof r.correct==='boolean' && Number.isInteger(r.xpDelta) && !!r.next?.kind
}
