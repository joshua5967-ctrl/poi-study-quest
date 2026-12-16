export interface Env {
  DB:D1Database
  APP_ORIGIN:string
  LOCAL_DEMO?:string
  ALLOW_DEMO_PREVIEW?:string
  ATTEMPT_SECRET:string
  SYNC_TOKEN?:string
  SYNC_SCOPE?:string
  SHEETS_ACCESS_TOKEN?:string
  GOOGLE_SERVICE_ACCOUNT_EMAIL?:string
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?:string
  PARENT_SHEET?:string
  ARCHIVE_SHEET?:string
  PARENT_PASSCODE?:string
  GEMINI_API_KEY?:string
}
export type Student={student_id:string, year_level:string, revision:number}
export type Row=Record<string,any>
export const stmt=(db:D1Database,sql:string,...args:(string|number|null)[])=>{
  const s=db.prepare(sql)
  return args.length?s.bind(...args):s
}
export const now=()=>Math.floor(Date.now()/1000)
export const day=(t:number)=>new Date((t+28800)*1000).toISOString().slice(0,10)
export function fail(status:number,code:string,headers:Record<string,string>={}):never {
  throw json({error:{code}},headers,status)
}
export function json(value:unknown,headers:Record<string,string>={},status=200){
  return Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}})
}
export function shape(body:Row,fields:string){
  const names=fields?fields.split(' '):[]
  if(Object.keys(body).length!==names.length || names.some(k=>!Object.hasOwn(body,k))) fail(400,'INVALID_REQUEST')
}
export const bytes=(s:string)=>new TextEncoder().encode(s)
export const hex=(buffer:ArrayBuffer)=>Array.from(new Uint8Array(buffer),n=>n.toString(16).padStart(2,'0')).join('')
export const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)).buffer)
export const digest=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',bytes(s)))
export async function sign(secret:string,data:string){
  if(!secret || secret.length<32) fail(503,'TEMPORARILY_UNAVAILABLE')
  const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return hex(await crypto.subtle.sign('HMAC',key,bytes(data)))
}
export async function passwordHash(password:string,salt=random()){
  const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits'])
  const hash=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:100000,hash:'SHA-256'},key,256)
  return salt+':'+hex(hash)
}
export function equal(a:string,b:string){
  let diff=a.length^b.length
  for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
