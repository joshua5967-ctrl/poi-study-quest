import {useEffect,useRef,useState} from 'react'
import Chart from 'chart.js/auto'
import type {Summary} from './data'

const ranks:Record<string,number>={new:0,learning:20,guided:30,needs_review:15,provisional:55,retained:80,mastered:100}
export function Progress({summary:s,history}:{summary:Summary,history:Summary[]}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    if(!canvas.current) return
    const chart=new Chart(canvas.current,{type:'line',data:{
      labels:history.map(x=>x.day.slice(5)),
      datasets:[
        {label:'Total XP',data:history.map(x=>x.xpTotal),borderColor:'#166450',backgroundColor:'#166450',yAxisID:'xp'},
        {label:'Accuracy %',data:history.map(x=>x.attemptsToday?Math.round(100*x.correctToday/x.attemptsToday):null),borderColor:'#c85530',backgroundColor:'#c85530',yAxisID:'accuracy'}
      ]},options:{animation:false,maintainAspectRatio:false,scales:{xp:{beginAtZero:true},accuracy:{position:'right',min:0,max:100,grid:{display:false}}}}})
    return ()=>chart.destroy()
  },[history])
  return <section className="paper">
    <div className="flex justify-between items-center"><h2>Level {1+Math.floor(s.xpTotal/100)}</h2><strong>{s.xpTotal} XP</strong></div>
    <progress value={s.xpTotal%100} max="100" aria-label="Progress to next level"/>
    <p className="my-4">{s.correctToday} of {s.attemptsToday} correct today · {s.reviewsDue} reviews due</p>
    <div className="h-48"><canvas ref={canvas} aria-label="XP and daily accuracy on this device"/></div>
    <h3 className="mt-6">My skills</h3>
    {s.skills.map(x=><div key={x.skillId} className="mt-4 text-sm">
      <div className="flex flex-wrap justify-between gap-1"><b>{x.skillId.replaceAll('_',' ')}</b><span>{x.mastery.replace('_',' ')}</span></div>
      <progress value={ranks[x.mastery]} max={100} aria-label={x.skillId}/>
      {x.nextDueAt && <small>Next review {new Date(x.nextDueAt*1000).toLocaleDateString('en-MY',{timeZone:'Asia/Kuala_Lumpur'})}</small>}
    </div>)}
  </section>
}

export function Clock({minutes}:{minutes:number}){
  const [end,setEnd]=useState(()=>Date.now()+minutes*60000)
  const [rest,setRest]=useState(false)
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(timer)},[])
  const sec=Math.max(0,Math.ceil((end-now)/1000))
  return <div className="timer">{rest?'Break':'Session'} · {Math.floor(sec/60)}:{String(sec%60).padStart(2,'0')}
    {sec===0 && <div role="dialog" aria-label="Session timer" className="overlay"><section className="paper">
      <h2>{rest?'Ready to continue?':'Time to stretch'}</h2>
      <p className="my-5">{rest?'Your five minutes are up.':'Look away from the screen and get some water.'}</p>
      <button className="primary" onClick={()=>{setEnd(Date.now()+(rest?minutes:5)*60000);setRest(!rest)}}>{rest?'Start another session':'Take a 5-minute break'}</button>
    </section></div>}
  </div>
}
