// Finds a library line, reading card or Quick Rule that gives a question's answer away.
// Four ways to match, all ignoring case and punctuation:
//   answer   - the line holds a whole answer that is not a word the lesson teaches (see TAUGHT)
//   numbers  - the line holds every number of the question together with its answer (1001 = 9)
//   sentence - the line holds the answer and copies the question's own example
//   reworded - the line holds nearly all the words of a long answer
import {libraryFor} from '../backend/src/library.ts'
import {LESSON_EXAMPLES} from '../backend/src/reading-examples.ts'

export const plain=s=>` ${s.normalize('NFKC').toLowerCase().replace(/[\u2018\u2019']/g,'').replace(/(\d),(?=\d{3})/g,'$1').replace(/[^\p{L}\p{M}\p{N}\/.]+|\.(?!\d)|(?<!\d)\./gu,' ').trim()} `
const bare=a=>a.replace(/^ (the|a|an) /,' ')
const strings=o=>typeof o==='string'?[o]:Object.values(o??{}).flatMap(strings)
const cjk=s=>/[\u4e00-\u9fff]/.test(s)
const holds=(line,a)=>cjk(a)?line.replace(/ /g,'').includes(a.replace(/ /g,'')):line.includes(a)
// Whole fractions stay whole (2/4 is not "2 and 4"); "2 slices out of 5" also counts as 2/5.
const nums=s=>{
  const t=plain(s.replace(/\([^()]*(example|contoh)[^()]*\)|like \d+\/\d+|base \d+|\d+[- ](bit|binary)|the \d+ binary digits|the \d digits/gi,' '))
  return new Set([...(t.match(/\d+\/\d+|\d+(\.\d+)?/g)??[]),...[...t.matchAll(/(\d+)[^\d]*? out of (\d+)/g)].map(m=>`${m[1]}/${m[2]}`)])
}
const lineNums=s=>{const n=nums(s);for(const x of [...n])x.split('/').forEach(y=>n.add(y));return n}
const SMALL=new Set('this that these those with from have what which when where does will your they their them then than type only word words correct sentence choose pick yang untuk dengan adalah ialah ayat pilih betul dalam satu taip kata sendi nama manakah apakah antara berikut lengkapkan perkataan tentang atau seperti following example best'.split(' '))
const words=s=>new Set((plain(s).match(/[\p{L}\p{M}]{4,}/gu)??[]).filter(w=>!SMALL.has(w)))
const textOf=a=>typeof a==='string'?a:a.simplified

// The library pages and reading cards of the other lessons of the same subject and year. The app shows those too.
export function otherPages(l){
  const all=libraryFor(l.yearLevel).entries, own=all.find(e=>e.lessonIds.includes(l.lessonId))
  if(!own)return []
  return all.filter(e=>e!==own&&e.subject===own.subject).flatMap(({id,lessonIds,yearLevel,textbookRef,...entry})=>strings([entry,lessonIds.map(i=>LESSON_EXAMPLES[i])]))
}
// `lines` replaces the lesson's own library page and cards, so a test can try a single line.
export function giveAways(l,p,taught=[],lines){
  const found=libraryFor(l.yearLevel).entries.find(e=>e.lessonIds.includes(l.lessonId))
  if(!found&&!lines)return []   // life lessons have no library page
  const {id,lessonIds,yearLevel,textbookRef,...entry}=found??{}
  const allowed=new Set(taught.map(t=>t.includes('#')?t:bare(plain(t)))), out=[]
  const shared=lines??strings([entry,LESSON_EXAMPLES[l.lessonId]])
  for(const q of l.questions){
    const k=p.questions.find(x=>x.questionId===q.questionId)
    ;[{prompt:q.prompt,acceptedAnswers:k.acceptedAnswers},...k.retryVariants].forEach((v,i)=>{
      if(v.prompt.kind==='reflection')return
      const answers=v.acceptedAnswers.map(textOf), all=answers.map(a=>bare(plain(a))), ask=v.prompt.text
      const [before,after='']=ask.split(/_{2,}/), next=plain(after).trim().split(' ')[0], last=ask.includes('__')?plain(before).trim().split(' ').at(-1):''
      for(const line of lines??[...shared,q.preStep]){
        const L=plain(line), LN=lineNums(line), LW=words(line)
        const hits=all.filter(a=>a.trim()&&holds(L,a)), hit=hits.find(a=>!allowed.has(a))??hits[0], number=/^[\d\s\/.]+$/.test(all[0])
        const askN=[...nums(number?ask.replace('?/',`${answers[0]}/`):ask)], copied=[...words(ask)].filter(w=>LW.has(w)&&!words(answers[0]).has(w))
        const how=number&&(askN.length||nums(answers[0]).size<2)
          ?(askN.length&&askN.every(n=>LN.has(n))&&[...nums(answers[0])].every(n=>LN.has(n))&&'numbers')
          :hit&&!allowed.has(hit)?'answer'
          :hit&&(copied.length>=(line===q.preStep?2:3)||next.length>=4&&!SMALL.has(next)&&!cjk(ask)&&L.includes(` ${next} `)||last.length>=4&&!SMALL.has(last)&&L.includes(` ${last}${hit}`))?'sentence'
          :words(answers[0]).size>=3&&!allowed.has(all[0])&&[...words(answers[0])].filter(w=>LW.has(w)).length/words(answers[0]).size>=.75&&'reworded'
        if(how&&!allowed.has(`${q.questionId}#${i}:${how}`))out.push({at:`${q.questionId}#${i}`,how,answer:answers[0],line})
      }
    })
  }
  return out
}
