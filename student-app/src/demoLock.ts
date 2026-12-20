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

/** Browser store: localStorage survives reloads and is shared across tabs.
 *  R6 P2-2 fail closed: only an explicit "unlocked" mark ('0', written after a successful passcode unlock)
 *  counts as unlocked. A missing/cleared key, any other value, or blocked storage reads as LOCKED. */
export function browserLockStore(key=DEMO_LOCK_KEY):DemoLockStore{
  let memory=true // used only while storage is unavailable; starts locked
  const ls=():Storage|null=>{ try{ return typeof localStorage!=='undefined'?localStorage:null }catch{ return null } }
  return {
    get:()=>{
      try{
        const store=ls()
        if(!store) return memory
        return store.getItem(key)!=='0'
      }catch{ return memory }
    },
    set:locked=>{ memory=locked; try{ ls()?.setItem(key,locked?'1':'0') }catch{} },
    subscribe:onChange=>{
      if(typeof window==='undefined') return ()=>{}
      // key===null: another tab cleared all storage. Treat that as a Lock too.
      const h=(e:StorageEvent)=>{ if(e.key===key || e.key===null) onChange(e.key===null || e.newValue!=='0') }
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
  let logoutInFlight:Promise<boolean>|null=null // R6 P2-4: one server logout at a time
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
    // R6 P2-4: never send a login while a Lock's logout is still on its way, so a late logout
    // cannot reach the server after (and clear) this newer login.
    if(logoutInFlight) await logoutInFlight
    if(!current(myEpoch)) return 'stale'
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
    // R6 P2-4: a second Lock click while the logout is pending shares that request instead of sending another.
    if(!logoutInFlight){
      const p=deps.logout().then(()=>true,()=>false)
      logoutInFlight=p
      p.finally(()=>{ if(logoutInFlight===p) logoutInFlight=null })
    }
    const ok=await logoutInFlight
    // A newer successful unlock since this Lock means its result no longer matters: no stale warning.
    return ok || !store.get()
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
