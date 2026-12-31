import {parse,type Record1} from './games/progress.ts'
import {mergeDiary,parse as parseDiary,storageKey as visits} from './discover/diary.ts'
import {mergeStats} from './playerStats.ts'
import {readSave,writeSave} from './playerSave.ts'

const campaigns=['zp-games','zp-racing'] as const
const records=['zp-taxi-best','zp-turbo-taxi-best'] as const
const discoveries='zp-album'
const keys=[...campaigns,...records,discoveries,visits,'zp-stats'] as const
export type AccountProgress=Partial<Record<typeof keys[number],string>>

function mergeCampaign(left:string|undefined,right:string|undefined){
  const a=parse(left),b=parse(right)
  const best:Record1['best']={}
  for(const id of new Set([...Object.keys(a.best),...Object.keys(b.best)])){
    const x=Object.hasOwn(a.best,id)?a.best[id]:undefined
    const y=Object.hasOwn(b.best,id)?b.best[id]:undefined
    if(!x||!y){best[id]=(x??y)!;continue}
    const seconds=Math.min(x.seconds??Infinity,y.seconds??Infinity)
    best[id]={stars:Math.max(x.stars,y.stars),pay:Math.max(x.pay,y.pay),plays:Math.max(x.plays,y.plays)}
    if(Number.isFinite(seconds))best[id].seconds=seconds
  }
  return JSON.stringify({v:1,best})
}

export function discoveryList(value:string|undefined){
  try{
    const list:unknown=JSON.parse(value??'[]')
    if(Array.isArray(list))return list.filter((id):id is string=>typeof id==='string'&&id.length<=80)
  }catch{/* An invalid record contributes no discoveries. */}
  return []
}

export function mergeProgress(a:AccountProgress={},b:AccountProgress={}):AccountProgress{
  const result:AccountProgress={}
  for(const key of campaigns){
    if(a[key]||b[key])result[key]=mergeCampaign(a[key],b[key])
  }
  for(const key of records){
    const best=Math.max(Number(a[key])||0,Number(b[key])||0)
    if(Number.isFinite(best)&&best>0)result[key]=String(best)
  }
  if(a[discoveries]||b[discoveries])result[discoveries]=JSON.stringify([...new Set([
    ...discoveryList(a[discoveries]),...discoveryList(b[discoveries]),
  ])])
  if(a[visits]||b[visits]){
    const book=mergeDiary(parseDiary(a[visits]),parseDiary(b[visits]))
    if(Object.keys(book).length)result[visits]=JSON.stringify(book)
  }
  if(a['zp-stats']||b['zp-stats'])result['zp-stats']=mergeStats(a['zp-stats'],b['zp-stats'])
  return result
}

export function readProgress(member:string|null):AccountProgress{
  const fields:AccountProgress={}
  for(const key of keys){
    const value=readSave(key,member)
    if(value!==null)fields[key]=value
  }
  return fields
}

export function storeProgress(member:string,progress:AccountProgress){
  for(const key of keys){
    const value=progress[key]
    if(value!==undefined)writeSave(key,value,member)
  }
}

// The city checklist and XP both count a place once, even if it was also photographed.
export function discoveryIds(data:AccountProgress):Set<string>{
  return new Set([...discoveryList(data[discoveries]),...Object.keys(parseDiary(data[visits]))])
}

// Derive XP from personal bests so importing the same save twice never pays twice.
export function experience(data:AccountProgress){
  let xp=discoveryIds(data).size*10
  for(const key of campaigns){
    for(const best of Object.values(parse(data[key]).best))xp+=best.stars*25
  }
  return xp
}
