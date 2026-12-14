import {fail,now,stmt} from './core.ts'
import type {Env,Row} from './core.ts'

export async function sync(env:Env,limit:number){
  const {DB:db,PARENT_SHEET,ARCHIVE_SHEET,SHEETS_ACCESS_TOKEN}=env
  const lease=crypto.randomUUID(),t=now()
  try {
    const {results}=await stmt(db,`UPDATE sheets_sync_outbox SET lease_id=?,lease_until=? WHERE row_id IN
      (SELECT row_id FROM sheets_sync_outbox WHERE sent_at IS NULL AND available_at<=?
       AND (lease_until IS NULL OR lease_until<=?) ORDER BY row_id LIMIT ?) RETURNING *`,
      lease,t+300,t,t,limit).all<Row>()
    const groups=new Map<string,Row[]>()
    for(const row of results){
      const sheet=(row.destination==='Parent Tracker 2027'?PARENT_SHEET:ARCHIVE_SHEET)??''
      if(!groups.has(sheet)) groups.set(sheet,[])
      groups.get(sheet)!.push(row)
    }
    let sent=0
    for(const [sheet,rows] of groups){
      const data=rows.map(r=>{
        const n=r.row_id+1, end=r.destination==='Parent Tracker 2027'?'F':'I'
        return {range:'Data!A'+n+':'+end+n,values:[JSON.parse(r.payload_json)]}
      })
      let confirmed:Row[]=[]
      if(sheet && SHEETS_ACCESS_TOKEN && PARENT_SHEET!==ARCHIVE_SHEET){
        try {
          const res=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values:batchUpdate',{
            method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
            headers:{Authorization:'Bearer '+SHEETS_ACCESS_TOKEN,'Content-Type':'application/json'},
            body:JSON.stringify({valueInputOption:'RAW',data})
          })
          if(res.ok) {
            const body=await res.json() as Row
            if(body.spreadsheetId===sheet && Array.isArray(body.responses)) confirmed=body.responses
          }
        } catch { /* A timeout may still have written the fixed ranges. */ }
      }
      const stamp=now()
      // Keep settlement batches small for Workers with low subrequest limits.
      for(let start=0;start<rows.length;start+=25){
        const changes=await db.batch(rows.slice(start,start+25).map((row,i)=>{
          const ack=confirmed[start+i], expected=data[start+i]
          const ok=ack?.updatedRange===expected.range && ack.updatedRows===1 && ack.updatedCells===expected.values[0].length
          const update=ok?'sent_at=?,last_error_code=NULL':"available_at=?,retry_count=retry_count+1,last_error_code='UNCONFIRMED'"
          return stmt(db,'UPDATE sheets_sync_outbox SET lease_id=NULL,lease_until=NULL,'+update+' WHERE row_id=? AND lease_id=? AND lease_until>? RETURNING sent_at',
            ok?stamp:stamp+Math.min(86400,60*2**row.retry_count),row.row_id,lease,stamp)
        }))
        sent+=changes.filter(c=>(c.results[0] as Row | undefined)?.sent_at!=null).length
      }
    }
    return {claimed:results.length,sent,deferred:results.length-sent}
  } catch {fail(503,'TEMPORARILY_UNAVAILABLE')}
}
