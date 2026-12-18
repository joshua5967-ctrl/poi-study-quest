import {useState} from 'react'

export type ReadingExampleData={
  topic:string,
  step1Label:string,step1:string,
  step2Label:string,step2:string,
  step3Label:string,step3:string,
  source?:'gemini'|'guide'
}

export function splitReadingChunks(text:string):string[]{
  const clean=text.trim()
  if(!clean) return []
  const bySentence=clean.split(/(?<=[.!?。！？;；])\s+|(?:\s*[→—]\s*)/).map(s=>s.trim()).filter(Boolean)
  if(bySentence.length>=2) return bySentence.slice(0,4)
  const byHinge=clean.split(/\s+(?=(?:because|so that|therefore|which means|then|when|if|kerana|supaya|menyebabkan|sehingga|lalu)\b)/i).map(s=>s.trim()).filter(Boolean)
  if(byHinge.length>=2) return byHinge.slice(0,4)
  return [clean]
}

const STD4_STARTER_EXAMPLES:ReadingExampleData[]=[
  {
    topic:'Example 1 · Melting Ice (Easy Science)',
    step1Label:'👀 1. How to Read',
    step1:'Read 1 small bite: "When ice gets warm, it melts into liquid water."',
    step2Label:'🎨 2. How to Picture',
    step2:'Close your eyes and picture holding an ice cube in the hot sun. Watch it drip and shrink into a puddle on your hand!',
    step3Label:'🗣️ 3. How to Tell (Book Closed)',
    step3:'Tell a friend in your own simple words: "Heat turns hard ice into liquid water."'
  },
  {
    topic:'Example 2 · Comparing Big Numbers (Easy Math)',
    step1Label:'👀 1. How to Read',
    step1:'Read 1 small bite: "To compare big numbers, check the biggest place value on the left first."',
    step2Label:'🎨 2. How to Picture',
    step2:'Picture two tall towers of RM1,000 blocks. You look at the tallest stack first, not the tiny 10-sen coins!',
    step3Label:'🗣️ 3. How to Tell (Book Closed)',
    step3:'Tell a friend in your own simple words: "Always check the leftmost number first to see which is bigger."'
  }
]

const STD4_EXTRA_DEMO_EXAMPLES:ReadingExampleData[]=[
  {
    topic:'Example 3 · Green Leaves & Sunlight',
    step1Label:'👀 1. How to Read',
    step1:'Read 1 small bite: "Green leaves use sunlight and water to make food for the plant."',
    step2Label:'🎨 2. How to Picture',
    step2:'Picture a tiny kitchen inside a leaf. The sun turns on the stove so the leaf can cook plant food!',
    step3Label:'🗣️ 3. How to Tell (Book Closed)',
    step3:'Tell a friend: "Without sunlight, a plant cannot cook its own food."'
  },
  {
    topic:'Example 4 · Sharing Equally (Division)',
    step1Label:'👀 1. How to Read',
    step1:'Read 1 small bite: "Division means splitting a total into equal groups."',
    step2Label:'🎨 2. How to Picture',
    step2:'Picture 12 biscuits and 3 friends. Give 1 biscuit each in rounds until all 12 are shared fairly — 4 each!',
    step3Label:'🗣️ 3. How to Tell (Book Closed)',
    step3:'Tell a friend: "Dividing just means sharing equally so everyone gets the same."'
  },
  {
    topic:'Example 5 · Cause & Effect in a Story',
    step1Label:'👀 1. How to Read',
    step1:'Read 1 small bite: "Ali forgot his umbrella, so his school bag got wet in the rain."',
    step2Label:'🎨 2. How to Picture',
    step2:'Picture Ali running home in heavy rain holding his bag over his head — soaked!',
    step3Label:'🗣️ 3. How to Tell (Book Closed)',
    step3:'Tell a friend: "Because he left his umbrella behind, his bag got wet."'
  }
]

const FORM1_STARTER_EXAMPLES:ReadingExampleData[]=[
  {
    topic:'Example 1 · Negative Numbers (Easy Math)',
    step1Label:'❓ 1. How to Question',
    step1:'Ask first: "Why is −2 actually bigger than −5?"',
    step2Label:'🔗 2. How to Chain (Cause → Rule → Result)',
    step2:'Picture basement lift floors: B2 (−2) is higher and closer to ground floor (0) than B5 (−5) → higher floor = bigger number.',
    step3Label:'🔄 3. How to What-If & Tell (Book Closed)',
    step3:'What if it gets 3°C colder from −2°C? You drop to −5°C. So on the negative side, closer to 0 means bigger.'
  },
  {
    topic:'Example 2 · Plants & Sunlight (Easy Science)',
    step1Label:'❓ 1. How to Question',
    step1:'Ask first: "Why do plants turn yellow in a dark cupboard?"',
    step2Label:'🔗 2. How to Chain (Cause → Rule → Result)',
    step2:'No sunlight → leaves cannot make food → the plant runs out of energy and droops.',
    step3Label:'🔄 3. How to What-If & Tell (Book Closed)',
    step3:'What if we move it near a sunny window? It gets light and makes food again — sunlight powers plant food.'
  }
]

const FORM1_EXTRA_DEMO_EXAMPLES:ReadingExampleData[]=[
  {
    topic:'Example 3 · Map Scale (Geografi)',
    step1Label:'❓ 1. How to Question',
    step1:'Ask first: "How does a small paper map show a whole town accurately?"',
    step2Label:'🔗 2. How to Chain (Cause → Rule → Result)',
    step2:'Every real distance shrinks by the same ratio (e.g. 1 cm = 1 km) → all roads keep their true proportions.',
    step3Label:'🔄 3. How to What-If & Tell (Book Closed)',
    step3:'What if a road is 3 cm on a 1 cm : 1 km map? Then it is 3 km in real life. Scale shrinks distance evenly.'
  },
  {
    topic:'Example 4 · Step Order in Code (ASK / RBT)',
    step1Label:'❓ 1. How to Question',
    step1:'Ask first: "Why does the order of steps matter in a computer program?"',
    step2Label:'🔗 2. How to Chain (Cause → Rule → Result)',
    step2:'Computers follow steps strictly one by one → if step 2 runs before step 1 sets up the value → the answer breaks.',
    step3Label:'🔄 3. How to What-If & Tell (Book Closed)',
    step3:'What if you brush your teeth before putting toothpaste on? Wrong order breaks the result — algorithms need sequence.'
  },
  {
    topic:'Example 5 · Why Ports Grew Rich (Sejarah)',
    step1Label:'❓ 1. How to Question',
    step1:'Ask first: "Why did early kingdoms grow near rivers and sea ports?"',
    step2Label:'🔗 2. How to Chain (Cause → Rule → Result)',
    step2:'Rivers give water + easy boat travel → traders meet at the port → trade grows and the town gets rich.',
    step3Label:'🔄 3. How to What-If & Tell (Book Closed)',
    step3:'What if ships could no longer enter the river? Trade would move away — location drove trade and power.'
  }
]

export function SmartReadingGuide({isStd4,lessonTitle,language,text,onRequestExample,isDemo}:{
  isStd4:boolean,
  lessonTitle:string,
  language:string,
  text:string,
  onRequestExample?:(count:number)=>Promise<ReadingExampleData>,
  isDemo?:boolean
}){
  const starters=isStd4?STD4_STARTER_EXAMPLES:FORM1_STARTER_EXAMPLES
  const demoExtras=isStd4?STD4_EXTRA_DEMO_EXAMPLES:FORM1_EXTRA_DEMO_EXAMPLES
  const [open,setOpen]=useState(false)
  const [examples,setExamples]=useState<ReadingExampleData[]>(starters)
  const [busy,setBusy]=useState(false)
  const [err,setErr]=useState('')
  const [aiCount,setAiCount]=useState(0)

  async function requestMore(){
    if(busy) return
    setErr('')
    if(onRequestExample){
      setBusy(true)
      try{
        const next=await onRequestExample(aiCount)
        setExamples(prev=>[...prev,next])
        setAiCount(c=>c+1)
      }catch{
        setErr('Could not load a new example right now—try pressing again!')
      }finally{
        setBusy(false)
      }
    }else{
      const extra=demoExtras[aiCount%demoExtras.length]
      setExamples(prev=>[...prev,{...extra,topic:`Gemini Example #${aiCount+3} · ${extra.topic.replace(/^Example \d+ · /,'')}`,source:'guide'}])
      setAiCount(c=>c+1)
    }
  }

  return <div className="smart-read-box" lang="en">
    <div className="smart-read-head">
      <div className="smart-read-title">
        {isStd4?'🧠 Smart Reading Habit: Read → Picture → Tell':'🧠 Smart Reading Habit: Question → Chain → What-If'}
      </div>
      <button type="button" className="smart-ex-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
        {open?'Hide Step-by-Step Examples':'📖 Show Me How (Examples)'}
      </button>
    </div>

    {open && <div className="smart-ex-drawer">
      <p className="smart-ex-intro">
        {isStd4
          ?'New to this? See how easy the 3 steps are! Press the button below anytime for more super-simple examples from Gemini (no limit).'
          :'New to this? See how the 3 steps turn reading into clear logic! Press the button below anytime for more simple examples from Gemini (no limit).'}
      </p>
      <div className="smart-ex-list">
        {examples.map((ex,idx)=><div key={idx} className="smart-ex-card">
          <div className="smart-ex-topic">
            <strong>{ex.topic}</strong>
            {ex.source==='gemini' && <span className="tag">✨ Gemini</span>}
          </div>
          <div className="smart-ex-step"><strong>{ex.step1Label}:</strong> {ex.step1}</div>
          <div className="smart-ex-step"><strong>{ex.step2Label}:</strong> {ex.step2}</div>
          <div className="smart-ex-step"><strong>{ex.step3Label}:</strong> {ex.step3}</div>
        </div>)}
      </div>
      {err && <p className="m-0 text-xs text-[#9b1c1c]" role="alert">{err}</p>}
      <div className="smart-ex-actions">
        <button type="button" className="primary" disabled={busy} onClick={()=>void requestMore()}>
          {busy?'✨ Gemini is writing a simple example…':'✨ Ask Gemini for Another Example (No Limit)'}
        </button>
        {isDemo && <span className="text-xs text-[#4f6f62]">Demo cycles sample cards · Live student app asks Gemini live!</span>}
      </div>
    </div>}

    {!isStd4 && <p className="smart-focus-q"><strong>1. Focus Question:</strong> How or why does <em>{lessonTitle}</em> work?</p>}
    <div className="smart-chunks" lang={language}>
      {splitReadingChunks(text).map((ch,idx)=><div key={idx} className="smart-chunk">
        <span className="smart-chunk-num">{idx+1}</span>
        <span>{ch}</span>
      </div>)}
    </div>
    <p className="smart-cue">
      {isStd4
        ?'💡 Picture this in your head! Before the quiz, you’ll explain this rule in 1 simple sentence (+10 XP bonus).'
        :'💡 Trace the Cause → Rule → Result, and ask: “What if one condition changes?” You’ll explain it in 1–2 own words before the quiz (+10 XP bonus).'}
    </p>
  </div>
}
