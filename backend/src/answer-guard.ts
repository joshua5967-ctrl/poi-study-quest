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

export function containsForbiddenAnswer(text:string,forbiddenTerms:string[]):boolean{
  const lower=text.toLowerCase()
  const compact=lower.replace(/\s+/g,'')
  for(const term of forbiddenTerms){
    const o=term.trim().toLowerCase()
    if(!o) continue
    if(o.length>=5 && lower.includes(o)) return true
    if(/[\u4e00-\u9fff]/.test(o) && lower.includes(o)) return true
    if(/^-?\d+(\/\d+|\.\d+)?$/.test(o) && new RegExp(`(?<![\\d/])${escapeReg(o)}(?![\\d/])`).test(compact)) return true
    if(o.length>=2 && o.length<=4 && /^[a-z]+$/.test(o) && new RegExp(`\\b${escapeReg(o)}\\b`).test(lower)) return true
    // Short mixed tokens ("+5", "RM5", "-9 m", single letters like "C"): match as a whole token, spaces ignored.
    const oc=o.replace(/\s+/g,'')
    const tok=new RegExp(`(?<![a-z0-9])${escapeReg(oc)}(?![a-z0-9])`)
    if(oc.length<=4 && (tok.test(lower) || tok.test(compact))) return true
    // Any answer carrying a number ("+5", "RM5", "-9 m", "RM 5.00"): its number alone also counts as a leak.
    for(const n of o.match(/\d+(?:[./]\d+)?/g)??[]){
      if(new RegExp(`(?<![\\d./])${escapeReg(n)}(?![\\d/]|\\.\\d)`).test(compact)) return true
    }
  }
  // Numeric equivalence (R4 fix-up): 1/2 = 2/4 = 0.5 = 50% count as the same answer.
  const answerValues=forbiddenTerms.map(numericValue).filter((v):v is number=>v!==null)
  if(answerValues.length){
    for(const tok of compact.match(NUM_TOKEN)??[]){
      // Bare whole numbers are already matched literally above; only written fractions/decimals/percents
      // are compared by value, so "2 slices" never counts as the fraction 4/2.
      if(!/[./%]/.test(tok)) continue
      const v=numericValue(tok)
      if(v!==null && answerValues.some(a=>Math.abs(a-v)<1e-9)) return true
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

