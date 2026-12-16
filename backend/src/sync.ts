import {bytes,fail,now,stmt} from './core.ts'
import type {Env,Row} from './core.ts'

const b64url=(data:Uint8Array|string)=>{
  const raw=typeof data==='string'?bytes(data):data
  let s=''
  for(const b of raw) s+=String.fromCharCode(b)
  return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function pemToDer(pem:string){
  const clean=pem.replace(/\\n/g,'\n').replace(/-----[^-]+-----/g,'').replace(/\s+/g,'')
  const bin=atob(clean)
  const out=new Uint8Array(bin.length)
  for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i)
  return out
}
let cached:{email:string,token:string,exp:number}|null=null
async function resolveToken(env:Env):Promise<{token:string|null,err:string}>{
  const {GOOGLE_SERVICE_ACCOUNT_EMAIL:email,GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY:pem,SHEETS_ACCESS_TOKEN}=env
  if(email && pem){
    const t=now()
    if(cached && cached.email===email && cached.exp>t+300) return {token:cached.token,err:''}
    try{
      const key=await crypto.subtle.importKey('pkcs8',pemToDer(pem),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])
      const header=b64url(JSON.stringify({alg:'RS256',typ:'JWT'}))
      const claim=b64url(JSON.stringify({iss:email,scope:'https://www.googleapis.com/auth/spreadsheets',aud:'https://oauth2.googleapis.com/token',iat:t,exp:t+3600}))
      const sig=new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,bytes(header+'.'+claim)))
      const assertion=header+'.'+claim+'.'+b64url(sig)
      const res=await fetch('https://oauth2.googleapis.com/token',{
        method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),
        headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion='+encodeURIComponent(assertion)
      })
      if(!res.ok) return {token:null,err:'AUTH_HTTP_'+res.status}
      const body=await res.json() as Row
      if(typeof body.access_token!=='string' || !body.access_token) return {token:null,err:'AUTH_INVALID'}
      cached={email,token:body.access_token,exp:t+(Number(body.expires_in)||3600)}
      return {token:body.access_token,err:''}
    }catch(e){
      const name=e instanceof Error?e.name:''
      return {token:null,err:name==='TimeoutError'||name==='AbortError'?'TIMEOUT':'AUTH_ERROR'}
    }
  }
  if(SHEETS_ACCESS_TOKEN) return {token:SHEETS_ACCESS_TOKEN,err:''}
  return {token:null,err:'CONFIG_MISSING'}
}
export async function sync(env:Env,limit:number){
  const {DB:db,PARENT_SHEET,ARCHIVE_SHEET}=env
  const lease=crypto.randomUUID(),t=now()
  try {
    const {results}=await stmt(db,`UPDATE sheets_sync_outbox SET lease_id=?,lease_until=? WHERE row_id IN
      (SELECT row_id FROM sheets_sync_outbox WHERE sent_at IS NULL AND available_at<=?
       AND (lease_until IS NULL OR lease_until<=?) ORDER BY row_id LIMIT ?) RETURNING *`,
      lease,t+300,t,t,limit).all<Row>()
    if(!results.length) return {claimed:0,sent:0,deferred:0}
    const groups=new Map<string,Row[]>()
    for(const row of results){
      const sheet=(row.destination==='Parent Tracker 2027'?PARENT_SHEET:ARCHIVE_SHEET)??''
      if(!groups.has(sheet)) groups.set(sheet,[])
      groups.get(sheet)!.push(row)
    }
    const {token,err:tokenErr}=await resolveToken(env)
    let sent=0
    for(const [sheet,rows] of groups){
      const data=rows.map(r=>{
        const vals=JSON.parse(r.payload_json) as unknown[]
        const n=r.row_id+1, end=String.fromCharCode(64+vals.length)
        return {range:'Data!A'+n+':'+end+n,values:[vals]}
      })
      let confirmed:Row[]=[], errCode='UNCONFIRMED'
      if(!sheet || PARENT_SHEET===ARCHIVE_SHEET){
        errCode='CONFIG_MISSING'
      } else if(!token){
        errCode=tokenErr||'CONFIG_MISSING'
      } else {
        try {
          const res=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values:batchUpdate',{
            method:'POST',redirect:'manual',signal:AbortSignal.timeout(20000),
            headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
            body:JSON.stringify({valueInputOption:'RAW',data})
          })
          if(res.ok) {
            const body=await res.json() as Row
            if(body.spreadsheetId===sheet && Array.isArray(body.responses)) confirmed=body.responses
          } else {
            if(res.status===401) cached=null
            errCode='HTTP_'+res.status
          }
        } catch(e) {
          const name=e instanceof Error?e.name:''
          errCode=name==='TimeoutError'||name==='AbortError'?'TIMEOUT':'NETWORK_ERROR'
        }
      }
      const stamp=now()
      // Keep settlement batches small for Workers with low subrequest limits.
      for(let start=0;start<rows.length;start+=25){
        const changes=await db.batch(rows.slice(start,start+25).map((row,i)=>{
          const ack=confirmed[start+i], expected=data[start+i]
          const ok=ack?.updatedRange===expected.range && ack.updatedRows===1 && ack.updatedCells===expected.values[0].length
          return ok
            ?stmt(db,'UPDATE sheets_sync_outbox SET lease_id=NULL,lease_until=NULL,sent_at=?,last_error_code=NULL WHERE row_id=? AND lease_id=? AND lease_until>? RETURNING sent_at',
              stamp,row.row_id,lease,stamp)
            :stmt(db,'UPDATE sheets_sync_outbox SET lease_id=NULL,lease_until=NULL,available_at=?,retry_count=retry_count+1,last_error_code=? WHERE row_id=? AND lease_id=? AND lease_until>? RETURNING sent_at',
              stamp+Math.min(86400,60*2**row.retry_count),errCode,row.row_id,lease,stamp)
        }))
        sent+=changes.filter(c=>(c.results[0] as Row | undefined)?.sent_at!=null).length
      }
    }
    return {claimed:results.length,sent,deferred:results.length-sent}
  } catch {fail(503,'TEMPORARILY_UNAVAILABLE')}
}
