import {motion} from 'motion/react'
import type {QuestionVisual as QVis} from './data'

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?Math.round(v):lo))

function FractionBarMini({parts,shaded,targetParts,groupSize,reduced}:{
  parts:number,shaded:number,targetParts?:number,groupSize?:number,reduced:boolean
}){
  const p=clamp(parts,1,24), s=clamp(shaded,0,p)
  const tp=targetParts?clamp(targetParts,1,24):0
  const gs=groupSize?clamp(groupSize,2,12):0
  const x0=66, w=264, cutX=x0+(s/p)*w
  const h=tp?136:96
  return <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={`Fraction bar showing ${s} of ${p} parts shaded`}>
    <text x="14" y="48" fontSize="18" fontWeight="800" fill="#155947">{s}/{p}</text>
    {Array.from({length:p},(_,n)=><motion.rect key={'a'+n} x={x0+n*(w/p)} y={20} rx={6}
      width={Math.max(3,w/p-3)} height={40} fill={n<s?'#ed8144':'#fffdf5'} stroke="#155947" strokeWidth="2"
      initial={reduced?false:{scaleY:0.3,opacity:0}} animate={{scaleY:1,opacity:1}}
      transition={{duration:reduced?0:0.28,delay:reduced?0:n*0.06}}/>)}
    {gs>0 && p%gs===0 && Array.from({length:p/gs},(_,g)=>{
      const gx=x0+g*(w/(p/gs))+2, gw=w/(p/gs)-6
      return <motion.path key={'g'+g} d={`M${gx} 66 v8 h${gw} v-8`} fill="none" stroke="#155947" strokeWidth="2.5"
        initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{delay:reduced?0:0.35+g*0.08}}/>
    })}
    {tp>0 && <>
      <motion.line x1={cutX} y1={14} x2={cutX} y2={122} stroke="#155947" strokeWidth="2.5" strokeDasharray="6 4"
        initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{delay:reduced?0:0.35}}/>
      <text x="14" y="106" fontSize="18" fontWeight="800" fill="#c9571e">?/{tp}</text>
      {Array.from({length:tp},(_,n)=><motion.rect key={'b'+n} x={x0+n*(w/tp)} y={78} rx={4}
        width={Math.max(3,w/tp-2)} height={38} fill="#fffdf5" stroke="#155947" strokeWidth="2"
        initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}}
        transition={{delay:reduced?0:0.25+n*0.04}}/>)}
    </>}
  </svg>
}

function FractionCompareMini({aLabel,aParts,aShaded,bLabel,bParts,bShaded,reduced}:{
  aLabel:string,aParts:number,aShaded:number,bLabel:string,bParts:number,bShaded:number,reduced:boolean
}){
  const ap=clamp(aParts,1,24), as=clamp(aShaded,0,ap)
  const bp=clamp(bParts,1,24), bs=clamp(bShaded,0,bp)
  const x0=116, w=224
  return <svg viewBox="0 0 360 124" role="img" aria-label={`Comparing ${aLabel} and ${bLabel}`}>
    <text x="10" y="42" fontSize="14" fontWeight="800" fill="#155947">{aLabel}</text>
    {Array.from({length:ap},(_,n)=><motion.rect key={'a'+n} x={x0+n*(w/ap)} y={18} rx={5}
      width={Math.max(3,w/ap-3)} height={34} fill={n<as?'#ed8144':'#fffdf5'} stroke="#155947" strokeWidth="2"
      initial={reduced?false:{opacity:0,scaleX:0.4}} animate={{opacity:1,scaleX:1}}
      transition={{delay:reduced?0:n*0.08}}/>)}
    <text x="10" y="96" fontSize="14" fontWeight="800" fill="#155947">{bLabel}</text>
    {Array.from({length:bp},(_,n)=><motion.rect key={'b'+n} x={x0+n*(w/bp)} y={72} rx={5}
      width={Math.max(3,w/bp-3)} height={34} fill={n<bs?'#316fbb':'#fffdf5'} stroke="#155947" strokeWidth="2"
      initial={reduced?false:{opacity:0,scaleX:0.4}} animate={{opacity:1,scaleX:1}}
      transition={{delay:reduced?0:0.2+n*0.06}}/>)}
  </svg>
}

function NumberLineMini({start,delta,delta2,unit,mode,reduced}:{
  start:number,delta:number,delta2?:number,unit?:string,mode:'vertical'|'horizontal'|'diver',reduced:boolean
}){
  const s=clamp(start,-100,100), d=clamp(delta,-100,100)
  const d2=delta2!==undefined?clamp(delta2,-100,100):undefined
  const u=unit?' '+unit:''
  if(mode==='diver'){
    return <svg viewBox="0 0 360 132" role="img" aria-label={`Diver starting at ${s}${u}, moving ${d>=0?'+':''}${d}${u}${d2!==undefined?`, then ${d2>=0?'+':''}${d2}${u}`:''}`}>
      <rect x="14" y="26" width="332" height="94" rx="14" fill="#d9eef8" stroke="#316fbb" strokeWidth="2"/>
      <path d="M14 38 Q48 30 82 38 T150 38 T218 38 T286 38 T346 38" fill="none" stroke="#316fbb" strokeWidth="3"/>
      <text x="26" y="21" fontSize="13" fontWeight="800" fill="#155947">Sea level (0{u})</text>
      <motion.g initial={reduced?false:{y:12,opacity:0}} animate={{y:0,opacity:1}} transition={{duration:reduced?0:0.45}}>
        <circle cx="88" cy="94" r="14" fill="#ed8144" stroke="#155947" strokeWidth="2"/>
        <text x="88" y="99" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fffdf5">{s}</text>
      </motion.g>
      <motion.path d="M108 92 Q152 46 196 58" fill="none" stroke="#155947" strokeWidth="3" strokeDasharray="5 4"
        initial={reduced?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:reduced?0:0.5,delay:reduced?0:0.2}}/>
      <text x="150" y="54" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">{d>=0?`+${d}`:d}{u}</text>
      {d2!==undefined && <>
        <motion.path d="M204 60 Q242 96 276 86" fill="none" stroke="#c9571e" strokeWidth="3" strokeDasharray="5 4"
          initial={reduced?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:reduced?0:0.5,delay:reduced?0:0.55}}/>
        <text x="244" y="106" textAnchor="middle" fontSize="13" fontWeight="800" fill="#c9571e">{d2>=0?`+${d2}`:d2}{u}</text>
      </>}
      <rect x="284" y="66" width="46" height="30" rx="10" fill="#155947"/>
      <text x="307" y="86" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fffdf5">?{u}</text>
    </svg>
  }
  const end=s+d
  const lo=Math.min(s,end,0), hi=Math.max(s,end,0)
  const span=Math.max(1,hi-lo)
  if(mode==='vertical'){
    const yTop=28, yBot=132, yH=yBot-yTop
    const mapY=(v:number)=>yBot-((v-lo)/span)*yH
    const sy=mapY(s), ey=mapY(end), zy=mapY(0), midY=(sy+ey)/2
    const goingUp=d>=0
    const ctrlX=goingUp?232:128
    const labelX=goingUp?254:106
    const dirArrow=goingUp?'↑':'↓'
    return <svg viewBox="0 0 360 156" role="img" aria-label={`Vertical number line starting at ${s}${u}, moving ${goingUp?'up':'down'} ${Math.abs(d)}${u}`}>
      <line x1="180" y1="18" x2="180" y2="142" stroke="#155947" strokeWidth="4" strokeLinecap="round"/>
      <polygon points="180,10 174,22 186,22" fill="#155947"/>
      <polygon points="180,150 174,138 186,138" fill="#155947"/>
      {s!==0 && end!==0 && <>
        <line x1="168" y1={zy} x2="192" y2={zy} stroke="#5d7d70" strokeWidth="3"/>
        <text x="156" y={zy+5} textAnchor="end" fontSize="13" fontWeight="700" fill="#5d7d70">0{u}</text>
      </>}
      <circle cx="180" cy={sy} r="9" fill="#ed8144" stroke="#155947" strokeWidth="2.5"/>
      <text x={goingUp?162:198} y={sy+5} textAnchor={goingUp?'end':'start'} fontSize="14" fontWeight="800" fill="#155947">{s}{u}</text>
      <motion.path d={`M180 ${sy} Q${ctrlX} ${midY} 180 ${ey}`} fill="none" stroke={goingUp?'#288264':'#c9571e'} strokeWidth="3.5" strokeDasharray="6 4"
        initial={reduced?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:reduced?0:0.6}}/>
      <rect x={labelX-38} y={midY-13} width="76" height="26" rx="13" fill={goingUp?'#288264':'#c9571e'}/>
      <text x={labelX} y={midY+5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fffdf5">{dirArrow} {d>=0?`+${d}`:d}{u}</text>
      <circle cx="180" cy={ey} r="13" fill="#155947"/>
      <text x="180" y={ey+5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fffdf5">?</text>
    </svg>
  }
  const xMin=54, xMax=306, xW=xMax-xMin
  const mapX=(v:number)=>xMin+((v-lo)/span)*xW
  const sx=mapX(s), ex=mapX(end), zx=mapX(0), midX=(sx+ex)/2
  const goingRight=d>=0
  const arrowDir=goingRight?'→':'←'
  const color=goingRight?'#288264':'#c9571e'
  return <svg viewBox="0 0 360 124" role="img" aria-label={`Number line starting at ${s}${u}, moving ${goingRight?'right':'left'} ${Math.abs(d)}${u}`}>
    <line x1="28" y1="80" x2="332" y2="80" stroke="#155947" strokeWidth="4" strokeLinecap="round"/>
    <polygon points="20,80 32,74 32,86" fill="#155947"/>
    <polygon points="340,80 328,74 328,86" fill="#155947"/>
    {s!==0 && end!==0 && <>
      <line x1={zx} y1="70" x2={zx} y2="90" stroke="#5d7d70" strokeWidth="3"/>
      <text x={zx} y="108" textAnchor="middle" fontSize="13" fontWeight="700" fill="#5d7d70">0</text>
    </>}
    <circle cx={sx} cy="80" r="9" fill="#ed8144" stroke="#155947" strokeWidth="2.5"/>
    <text x={sx} y="108" textAnchor="middle" fontSize="14" fontWeight="800" fill="#155947">{s}{u}</text>
    <motion.path d={`M${sx} 70 Q${midX} 22 ${ex} 68`} fill="none" stroke={color} strokeWidth="3.5" strokeDasharray="6 4"
      initial={reduced?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:reduced?0:0.6}}/>
    <rect x={Math.max(44,Math.min(244,midX-40))} y="14" width="80" height="26" rx="13" fill={color}/>
    <text x={Math.max(84,Math.min(284,midX))} y="32" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fffdf5">{arrowDir} {d>=0?`+${d}`:d}{u}</text>
    <circle cx={ex} cy="80" r="14" fill="#155947"/>
    <text x={ex} y="85" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fffdf5">?</text>
  </svg>
}

function EquationBalanceMini({leftExpr,rightExpr,reduced}:{leftExpr:string,rightExpr:string,reduced:boolean}){
  return <svg viewBox="0 0 360 128" role="img" aria-label={`Balanced equation ${leftExpr} equals ${rightExpr}`}>
    <path d="M180 62 L152 118 H208Z" fill="#155947"/>
    <motion.g initial={reduced?false:{rotate:-6}} animate={{rotate:0}} style={{transformOrigin:'180px 62px'}}
      transition={{type:'spring',stiffness:180,damping:14}}>
      <path d="M68 62H292" stroke="#155947" strokeWidth="6" strokeLinecap="round"/>
      <rect x="46" y="24" width="92" height="34" rx="10" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
      <text x="92" y="47" textAnchor="middle" fontSize="16" fontWeight="800" fill="#155947">{leftExpr}</text>
      <rect x="222" y="24" width="92" height="34" rx="10" fill="#d7ece3" stroke="#155947" strokeWidth="2.5"/>
      <text x="268" y="47" textAnchor="middle" fontSize="16" fontWeight="800" fill="#155947">{rightExpr}</text>
    </motion.g>
    <circle cx="180" cy="62" r="8" fill="#efc457"/>
    <text x="180" y="108" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fffdf5">=</text>
  </svg>
}

function ScienceScene({scene,reduced}:{scene:string,reduced:boolean}){
  const pop=reduced?{}:{initial:{scale:0.88,opacity:0},animate:{scale:1,opacity:1},transition:{duration:0.35}}
  return <svg viewBox="0 0 360 128" role="img" aria-label={scene.replace('-',' ')}>
    <motion.g {...pop}>
      {scene==='droopy-plant' && <>
        <path d="M148 84 H212 L202 118 H158Z" fill="#c9571e" stroke="#155947" strokeWidth="2.5"/>
        <path d="M180 84 Q178 52 192 40" fill="none" stroke="#5d7d70" strokeWidth="5" strokeLinecap="round"/>
        <ellipse cx="158" cy="58" rx="18" ry="8" transform="rotate(28 158 58)" fill="#efc457" stroke="#155947" strokeWidth="2"/>
        <ellipse cx="206" cy="56" rx="18" ry="8" transform="rotate(-24 206 56)" fill="#efc457" stroke="#155947" strokeWidth="2"/>
        <motion.g initial={reduced?false:{x:-12}} animate={{x:0}} transition={{duration:0.5}}>
          <circle cx="242" cy="48" r="16" fill="#fffdf5" stroke="#155947" strokeWidth="3"/>
          <line x1="254" y1="60" x2="268" y2="74" stroke="#155947" strokeWidth="4" strokeLinecap="round"/>
        </motion.g>
      </>}
      {scene==='cold-glass' && <>
        <path d="M142 24 H218 L208 114 H152Z" fill="#d9eef8" stroke="#155947" strokeWidth="3"/>
        <rect x="160" y="38" width="18" height="18" rx="4" fill="#fffdf5" stroke="#316fbb" strokeWidth="2"/>
        <rect x="182" y="46" width="18" height="18" rx="4" fill="#fffdf5" stroke="#316fbb" strokeWidth="2"/>
        {[134,132,226,228].map((x,k)=><motion.circle key={k} cx={x} cy={52+k*14} r="5" fill="#316fbb"
          initial={reduced?false:{y:-8,opacity:0}} animate={{y:0,opacity:1}} transition={{delay:reduced?0:0.15*k}}/>)}
      </>}
      {scene==='growth-chart' && <>
        <line x1="68" y1="104" x2="296" y2="104" stroke="#155947" strokeWidth="3"/>
        <rect x="92" y="76" width="44" height="28" rx="6" fill="#a9ceb4" stroke="#155947" strokeWidth="2"/>
        <text x="114" y="68" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">2 cm</text>
        <text x="114" y="120" textAnchor="middle" fontSize="12" fontWeight="700" fill="#5d7d70">Wk 1</text>
        <rect x="162" y="48" width="44" height="56" rx="6" fill="#5da389" stroke="#155947" strokeWidth="2"/>
        <text x="184" y="40" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">4 cm</text>
        <text x="184" y="120" textAnchor="middle" fontSize="12" fontWeight="700" fill="#5d7d70">Wk 2</text>
        <motion.rect x="232" y="24" width="44" height="80" rx="6" fill="#fff2cc" stroke="#c9571e" strokeWidth="2.5" strokeDasharray="5 4"
          initial={reduced?false:{scaleY:0.2}} animate={{scaleY:1}} style={{transformOrigin:'254px 104px'}}/>
        <text x="254" y="68" textAnchor="middle" fontSize="20" fontWeight="800" fill="#c9571e">?</text>
        <text x="254" y="120" textAnchor="middle" fontSize="12" fontWeight="700" fill="#5d7d70">Wk 3</text>
      </>}
      {scene==='sort-baskets' && <>
        <rect x="52" y="56" width="110" height="54" rx="14" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
        <text x="107" y="88" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">Lays eggs</text>
        <rect x="198" y="56" width="110" height="54" rx="14" fill="#d7ece3" stroke="#155947" strokeWidth="2.5"/>
        <text x="253" y="88" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">Gives birth</text>
        <circle cx="107" cy="30" r="11" fill="#ed8144"/><circle cx="253" cy="30" r="11" fill="#316fbb"/>
      </>}
      {scene==='temp-beakers' && [{x:78,t:'20°C',c:'#a8d8f0'},{x:180,t:'40°C',c:'#efc457'},{x:282,t:'60°C',c:'#ed8144'}].map((b,k)=>
        <g key={k}>
          <rect x={b.x-30} y="34" width="60" height="68" rx="8" fill="#fffdf5" stroke="#155947" strokeWidth="2.5"/>
          <rect x={b.x-26} y="62" width="52" height="36" rx="5" fill={b.c}/>
          <text x={b.x} y="24" textAnchor="middle" fontSize="14" fontWeight="800" fill="#155947">{b.t}</text>
        </g>)}
      {scene==='stopwatch-beaker' && <>
        <rect x="92" y="34" width="66" height="72" rx="8" fill="#d9eef8" stroke="#155947" strokeWidth="2.5"/>
        <circle cx="125" cy="86" r="5" fill="#fffdf5"/><circle cx="136" cy="92" r="4" fill="#fffdf5"/>
        <circle cx="236" cy="68" r="34" fill="#fff2cc" stroke="#155947" strokeWidth="3"/>
        <rect x="226" y="24" width="20" height="8" rx="3" fill="#155947"/>
        <motion.line x1="236" y1="68" x2="236" y2="44" stroke="#c9571e" strokeWidth="3.5" strokeLinecap="round"
          initial={reduced?false:{rotate:0}} animate={reduced?{}:{rotate:90}} style={{transformOrigin:'236px 68px'}} transition={{duration:0.7}}/>
      </>}
      {scene==='unfair-plants' && <>
        <rect x="44" y="16" width="122" height="98" rx="14" fill="#fde9df" stroke="#c9571e" strokeWidth="2"/>
        <text x="105" y="36" textAnchor="middle" fontSize="13" fontWeight="800" fill="#c9571e">Plant A: Red + 2× water</text>
        <circle cx="88" cy="76" r="14" fill="#ed6a4a"/><circle cx="124" cy="76" r="10" fill="#316fbb"/><circle cx="142" cy="76" r="10" fill="#316fbb"/>
        <rect x="194" y="16" width="122" height="98" rx="14" fill="#e5f1fa" stroke="#316fbb" strokeWidth="2"/>
        <text x="255" y="36" textAnchor="middle" fontSize="13" fontWeight="800" fill="#316fbb">Plant B: Blue + 1× water</text>
        <circle cx="238" cy="76" r="14" fill="#316fbb"/><circle cx="278" cy="76" r="10" fill="#316fbb"/>
      </>}
      {scene==='mass-balance' && <>
        <path d="M180 54 L152 114 H208Z" fill="#155947"/>
        <path d="M90 54H270" stroke="#155947" strokeWidth="6" strokeLinecap="round"/>
        <rect x="86" y="22" width="44" height="30" rx="6" fill="#ed8144" stroke="#155947" strokeWidth="2.5"/>
        <text x="108" y="42" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fffdf5">Mass</text>
        <rect x="228" y="22" width="44" height="30" rx="6" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
        <text x="250" y="42" textAnchor="middle" fontSize="15" fontWeight="800" fill="#155947">?</text>
      </>}
    </motion.g>
  </svg>
}

function ContextScene({scene,reduced}:{scene:string,reduced:boolean}){
  const pop=reduced?{}:{initial:{scale:0.9,opacity:0},animate:{scale:1,opacity:1},transition:{duration:0.35}}
  return <svg viewBox="0 0 360 124" role="img" aria-label={scene.replace('-',' ')}>
    <motion.g {...pop}>
      {scene==='school' && <>
        <path d="M96 54 L180 18 L264 54Z" fill="#ed8144" stroke="#155947" strokeWidth="2.5"/>
        <rect x="110" y="54" width="140" height="58" rx="6" fill="#fffdf5" stroke="#155947" strokeWidth="2.5"/>
        <rect x="164" y="74" width="32" height="38" rx="4" fill="#155947"/>
        <rect x="124" y="68" width="24" height="22" rx="4" fill="#d9eef8" stroke="#155947" strokeWidth="2"/>
        <rect x="212" y="68" width="24" height="22" rx="4" fill="#d9eef8" stroke="#155947" strokeWidth="2"/>
      </>}
      {scene==='library' && <>
        <rect x="92" y="20" width="176" height="90" rx="10" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
        {[106,128,150,176,198,220,242].map((x,k)=><rect key={k} x={x} y={32+(k%2)*6} width="16" height={64-(k%2)*6} rx="3"
          fill={['#ed8144','#316fbb','#5da389','#efc457'][k%4]} stroke="#155947" strokeWidth="2"/>)}
      </>}
      {scene==='canteen' && <>
        <rect x="86" y="72" width="188" height="14" rx="6" fill="#c9571e" stroke="#155947" strokeWidth="2"/>
        <circle cx="144" cy="52" r="18" fill="#fffdf5" stroke="#155947" strokeWidth="2.5"/>
        <circle cx="144" cy="52" r="9" fill="#efc457"/>
        <rect x="196" y="34" width="26" height="34" rx="6" fill="#d9eef8" stroke="#155947" strokeWidth="2.5"/>
      </>}
      {scene==='classroom' && <>
        <rect x="86" y="20" width="188" height="76" rx="10" fill="#155947" stroke="#c9571e" strokeWidth="4"/>
        <line x1="110" y1="46" x2="210" y2="46" stroke="#fffdf5" strokeWidth="4" strokeLinecap="round"/>
        <line x1="110" y1="66" x2="180" y2="66" stroke="#efc457" strokeWidth="4" strokeLinecap="round"/>
        <circle cx="240" cy="64" r="14" fill="#ed8144"/>
      </>}
      {scene==='clock-club' && <>
        <circle cx="180" cy="62" r="42" fill="#fff2cc" stroke="#155947" strokeWidth="3.5"/>
        <line x1="180" y1="62" x2="180" y2="34" stroke="#155947" strokeWidth="4" strokeLinecap="round"/>
        <line x1="180" y1="62" x2="206" y2="62" stroke="#c9571e" strokeWidth="4" strokeLinecap="round"/>
        <circle cx="180" cy="62" r="5" fill="#155947"/>
      </>}
      {scene==='preposition-strip' && [{x:78,l:'Person'},{x:146,l:'Place'},{x:214,l:'Time'},{x:282,l:'Direction'}].map((c,k)=>
        <g key={k}><rect x={c.x-28} y="36" width="56" height="52" rx="12" fill="#fffdf5" stroke="#155947" strokeWidth="2.5"/>
          <text x={c.x} y="67" textAnchor="middle" fontSize="12" fontWeight="800" fill="#155947">{c.l}</text></g>)}
      {scene==='komsas-poem' && <>
        <rect x="104" y="18" width="152" height="88" rx="14" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
        <circle cx="180" cy="48" r="16" fill="#efc457"/>
        <path d="M124 84 Q180 62 236 84" fill="none" stroke="#155947" strokeWidth="3"/>
      </>}
      {scene==='teak-desk' && <>
        <rect x="92" y="42" width="176" height="18" rx="5" fill="#c97a3e" stroke="#155947" strokeWidth="2.5"/>
        <rect x="108" y="60" width="14" height="46" rx="3" fill="#a85f2a" stroke="#155947" strokeWidth="2"/>
        <rect x="238" y="60" width="14" height="46" rx="3" fill="#a85f2a" stroke="#155947" strokeWidth="2"/>
        <rect x="150" y="24" width="60" height="16" rx="4" fill="#d9eef8" stroke="#155947" strokeWidth="2"/>
      </>}
      {scene==='wallet-budget' && <>
        <rect x="64" y="26" width="132" height="78" rx="14" fill="#155947" stroke="#0e3c30" strokeWidth="2.5"/>
        <rect x="148" y="52" width="54" height="26" rx="8" fill="#efc457" stroke="#155947" strokeWidth="2.5"/>
        <circle cx="164" cy="65" r="5" fill="#155947"/>
        <text x="104" y="72" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fffdf5">RM</text>
        <rect x="220" y="26" width="84" height="34" rx="10" fill="#d7ece3" stroke="#155947" strokeWidth="2"/>
        <text x="262" y="48" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">Needs</text>
        <rect x="220" y="70" width="84" height="34" rx="10" fill="#fff2cc" stroke="#c9571e" strokeWidth="2"/>
        <text x="262" y="92" textAnchor="middle" fontSize="13" fontWeight="800" fill="#c9571e">Save</text>
      </>}
      {scene==='pitch-stage' && <>
        <rect x="64" y="20" width="232" height="72" rx="14" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
        <text x="114" y="62" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">1. Point</text>
        <text x="180" y="62" textAnchor="middle" fontSize="13" fontWeight="800" fill="#c9571e">2. Reason</text>
        <text x="248" y="62" textAnchor="middle" fontSize="13" fontWeight="800" fill="#316fbb">3. Example</text>
        <path d="M142 57 H148 M212 57 H218" stroke="#155947" strokeWidth="2.5" strokeLinecap="round"/>
        <rect x="120" y="96" width="120" height="14" rx="7" fill="#155947"/>
      </>}
      {scene==='habit-loop' && <>
        <rect x="44" y="40" width="82" height="44" rx="12" fill="#d9eef8" stroke="#155947" strokeWidth="2.5"/>
        <text x="85" y="67" textAnchor="middle" fontSize="14" fontWeight="800" fill="#155947">Cue</text>
        <path d="M128 62 H144" stroke="#155947" strokeWidth="3" strokeLinecap="round"/>
        <rect x="146" y="40" width="84" height="44" rx="12" fill="#fff2cc" stroke="#155947" strokeWidth="2.5"/>
        <text x="188" y="67" textAnchor="middle" fontSize="14" fontWeight="800" fill="#c9571e">Action</text>
        <path d="M232 62 H248" stroke="#155947" strokeWidth="3" strokeLinecap="round"/>
        <rect x="250" y="40" width="76" height="44" rx="12" fill="#d7ece3" stroke="#155947" strokeWidth="2.5"/>
        <text x="288" y="67" textAnchor="middle" fontSize="14" fontWeight="800" fill="#155947">Win</text>
      </>}
      {scene==='mini-builder' && <>
        <rect x="74" y="24" width="64" height="64" rx="12" fill="#ed8144" stroke="#155947" strokeWidth="2.5"/>
        <text x="106" y="61" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fffdf5">Plan</text>
        <rect x="148" y="24" width="64" height="64" rx="12" fill="#efc457" stroke="#155947" strokeWidth="2.5"/>
        <text x="180" y="61" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">Build</text>
        <rect x="222" y="24" width="64" height="64" rx="12" fill="#5da389" stroke="#155947" strokeWidth="2.5"/>
        <text x="254" y="61" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fffdf5">Test</text>
        <rect x="96" y="96" width="168" height="12" rx="6" fill="#155947"/>
      </>}
      {scene==='compass-map' && <>
        <circle cx="180" cy="62" r="44" fill="#e5f1fa" stroke="#155947" strokeWidth="3"/>
        <path d="M180 26 L188 62 L180 98 L172 62 Z" fill="#c9571e"/>
        <path d="M144 62 L180 54 L216 62 L180 70 Z" fill="#155947"/>
        <text x="180" y="16" textAnchor="middle" fontSize="12" fontWeight="800" fill="#155947">U / N</text>
        <text x="236" y="66" textAnchor="middle" fontSize="12" fontWeight="800" fill="#155947">T / E</text>
        <text x="180" y="118" textAnchor="middle" fontSize="12" fontWeight="800" fill="#155947">S</text>
        <text x="122" y="66" textAnchor="middle" fontSize="12" fontWeight="800" fill="#155947">B / W</text>
      </>}
      {scene==='timeline-scroll' && <>
        <line x1="48" y1="62" x2="312" y2="62" stroke="#155947" strokeWidth="4" strokeLinecap="round"/>
        {[{x:82,l:'Past'},{x:180,l:'Key Event'},{x:278,l:'Today'}].map((p,k)=><g key={k}>
          <circle cx={p.x} cy="62" r="12" fill={['#efc457','#ed8144','#5da389'][k]} stroke="#155947" strokeWidth="2.5"/>
          <text x={p.x} y="96" textAnchor="middle" fontSize="13" fontWeight="800" fill="#155947">{p.l}</text>
        </g>)}
      </>}
      {scene==='workshop-blueprint' && <>
        <rect x="64" y="20" width="232" height="84" rx="12" fill="#21537a" stroke="#155947" strokeWidth="2.5"/>
        <path d="M84 44 H276 M84 64 H276 M84 84 H276 M140 30 V94 M220 30 V94" stroke="#7cb6e0" strokeWidth="1" strokeDasharray="4 4"/>
        <rect x="116" y="38" width="128" height="48" rx="6" fill="none" stroke="#fffdf5" strokeWidth="2.5"/>
        <text x="180" y="67" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fffdf5">DESIGN &amp; LOGIC</text>
      </>}
    </motion.g>
  </svg>
}

export function QuestionVisual({visual,reduced}:{visual?:QVis,reduced:boolean}){
  if(!visual) return null
  return <div className="q-visual">
    {visual.kind==='fraction-bar' && <FractionBarMini {...visual.params} reduced={reduced}/>}
    {visual.kind==='fraction-compare' && <FractionCompareMini {...visual.params} reduced={reduced}/>}
    {visual.kind==='number-line' && <NumberLineMini {...visual.params} reduced={reduced}/>}
    {visual.kind==='equation-balance' && <EquationBalanceMini {...visual.params} reduced={reduced}/>}
    {visual.kind==='science-scene' && <ScienceScene scene={visual.params.scene} reduced={reduced}/>}
    {visual.kind==='context-scene' && <ContextScene scene={visual.params.scene} reduced={reduced}/>}
    {visual.caption && <p className="q-visual-cap" lang="en">{visual.caption}</p>}
  </div>
}
