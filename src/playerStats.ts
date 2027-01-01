import {playerStore,readSave,saveScope,writeSave} from './playerSave.ts'

type Counts={seconds:number;metres:number;cars:Map<string,number>;at:number}
type Position={x:number;z:number;cut:number;car:string}
const empty=():Counts=>({seconds:0,metres:0,cars:new Map(),at:0})
const key='zp-stats',sourceKey='zp-stats-source'
// Bound the payload sent alongside the album, diary and missions in the 64 KiB save.
const sources=16,carLimit=12
const amount=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0?n:0
const round=(n:number)=>Math.round(n*1000)/1000

function read(raw:string|undefined){
  const records=new Map<string,Counts>()
  if(!raw)return records
  let rows:unknown
  try{rows=JSON.parse(raw)}catch{return records}
  if(!Array.isArray(rows))return records
  for(const row of rows.slice(0,sources)){
    if(!Array.isArray(row))continue
    const [id,seconds,metres,cars,at]=row
    if(typeof id!=='string'||!/^[a-z0-9-]{1,40}$/i.test(id)||!amount(seconds)||!Array.isArray(cars))continue
    const counts=empty()
    counts.seconds=Math.min(seconds,1e9)
    counts.metres=Math.min(amount(metres),counts.seconds*100)
    counts.at=Math.min(amount(at),Number.MAX_SAFE_INTEGER)
    for(const pair of cars.slice(0,carLimit)){
      if(!Array.isArray(pair))continue
      const [name,time]=pair
      if(typeof name==='string'&&name.length<=40&&amount(time))counts.cars.set(name,Math.min(time,counts.seconds))
    }
    records.set(id,counts)
  }
  return records
}

// Keep the most recently used sources. Stable ties keep identical cloud and local
// snapshots byte-for-byte equal for the account import prompt.
function encode(records:Map<string,Counts>){
  return JSON.stringify([...records].sort(([a,x],[b,y])=>y.at-x.at||(a<b?-1:1)).slice(0,sources)
    .map(([id,c])=>[id,round(c.seconds),round(c.metres),[...c.cars].sort(([a],[b])=>a<b?-1:1)
      .slice(0,carLimit).map(([name,time])=>[name,round(time)]),c.at]))
}

// Each browser and each save scope owns a separate cumulative counter. Repeated
// imports take the maximum per source, independent devices add at display time.
export function mergeStats(a:string|undefined,b:string|undefined){
  const records=read(a)
  for(const [id,next] of read(b)){
    const c=records.get(id)??empty()
    c.seconds=Math.max(c.seconds,next.seconds)
    c.metres=Math.max(c.metres,next.metres)
    c.at=Math.max(c.at,next.at)
    for(const [car,time] of next.cars)c.cars.set(car,Math.max(c.cars.get(car)??0,time))
    records.set(id,c)
  }
  return encode(records)
}

export function statsSummary(raw:string|undefined){
  const total=empty()
  for(const c of read(raw).values()){
    total.seconds+=c.seconds
    total.metres+=c.metres
    for(const [name,time] of c.cars)total.cars.set(name,(total.cars.get(name)??0)+time)
  }
  let car='',best=0
  for(const [name,time] of total.cars)if(time>best||time===best&&name<car){best=time;car=name}
  return {seconds:total.seconds,metres:total.metres,car}
}

export function journey(){
  let pending=empty(),previous:Position|undefined,last=0,idle=Infinity
  return {
    get seconds(){return pending.seconds},
    get metres(){return pending.metres},
    sample(now:number,next?:Position){
      const from=previous,dt=now-last
      previous=next;last=now
      // Discard menu time, suspended tabs, map jumps and scripted relocations.
      if(!next||!from||from.cut!==next.cut||dt<=0||dt>2){idle=Infinity;return}
      const distance=Math.hypot(next.x-from.x,next.z-from.z)
      if(!Number.isFinite(distance)||distance>100*dt){idle=Infinity;return}
      if(distance>.01){
        idle=0
        pending.metres+=distance
        if(next.car&&next.car===from.car)pending.cars.set(next.car,(pending.cars.get(next.car)??0)+dt)
      }else idle+=dt
      if(idle<=30)pending.seconds+=dt
    },
    append(raw:string|undefined,id:string){
      const records=read(raw),c=records.get(id)??empty()
      c.seconds+=pending.seconds
      c.metres+=pending.metres
      c.at=Date.now()
      for(const [name,time] of pending.cars)c.cars.set(name,(c.cars.get(name)??0)+time)
      records.set(id,c)
      return encode(records)
    },
    saved(){pending=empty()},
  }
}

let flush=()=>{},trip:ReturnType<typeof journey>|undefined
/** Counted since the last save. */
export const unsavedTrip=()=>({seconds:trip?.seconds??0,metres:trip?.metres??0})
export function flushPlayerStats(){flush()}

export function trackPlayerStats(position:()=>Position|undefined,onSaved?:(before:number,after:number)=>void){
  const current=trip=journey()
  flush=()=>{
    // A brief guest frame while Wix restores the member must not create an import.
    if(!current.seconds||(!saveScope&&current.seconds<5))return
    try{
      let id=readSave(sourceKey)
      if(!id){
        id=Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-')
        writeSave(sourceKey,id)
      }
      const saved=current.append(readSave(key)??undefined,id),elapsed=current.seconds
      playerStore.setItem(key,saved)
      current.saved()
      // Only a newly played interval can announce an award. Imports unlock silently.
      const seconds=statsSummary(saved).seconds
      onSaved?.(seconds-elapsed,seconds)
    }catch{/* Keep the batch in memory and retry on the next save. */}
  }
  // Sample only four times a second outside the renderer. Flush before the
  // account sync listener sends its final keepalive request on tab exit.
  const stop=()=>{current.sample(performance.now()/1000);flush()}
  window.addEventListener('pagehide',stop,true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},true)
  window.setInterval(()=>{
    current.sample(performance.now()/1000,document.hidden?undefined:position())
    if(current.seconds>=30)flush()
  },250)
}
