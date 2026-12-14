import {randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {passwordHash,random} from '../src/core.ts'
import {pilots} from '../../validation/validate-curriculum.mjs'
const quote=x=>"'"+String(x).replaceAll("'","''")+"'"
export async function seed(passwords) {
  const sql=[readFileSync(new URL('auth.sql',import.meta.url),'utf8')]
  for(const {l,p} of pilots(true)){
    sql.push('INSERT INTO lesson_versions VALUES ('+[l.lessonId,l.version,p.skillId,JSON.stringify(l),JSON.stringify(p)].map(quote).join(',')+',unixepoch(),NULL);')
  }
  for(const [name,level] of [['john','Standard 4'],['joseph','Tingkatan 1']]){
    if(!passwords[name]) throw Error('Set both local demo passwords')
    sql.push('INSERT INTO students(student_id,login_name,password_hash,year_level) VALUES ('+
      [randomUUID(),name,await passwordHash(passwords[name]),level].map(quote).join(',')+');')
  }
  return sql.join('\n')
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const sql=await seed({john:process.env.JOHN_DEMO_PASSWORD,joseph:process.env.JOSEPH_DEMO_PASSWORD})
  mkdirSync('.wrangler',{recursive:true})
  writeFileSync('.wrangler/seed-pilot.sql',sql,{flag:'wx'})
  writeFileSync('.wrangler/demo.env','ATTEMPT_SECRET='+random()+'\n',{flag:'wx'})
}
