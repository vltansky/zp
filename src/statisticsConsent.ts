const statisticsKey='zp-statistics-v1'
let withdrawn=false

export function privacySignal(){
  return navigator.doNotTrack==='1'||('globalPrivacyControl' in navigator&&!!navigator.globalPrivacyControl)
}

export function statisticsGrant(){
  try{return withdrawn||privacySignal()?null:localStorage.getItem(statisticsKey)}
  catch{return null}
}

// A new grant starts a new session on the next launch. Old tabs and pending
// batches must never resume under a later grant, even after a quick off/on.
export function chooseStatistics(allow:boolean){
  withdrawn=!allow
  try{
    if(allow){
      if(privacySignal())return false
      localStorage.setItem(statisticsKey,crypto.randomUUID())
      return !!statisticsGrant()
    }
    localStorage.removeItem(statisticsKey)
    for(const key of ['zp-analytics','zp-opened','zp-android-app-started'])localStorage.removeItem(key)
    sessionStorage.removeItem('zp-attribution')
    return localStorage.getItem(statisticsKey)===null
  }catch{return false}
}
