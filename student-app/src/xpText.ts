// Every line that shows XP amounts or streak steps is written here, from the rules the server says are in force.
export type XpAmounts={first:number,second:number,firstLoss:number,secondLoss:number}
export type XpRules={fitb:XpAmounts,mtpc:XpAmounts,streakFrom:number,streakTopPct:number}

export const FRESH_START_LINE='🌟 Fresh start! XP counts from 0 again from Monday, 28 December. All your lessons, answers and skills are kept.'

const loss=(n:number,unit='')=>n?`−${n}${unit}`:'0 XP loss'

export function rulesChip(a:XpAmounts){
  return `1st +${a.first} / ${loss(a.firstLoss)} · 2nd +${a.second} / ${loss(a.secondLoss)}`
}
export function modeChoiceLine(a:XpAmounts){
  return `1st try: +${a.first} XP / ${loss(a.firstLoss,' XP')} · 2nd try: +${a.second} / ${loss(a.secondLoss)}`
}
// The locked line shows the try the pupil is on: 1st, 2nd, or the last one, which has no XP to win or lose.
export function lockedLine(mode:'fitb'|'mtpc',a:XpAmounts|undefined,cycle:number,week1:boolean){
  const name='🔒 Locked Mode: '+(mode==='fitb'?'Fill-in-the-Blank':'Multiple Choice')
  if(!a) return name
  if(cycle>1) return name+' (last try · no XP to win or lose)'
  const win=cycle?a.second:a.first, lose=cycle?a.secondLoss:a.firstLoss
  return `${name} (${lose?`+${win} / −${lose} XP`:`+${win} XP · 0 XP loss${week1?' Week 1':''}`})`
}
export function streakSteps(r:XpRules){
  const top=r.streakFrom-1+r.streakTopPct/10
  return `${r.streakFrom}th in a row = +10%${top>r.streakFrom+1?' …':' ·'} ${top}th+ = +${r.streakTopPct}%`
}
