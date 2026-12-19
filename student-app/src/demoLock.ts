// Demo Lock in-flight guard (R4 fix 3b).
// Every Lock bumps an epoch and aborts any pending content load. A content load or parent login that
// was started before the Lock is "stale": when it settles it must NOT restore demo content or unlock the view.

export type DemoLockDeps<T>={
  fetchContent:(signal:AbortSignal)=>Promise<T>,
  login:(passcode:string)=>Promise<unknown>,
  logout:()=>Promise<unknown>,
  isAuthError:(e:unknown)=>boolean
}

export type DemoLockHandlers<T>={
  onLoadStart:()=>void,
  onContent:(data:T)=>void, // the ONLY path that shows content / unlocks the view
  onNeedsAuth:()=>void,
  onLoadError:()=>void
}

/** ok: unlocked and loading. stale: a Lock happened while logging in, view stays locked.
 *  stale-logout-failed: as stale, but the follow-up server logout also failed (show the warning + retry). */
export type UnlockResult='ok'|'stale'|'stale-logout-failed'

export function createDemoLockController<T>(deps:DemoLockDeps<T>,h:DemoLockHandlers<T>){
  let epoch=0
  let unlockSeq=0
  let pending:AbortController|null=null
  const current=(myEpoch:number,c?:AbortController)=>myEpoch===epoch && !(c?.signal.aborted)

  function load(){
    pending?.abort()
    const c=new AbortController()
    pending=c
    const myEpoch=epoch
    h.onLoadStart()
    deps.fetchContent(c.signal).then(
      d=>{ if(current(myEpoch,c)) h.onContent(d) },
      e=>{
        if(!current(myEpoch,c)) return
        if(deps.isAuthError(e)) h.onNeedsAuth()
        else h.onLoadError()
      })
  }

  /** Throws whatever login throws (wrong passcode, 429…). */
  async function unlock(passcode:string):Promise<UnlockResult>{
    const myEpoch=epoch
    const mySeq=++unlockSeq
    await deps.login(passcode)
    if(current(myEpoch)){ load(); return 'ok' }
    // Locked while this login was in flight: the server may have re-created the parent session after
    // the Lock's logout. Clear it again, unless a newer unlock attempt has started since.
    if(mySeq!==unlockSeq) return 'stale'
    try{ await deps.logout(); return 'stale' }catch{ return 'stale-logout-failed' }
  }

  /** Call AFTER hiding content in the UI. Returns false if the server logout failed. */
  async function lock():Promise<boolean>{
    epoch++
    pending?.abort()
    pending=null
    try{ await deps.logout(); return true }catch{ return false }
  }

  /** Unmount: abandon in-flight work (safe to call load() again afterwards, e.g. React StrictMode remount). */
  function dispose(){ epoch++; pending?.abort(); pending=null }

  return {load,unlock,lock,dispose}
}
