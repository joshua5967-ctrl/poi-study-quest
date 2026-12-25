import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseUnique,norm} from '../backend/src/json.ts'
import {compile} from './schema.mjs'

const base = new URL('../curriculum/', import.meta.url)
const read = path=>parseUnique(readFileSync(new URL(path,base),'utf8'))
const publicValid = compile(read('schemas/public-lesson.schema.json'))
const privateValid = compile(read('schemas/private-assessment.schema.json'))
const check = (ok,msg)=>{if(!ok) throw Error(msg)}
function unique(values,label) {
  check(values.every(Boolean) && new Set(values).size===values.length,label)
}
export function validatePair(l,p) {
  check(publicValid(l),'Public schema or unexpected field')
  check(privateValid(p),'Private schema or unreviewed key')
  for(const k of ['lessonId','version','language']) check(l[k]===p[k],k)
  for(const {params:w} of l.widgets) {
    check(!(w.shaded>w.parts),'Shading')
    if(w.language) check(w.language===l.language,'Widget language')
  }
  unique(l.questions.map(q=>q.questionId),'Duplicate public ID')
  unique(p.questions.map(q=>q.questionId),'Duplicate private ID')
  check(l.questions.length===p.questions.length,'Question count')
  for(const q of p.questions) {
    const b=l.questions.find(x=>x.questionId===q.questionId)
    check(b?.role===q.tag,'Question or role mismatch')
    const ids=q.rescueCards.map(c=>c.misconceptionId)
    unique(ids,'Duplicate card')
    check(ids.includes('default'),q.questionId+' missing default')
    unique(q.retryVariants.map(v=>v.variantId),'Retry ID')
    unique([b.prompt,...q.retryVariants.map(v=>v.prompt)].map(x=>norm(x.text)),'Repeated prompt')
    for(const v of [{prompt:b.prompt,acceptedAnswers:q.acceptedAnswers,misconceptions:q.rescueCards},...q.retryVariants]) {
      const keys=v.acceptedAnswers.flatMap(a=>typeof a==='string'?[norm(a)]:[...new Set([norm(a.simplified),norm(a.traditional)])])
      const mapped=v.misconceptions.map(c=>c.misconceptionId)
      check(ids.length===mapped.length && ids.every(id=>mapped.includes(id)),'Retry mapping')
      check(v.misconceptions.find(c=>c.misconceptionId==='default').match.length===0,'Default matches')
      unique([...keys,...v.misconceptions.flatMap(c=>c.match.map(norm))],'Overlapping answers')
      if(v.prompt.options) {
        const opts=v.prompt.options.map(norm)
        unique(opts,'Ambiguous choice')
        check(opts.filter(x=>keys.includes(x)).length===1,'Choice key')
      }
    }
  }
}
export function pilots() {
  const names=[
    'j_math_01','j_math_02','j_zh_01','j_zh_02','j_sci_01','j_sci_02','j_eng_01','j_eng_02','j_sej_01','j_bm_01','j_bm_02','j_rbt_01','j_rbt_02','j_moral_01','j_pjpk_01','j_math_03','j_sci_03','j_eng_03','j_sej_02','j_life_sat_01','j_life_sun_01',
    's_math_01','s_math_02','s_bm_01','s_bm_02','s_zh_01','s_zh_02','s_sci_01','s_sci_02','s_geo_01','s_geo_02','s_sej_01','s_sej_02','s_rbt_01','s_ask_01','s_eng_01','s_eng_02','s_life_sat_01','s_life_sun_01'
  ]
  for(const dir of ['public-lessons','private-assessments']){
    const files=readdirSync(new URL(dir+'/',base))
    check(files.length===names.length && names.every(n=>files.includes(n+'.json')),dir+' inventory')
  }
  const errors=[]
  const pairs=names.map(n=>{
    try {
      const l=read('public-lessons/'+n+'.json'), p=read('private-assessments/'+n+'.json')
      check(l.lessonId===n,'File ID')
      validatePair(l,p)
      return {l,p}
    } catch(e){errors.push(n+' '+e.message)}
  })
  if(errors.length) throw Error(errors.join('\n'))
  unique(pairs.map(x=>x.p.skillId),'Duplicate skill')
  for(const {l,p} of pairs) {
    const seen=new Set([l.lessonId])
    let ref=p.prerequisite
    while(ref.lessonId) {
      const target=pairs.find(x=>x.l.lessonId===ref.lessonId && x.l.version===ref.version && x.l.yearLevel===l.yearLevel)
      check(target && !seen.has(ref.lessonId),'Invalid prerequisite')
      seen.add(ref.lessonId)
      ref=target.p.prerequisite
    }
  }
  return pairs
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    for(const {l} of pilots()) console.log('PASS',l.lessonId,l.version,l.questions.length,'questions')
  } catch(e){ console.error(e.message);process.exitCode=1 }
}
