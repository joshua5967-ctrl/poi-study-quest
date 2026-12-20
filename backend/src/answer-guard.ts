// Answer guard (P0-B): the single place that decides whether text shown to a student reveals an accepted answer.
import type {Row} from './core.ts'

function escapeReg(s:string):string{
  return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
}

const NUM_TOKEN=/[+-]?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?%?/g
/** Numeric value of "1/2", "0.5", "50%", "+5", "-9"; null when not a plain number. */
function numericValue(tok:string):number|null{
  const t=tok.replace(/\s+/g,'')
  if(!/^[+-]?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?%?$/.test(t)) return null
  const pct=t.endsWith('%')
  const body=pct?t.slice(0,-1):t
  let v:number
  if(body.includes('/')){
    const [a,b]=body.split('/').map(Number)
    if(!b) return null
    v=a/b
  }else v=Number(body)
  if(!Number.isFinite(v)) return null
  return pct?v/100:v
}

// R7: only a REAL thousands number ("1,000", "12,345": groups of exactly 3 digits) loses its commas, so "1" is not
// read inside "1,000". Lists such as "2,3,4" or "1,3" keep their commas and every number in them is still checked.
const dethousand=(s:string)=>s.replace(/(?<![\d,./])(\d{1,3})((?:,\d{3})+)(?!\d|,\d)/g,(_m,a:string,g:string)=>a+g.replace(/,/g,''))

function coreContains(text:string,forbiddenTerms:string[],wholeValue:boolean):boolean{
  const lower=dethousand(text.toLowerCase())
  const compact=lower.replace(/\s+/g,'')
  for(const term of forbiddenTerms){
    const raw=term.trim().toLowerCase()
    const o=dethousand(raw)
    if(!o) continue
    // R8: an answer written with a thousands comma ("1,000") is also checked exactly as written, so it is still
    // caught where the text keeps its commas ("1,000,45" is a list, not a thousands number).
    // R9: not when the next group makes it a bigger thousands number ("1,000,000").
    if(raw!==o && new RegExp(`(?<![\\d,.])${escapeReg(raw)}(?!\\d|,\\d{3}(?!\\d))`).test(text.toLowerCase())) return true
    const isNumber=/^-?\d+(\/\d+|\.\d+)?$/.test(o)
    // R8: a plain number is matched only with digit boundaries (next rule), never inside a longer number.
    if(o.length>=5 && !isNumber && lower.includes(o)) return true
    if(/[\u4e00-\u9fff]/.test(o) && lower.includes(o)) return true
    // R9: checked with spaces kept too, so "23456 45" (two numbers) still shows 23456.
    const numRe=new RegExp(`(?<![\\d/])${escapeReg(o)}(?![\\d/])`)
    if(isNumber && (numRe.test(lower) || numRe.test(compact))) return true
    if(o.length>=2 && o.length<=4 && /^[a-z]+$/.test(o) && new RegExp(`\\b${escapeReg(o)}\\b`).test(lower)) return true
    // Short mixed tokens ("+5", "RM5", "-9 m", single letters like "C"): match as a whole token, spaces ignored.
    const oc=o.replace(/\s+/g,'')
    const tok=new RegExp(`(?<![a-z0-9])${escapeReg(oc)}(?![a-z0-9])`)
    if(oc.length<=4 && (tok.test(lower) || tok.test(compact))) return true
    // Any answer carrying a number ("+5", "RM5", "-9 m", "RM 5.00"): its number alone also counts as a leak.
    for(const n of o.match(/\d+(?:[./]\d+)?/g)??[]){
      const coreRe=new RegExp(`(?<![\\d./])${escapeReg(n)}(?![\\d/]|\\.\\d)`)
      if(coreRe.test(lower) || coreRe.test(compact)) return true
    }
  }
  // Numeric equivalence (R4 fix-up): 1/2 = 2/4 = 0.5 = 50% count as the same answer.
  // R9: answers lose real thousands commas first ("1,000.5" -> 1000.5), like the text does.
  const plainTerms=forbiddenTerms.map(t=>dethousand(t.trim().toLowerCase()))
  const answerValues=plainTerms.map(numericValue).filter((v):v is number=>v!==null)
  // Whole-number value of an answer written as a fraction/decimal/percent ("4/2" -> 2): a bare "2" reveals it.
  const wholeAnswerValues=plainTerms.filter(t=>/[./%]/.test(t)).map(numericValue).filter((v):v is number=>v!==null && Number.isInteger(v))
  if(answerValues.length){
    for(const tok of [...(lower.match(NUM_TOKEN)??[]),...(compact.match(NUM_TOKEN)??[])]){
      const v=numericValue(tok)
      if(v===null) continue
      if(/[./%]/.test(tok)){
        if(answerValues.some(a=>Math.abs(a-v)<1e-9)) return true
      }else if(wholeValue && wholeAnswerValues.some(a=>Math.abs(a-v)<1e-9)) return true
    }
  }
  return false
}

// R5: undo common rewrites so the same answer written differently is still caught.
const NUMBER_WORDS:Record<string,string>={zero:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',
  eleven:'11',twelve:'12',thirteen:'13',fourteen:'14',fifteen:'15',sixteen:'16',seventeen:'17',eighteen:'18',nineteen:'19',twenty:'20',
  thirty:'30',forty:'40',fifty:'50',sixty:'60',seventy:'70',eighty:'80',ninety:'90',hundred:'100',
  kosong:'0',satu:'1',sebelas:'11',dua:'2',tiga:'3',empat:'4',lima:'5',enam:'6',tujuh:'7',lapan:'8',sembilan:'9',sepuluh:'10',seratus:'100',seribu:'1000',thousand:'1000'}
const FRACTION_WORDS:Array<[RegExp,string]>=[
  [/\b(?:one|a)[\s-]+half\b/g,'1/2'],[/\bhalf\b/g,'1/2'],[/\b(?:setengah|separuh|satu\s+perdua)\b/g,'1/2'],[/一半|二分之一/g,'1/2'],
  [/\b(?:one|a)[\s-]+quarter\b/g,'1/4'],[/\bthree[\s-]+quarters\b/g,'3/4'],[/\b(?:one|a)[\s-]+third\b/g,'1/3'],[/\btwo[\s-]+thirds\b/g,'2/3'],
  [/([一二三四五六七八九十])分之([一二三四五六七八九十])/g,'$2/$1']]
// R11: compound number words (English and BM) -> one number: "two thousand five hundred" / "dua ribu lima ratus" -> 2500.
const UNIT_WORDS:Record<string,number>={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,
  thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,
  seventy:70,eighty:80,ninety:90,kosong:0,satu:1,dua:2,tiga:3,empat:4,lima:5,enam:6,tujuh:7,lapan:8,sembilan:9,sepuluh:10,sebelas:11}
const SCALE_WORDS=new Set(['hundred','thousand','ratus','ribu','belas','puluh','seratus','seribu'])
function compoundNumbers(t:string):string{
  const isNum=(w:string)=>w in UNIT_WORDS || SCALE_WORDS.has(w)
  return t.replace(/\b[a-z]+(?:(?:[\s-]+(?:and|dan))?[\s-]+[a-z]+)+\b/g,run=>{
    const words=run.split(/[\s-]+/)
    let out:string[]=[],i=0
    while(i<words.length){
      if(!isNum(words[i])){ out.push(words[i]); i++; continue }
      let total=0,current=0,last=0,n=0,j=i,prev=''
      for(;j<words.length;j++){
        const w=words[j]
        // "and"/"dan" only joins after hundred/thousand ("three hundred and five"), never two separate numbers
        if((w==='and'||w==='dan') && ['hundred','thousand','ratus','ribu','seratus','seribu'].includes(prev) && j+1<words.length && words[j+1] in UNIT_WORDS) continue
        if(!isNum(w)) break
        if(w in UNIT_WORDS && prev){
          // a number word after another: only "twenty six" (tens then 1-9) or after a scale word; else a new number
          const p=prev in UNIT_WORDS?UNIT_WORDS[prev]:-1
          const okAfterTens=p>=20 && p%10===0 && p<100 && UNIT_WORDS[w]<10
          const okAfterScale=SCALE_WORDS.has(prev) && prev!=='belas'
          if(!(okAfterTens||okAfterScale)) break
        }
        if((w==='belas'||w==='puluh') && !(prev in UNIT_WORDS && UNIT_WORDS[prev]<10)) break
        if((w==='hundred'||w==='ratus'||w==='thousand'||w==='ribu') && prev && !(prev in UNIT_WORDS) && prev!=='belas' && prev!=='puluh' && !(w==='thousand'||w==='ribu')) break
        n++; prev=w
        if(w in UNIT_WORDS){ last=UNIT_WORDS[w]; current+=last }
        else if(w==='belas'){ current+=10; last+=10 }
        else if(w==='puluh'){ current+=last*9; last*=10 }
        else if(w==='hundred'||w==='ratus'){ current=(current||1)*100; last=0 }
        else if(w==='seratus'){ current+=100; last=0 }
        else if(w==='thousand'||w==='ribu'){ total+=(current||1)*1000; current=0; last=0 }
        else if(w==='seribu'){ total+=1000; current=0; last=0 }
      }
      while(j>i && (words[j-1]==='and'||words[j-1]==='dan')) j--
      // R13: a bare multiplier ("rasa belas kasihan", "beberapa puluh") consumes nothing: keep the word and move on.
      // The loop must ALWAYS advance, or the answer check never finishes and the submit fails.
      if(j<=i){ out.push(words[i]); i++; continue }
      if(n>=2) out.push(String(total+current)); else out.push(...words.slice(i,j))
      i=j
    }
    return out.join(' ')
  })
}
// R11: fraction words for denominators 2-12 (after number words became digits): "3 fifths", "3 perlima", "3 out of 5".
const DENOM:Record<string,number>={half:2,halves:2,third:3,thirds:3,quarter:4,quarters:4,fourth:4,fourths:4,fifth:5,fifths:5,sixth:6,sixths:6,
  seventh:7,sevenths:7,eighth:8,eighths:8,ninth:9,ninths:9,tenth:10,tenths:10,eleventh:11,elevenths:11,twelfth:12,twelfths:12}
const BM_DENOM:Record<string,number>={dua:2,tiga:3,empat:4,lima:5,enam:6,tujuh:7,lapan:8,sembilan:9,sepuluh:10,sebelas:11}
function fractionForms(t:string):string{
  t=t.replace(/\b(\d+)[\s-]+([a-z]+)\b/g,(m,n,w)=>w in DENOM?`${n}/${DENOM[w]}`:m)
  t=t.replace(/\b(\d+)\s+per\s*(dua\s+belas|[a-z]+|\d+)\b/g,(m,n,w)=>{
    const d=/^\d+$/.test(w)?Number(w):w.replace(/\s+/g,' ')==='dua belas'?12:BM_DENOM[w]
    return d?`${n}/${d}`:m
  })
  t=t.replace(/\b(\d+)\s+(?:out\s+of|over|daripada)\s+(\d+)\b/g,'$1/$2')
  // ratio "3 : 5" / "3:5" (one-digit right side or spaced colon only, so clock times like 10:30 stay as they are)
  t=t.replace(/(?<![\d:])(\d{1,2})(?:\s+:\s*|\s*:\s+|:)(\d{1,2})(?![\d:])/g,(m,a,b)=>/\s/.test(m)||b.length===1?`${a}/${b}`:m)
  return t
}
const ZH_DIGIT:Record<string,string>={一:'1',二:'2',三:'3',四:'4',五:'5',六:'6',七:'7',八:'8',九:'9',十:'10'}
function undoRewrites(text:string,joinCommaNumbers=true):string{
  let t=text.normalize('NFKC').toLowerCase().replace(/\u2044/g,'/')   // ½ -> 1⁄2 -> 1/2
  for(const [re,v] of FRACTION_WORDS) t=t.replace(re,(m,a,b)=>re.source.includes('分之')?`${ZH_DIGIT[b]??b}/${ZH_DIGIT[a]??a}`:v)
  // R12: BM one-word unit fractions ("seperdua" -> 1/2) and "two thousand, five hundred" (comma after thousand/ribu)
  t=t.replace(/\bseper(dua|tiga|empat|lima|enam|tujuh|lapan|sembilan|sepuluh)\b/g,(_m,w)=>`1/${BM_DENOM[w]}`)
  // R13: only in the joined view; the caller also checks the unjoined view, so "one thousand, two thousand" still shows 1000
  if(joinCommaNumbers) t=t.replace(/\b(thousand|ribu|seribu),\s+(?=[a-z])/g,'$1 ')
  t=compoundNumbers(t)
  t=t.replace(/\b[a-z]+\b/g,w=>NUMBER_WORDS[w]??w)
  // R12: percent written as a word ("50 percent", "60 per cent", "40 peratus", "50 pct") -> "50%"
  t=t.replace(/\b(\d+(?:\.\d+)?)\s*(?:percent|per\s+cent|peratus|pct)\b/g,'$1%')
  t=fractionForms(t)
  t=t.replace(/\b([2-9]0)[\s-]+([1-9])\b/g,(_m,a,b)=>String(Number(a)+Number(b)))  // twenty six -> 26, not "20 6"
  t=t.replace(/\b(\d+)\s+(?:point|perpuluhan)\s+(\d+)\b/g,'$1.$2')             // zero point five -> 0.5
  t=t.replace(/(?<![\d.]\s*)\b(?:point|perpuluhan)\s+(\d+)\b/g,'0.$1')             // R12: point 6 -> 0.6
  t=t.replace(/\b0,(\d+)\b/g,'0.$1')                                              // 0,5 -> 0.5 (leading-zero comma decimals only)
  t=t.replace(/(^|[^\d])\.(\d)/g,'$10.$2')                                    // .5 -> 0.5
  t=t.replace(/(?<=\p{L})[-_.·•'’\u00ad\u200b\u200c\u200d*]+(?=\p{L})/gu,'')   // al-ways, al.ways -> always
  t=t.replace(/(?:(?<![\p{L}\p{N}])\p{L}[\s,]+){2,}\p{L}(?![\p{L}\p{N}])/gu,m=>m.replace(/[\s,]+/g,'')) // a l w a y s -> always
  return t
}

/** True when text reveals any forbidden term, as written or rewritten (full-width, spaced, hyphenated,
 *  leading-dot decimals, number words, equivalent fractions/decimals/percents).
 *  wholeValue:false for wrong quiz options, so a plain "2" never counts as the option 4/2. */
// R10: a comma-joined digit run that is NOT one valid thousands number ("1,000,45", "45,2,500", "2,3,4") is a list.
// It is written out as every number it could contain (each group, and each valid thousands run inside it), so the
// answer is found whatever way its key is stored ("1000", "1,000", "2500", "1000 tahun").
function expandCommaLists(text:string):string{
  return text.replace(/(?<![\d,./])\d+(?:,\d+)+(?!\d|,\d)/g,tok=>{
    if(/^\d{1,3}(?:,\d{3})+$/.test(tok)) return tok // a real thousands number: left as it is
    const g=tok.split(',')
    const out=new Set<string>(g)
    for(let i=0;i<g.length;i++){
      if(g[i].length>3) continue
      let run=g[i]
      for(let j=i+1;j<g.length && g[j].length===3;j++){ run+=g[j]; out.add(run) }
    }
    return ' '+[...out].join(' ')+' '
  })
}

export const MAX_GUARD_TEXT=2000
// R15: a short label answer written "Word (word)" ("Balance (symmetrical)", "Jangka sudut (protraktor)") is also revealed
// by either part on its own. Only labels (outer part up to 4 words, ending with the bracket) are split, never sentences;
// parts holding "/" ("U/S"), shorter than 3 characters or plain common words are skipped. Parts match as whole words.
const PART_STOP=new Set(['the','and','for','with','dan','yang','atau','not','tidak','one','two','satu','dua'])
function bracketParts(terms:string[]):RegExp[]{
  const out:RegExp[]=[]
  for(const t of terms){
    const m=t.trim().match(/^([^()]{1,60}?)\s*\(([^()]{1,60})\)$/)
    if(!m || m[1].trim().split(/\s+/).length>4) continue
    for(const part of [m[1],m[2]].map(x=>x.trim())){
      if(part.length<3 || part.includes('/') || PART_STOP.has(part.toLowerCase())) continue
      const body=part.split(/\s+/).map(escapeReg).join('[\\s\\-]+')
      out.push(new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`,'iu'))
    }
  }
  return out
}
export function containsForbiddenAnswer(text:string,forbiddenTerms:string[],opts:{wholeValue?:boolean}={}):boolean{
  const terms=forbiddenTerms.map(t=>t.normalize('NFKC'))
  // R14: very long text is never checked word by word (keeps every check fast); it is treated as revealing (fail closed).
  // Real curriculum text is at most ~550 characters and AI replies are cut to 500 before this check.
  if(text.length>MAX_GUARD_TEXT && terms.some(t=>t.trim().length>0)) return true
  const wholeValue=opts.wholeValue!==false
  const undone=undoRewrites(text)
  const undoneUnjoined=undoRewrites(text,false)
  // R11: dot thousands ("1.000 tahun", "2.500") read as one number in an extra view; the decimal reading stays too.
  const dotThousands=(v:string)=>v.replace(/(?<![\d.,/])(\d{1,3})((?:\.\d{3})+)(?![\d]|\.\d)/g,(_m,a:string,g:string)=>a+g.replace(/\./g,''))
  const base=[text,text.normalize('NFKC'),undone,undoneUnjoined,dotThousands(text),dotThousands(undone)]
  const parts=bracketParts(terms)
  for(const view of new Set([...base,...base.map(expandCommaLists)])){
    if(coreContains(view,terms,wholeValue)) return true
    if(parts.some(r=>r.test(view))) return true
  }
  // R6: a word answer split by spaces ("al ways"): 2-4 neighbouring words that join to EXACTLY the answer.
  const words=undone.split(/[^\p{L}]+/u).filter(Boolean)
  for(const term of terms){
    const o=term.toLowerCase().replace(/\s+/g,'')
    if(o.length<3 || !/^\p{L}+$/u.test(o)) continue
    for(let i=0;i<words.length;i++){
      let joined=words[i]
      for(let k=1;k<4 && i+k<words.length && joined.length<o.length;k++){
        joined+=words[i+k]
        if(joined===o) return true
      }
    }
  }
  return false
}

// Last-resort retry coaching lines: no digits, no single letters, so they cannot echo a numeric or one-letter answer.
const SAFE_RETRY_HINTS=[
  'Pause and re-read the key clue in the question carefully, then apply the rule step by step.',
  'Look again at what the question asks, and check each choice against that clue.',
  'Slow down, re-read every word of the question, and test your idea before you answer.'
]

/** P0-B: the ONLY gate for retry coaching text shown to a student. Never returns text containing a forbidden answer. */
export function safeRetryHint(hint:unknown,forbiddenTerms:string[]):string{
  const h=typeof hint==='string'?hint.trim():''
  if(h && !containsForbiddenAnswer(h,forbiddenTerms)) return h
  return SAFE_RETRY_HINTS.find(x=>!containsForbiddenAnswer(x,forbiddenTerms)) ?? '🔁 💡'
}

/** Every accepted answer for a question (base + all retry variants, incl. zh simplified/traditional/pinyin). */
export function allAcceptedTerms(keyQ:Row|undefined|null):string[]{
  if(!keyQ) return []
  const flat=(a:unknown):string[]=>Array.isArray(a)?a.flatMap((x:string|Row)=>typeof x==='string'?[x]
    :[x?.simplified,x?.traditional,x?.pinyin].filter((y):y is string=>typeof y==='string')):[]
  const out=[...flat(keyQ.acceptedAnswers),...(Array.isArray(keyQ.retryVariants)?keyQ.retryVariants:[]).flatMap((v:Row)=>flat(v?.acceptedAnswers))]
  return [...new Set(out.map(x=>x.trim()).filter(Boolean))]
}


/** Every accepted answer of every question in a lesson's private rules. */
export function lessonAcceptedTerms(rules:Row|undefined|null):string[]{
  const qs=Array.isArray(rules?.questions)?rules!.questions as Row[]:[]
  return [...new Set(qs.flatMap(q=>allAcceptedTerms(q)))]
}

const SAFE_FOUNDATION='Let’s go back over the key ideas of this lesson together. Re-read the lesson notes with Mum or Dad, then try a fresh question.'
/** R5: the lesson-wide foundation card shown after the last failed retry must not reveal any answer in the lesson. */
export function safeFoundationText(card:unknown,lessonTerms:string[]):string{
  const c=typeof card==='string'?card.trim():''
  if(c && !containsForbiddenAnswer(c,lessonTerms)) return c
  return containsForbiddenAnswer(SAFE_FOUNDATION,lessonTerms)?'📘 🔁':SAFE_FOUNDATION
}
