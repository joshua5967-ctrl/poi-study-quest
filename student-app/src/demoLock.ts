// Demo Lock in-flight guard (R4 fix 3b).
// Every Lock bumps an epoch and aborts any pending content load. A content load or parent login that
// was started before the Lock is "stale": when it settles it must NOT restore demo content or unlock the view.

/** R5: persisted lock flag shared by reloads and other tabs (localStorage + 'storage' event in the browser). */
export type DemoLockStore={
  get:()=>boolean,
  set:(locked:boolean)=>void,
  subscribe:(onChange:(locked:boolean)=>void)=>()=>void
}

export type DemoLockDeps<T>={
  fetchContent:(signal:AbortSignal)=>Promise<T>,
  login:(passcode:string)=>Promise<unknown>,
  logout:()=>Promise<unknown>,
  isAuthError:(e:unknown)=>boolean,
  store?:DemoLockStore
}

export const DEMO_LOCK_KEY='poi_demo_locked'

/** Browser store: localStorage survives reloads and is shared across tabs; falls back to memory if blocked. */
export function browserLockStore(key=DEMO_LOCK_KEY):DemoLockStore{
  let memory=false
  const ls=():Storage|null=>{ try{ return typeof localStorage!=='undefined'?localStorage:null }catch{ return null } }
  return {
    get:()=>{ try{ const v=ls()?.getItem(key); return v===null||v===undefined?memory:v==='1' }catch{ return memory } },
    set:locked=>{ memory=locked; try{ if(locked) ls()?.setItem(key,'1'); else ls()?.removeItem(key) }catch{} },
    subscribe:onChange=>{
      if(typeof window==='undefined') return ()=>{}
      const h=(e:StorageEvent)=>{ if(e.key===key) onChange(e.newValue==='1') }
      window.addEventListener('storage',h)
      return ()=>window.removeEventListener('storage',h)
    }
  }
}

export type DemoLockHandlers<T>={
  onLoadStart:()=>void,
  onContent:(data:T)=>void, // the ONLY path that shows content / unlocks the view
  onNeedsAuth:()=>void,
  onLoadError:()=>void,
  onExternalLock?:()=>void // another tab locked the demo: hide content now
}

/** ok: unlocked and loading. stale: a Lock happened while logging in, view stays locked.
 *  stale-logout-failed: as stale, but the follow-up server logout also failed (show the warning + retry). */
export type UnlockResult='ok'|'stale'|'stale-logout-failed'

export function createDemoLockController<T>(deps:DemoLockDeps<T>,h:DemoLockHandlers<T>){
  let epoch=0
  let unlockSeq=0
  let pending:AbortController|null=null
  const current=(myEpoch:number,c?:AbortController)=>myEpoch===epoch && !(c?.signal.aborted)

  const memoryStore:DemoLockStore=(()=>{let v=false;return {get:()=>v,set:x=>{v=x},subscribe:()=>()=>{}}})()
  const store=deps.store??memoryStore

  function load(){
    // R5: a persisted Lock (pending/failed logout, reload, other tab) keeps the passcode gate up: load nothing.
    if(store.get()){ pending?.abort(); pending=null; h.onNeedsAuth(); return }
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
    if(current(myEpoch)){ store.set(false); load(); return 'ok' }
    // Locked while this login was in flight: the server may have re-created the parent session after
    // the Lock's logout. Clear it again, unless a newer unlock attempt has started since.
    if(mySeq!==unlockSeq) return 'stale'
    try{ await deps.logout(); return 'stale' }catch{ return 'stale-logout-failed' }
  }

  /** Call AFTER hiding content in the UI. Returns false if the server logout failed. */
  async function lock():Promise<boolean>{
    store.set(true) // persisted BEFORE the network call, so a pending/failed logout still stays locked
    epoch++
    pending?.abort()
    pending=null
    try{ await deps.logout(); return true }catch{ return false }
  }

  /** Unmount: abandon in-flight work (safe to call load() again afterwards, e.g. React StrictMode remount). */
  function dispose(){ epoch++; pending?.abort(); pending=null }

  /** Follow Lock events from other tabs. Returns an unsubscribe function. */
  function watch():()=>void{
    return store.subscribe(locked=>{
      if(!locked) return
      epoch++
      pending?.abort()
      pending=null
      ;(h.onExternalLock??h.onNeedsAuth)()
    })
  }

  return {load,unlock,lock,dispose,watch}
}
