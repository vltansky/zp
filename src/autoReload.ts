import {tr} from './i18n.ts'

// Every reload the game makes by itself goes through here. A Mac tab once opened the
// game about 3,500 times in an hour, hidden, and never reached the city. So a tab
// reloads by itself at most a couple of times in ten minutes, and never without a
// session storage that really keeps the count. index.html reads the same key.
const key='zp-reload',span=600000
// Opens of one tab that never reached the city. Reloads by the player do not count.
const loadsKey='zp-loads',loadSpan=120000,tooMany=8
let stopped=false

function times(text:string|null,now:number,within:number){
  return (text??'').split(',').map(Number).filter(t=>t>0&&now-t<within)
}

/** Whether this tab may reload by itself now. When it may, the reload is counted. */
export function mayReload(limit=1,storage:Storage=sessionStorage,href=location.href,now=Date.now()){
  if(stopped)return false
  try{
    const done=times(storage.getItem(key),now,span)
    // The last automatic reload marked the address. A count missing beside it means
    // the storage forgets between pages, and the count could never stop a loop.
    const marked=Number(new URL(href).searchParams.get('fresh'))
    if(!done.length&&marked>0&&now-marked<span)return false
    if(done.length>=limit)return false
    const next=[...done,now].join(',')
    storage.setItem(key,next)
    return storage.getItem(key)===next
  }catch{return false}
}

/** Opens the address again, marked so the next page knows it was not asked for. */
export function reopen(href=location.href,now=Date.now()){
  const url=new URL(href)
  url.searchParams.set('fresh',String(now))
  location.replace(url.href)
}

/** Counts this open. True once the tab keeps opening without reaching the city:
 * then nothing reloads by itself any more on this page. */
export function reloadLoop(storage:Storage=sessionStorage,kind=navigationKind(),now=Date.now()){
  if(kind==='reload')return false
  try{
    const loads=times(storage.getItem(loadsKey),now,loadSpan)
    loads.push(now)
    if(loads.length<tooMany){storage.setItem(loadsKey,loads.join(','));return false}
    storage.removeItem(loadsKey)
  }catch{return false}
  stopped=true
  return true
}

/** The city is open: the opens before it were not a loop. */
export function reachedCity(storage?:Storage){
  try{(storage??sessionStorage).removeItem(loadsKey)}catch{/* Nothing was counted. */}
}

function navigationKind(){
  try{return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type}catch{return undefined}
}

/** Waits for the player to ask for the city instead of loading it by itself again. */
export function askToLoad(){
  const meter=document.querySelector('body>#loading .loadTrack')
  if(!meter)return Promise.resolve()
  const go=document.createElement('button')
  go.textContent=tr('Завантажити місто')
  const note=document.createElement('div')
  note.id='loadingWarning'
  note.append(tr('Сторінка кілька разів відкрилася сама, а місто так і не завантажилося. Натисніть, щоб завантажити його. '),go)
  meter.append(note)
  return new Promise<void>(resolve=>{
    go.onclick=()=>{note.remove();resolve()}
  })
}
