import {mergeProgress,type AccountProgress} from './accountProgress.ts'
import {readPurse} from './pastimes/wallet.ts'

const progress=new Set(['zp-games','zp-racing','zp-taxi-best','zp-turbo-taxi-best','zp-album','zp-finds','zp-stats'])
const profile=new Set(['zp-nick','zp-account-car','zp-home','zp-last-visit','zp-spawn-choice','zp-title','zp-avatar','zp-purse','zp-plate-digits','zp-public-plate','zp-district'])
const settings=new Set(['zp-played','zp-start','zp-lang','zp-lobby-place','zp-lobby-ride','zp-car-colours','zp-person','zp-steering','zp-split-pedals','zp-radio-volume','zp-music','zp-radio-station','zp-radio-off','zp-graphics','zp-haptics','zp-look','zp-season','zp-coins','zp-cossack','zp-pastimes','zp-driving-best','zp-stone-best','zp-myru-lap-v1','zp-rainbow-meet','zp-new-year-gift-2027',
  'zp-cabin','zp-controls-guide','zp-finds-hints','zp-first-places','zp-full-hud','zp-keep-street','zp-lesson','zp-map-players','zp-poplar-fluff','zp-screen-chat'])
const shared=(key:string)=>settings.has(key)||/^zp-(best|sectors-v1)-[\w-]{1,80}$/.test(key)
const personal=(key:string)=>profile.has(key)||progress.has(key)||/^zp-(tuning|plan)-[^:]{1,80}$/.test(key)
const prefix=(member:string|null)=>member?'zp-member:'+member+':':''
type Pair=[string,string]
type Packet={member:string|null;values:Pair[];pending:string[]}

// Both ends enforce the same allowlist. Device IDs, bearer credentials, other
// members and the statistics writer ID must stay on their original site.
export function snapshot(store:Storage,member:string|null){
  const scope=prefix(member),values:Pair[]=[]
  for(let n=0;n<store.length;n++){
    const key=store.key(n)
    if(!key)continue
    const short=key.slice(scope.length)
    if(!shared(key)&&!(key.startsWith(scope)&&personal(short)))continue
    const value=store.getItem(key)
    if(value!==null)values.push([shared(key)?key:short,value])
  }
  const pending=member?store.getItem(scope+'zp-pending-save')?.split(',').filter(personal)??[]:[]
  return JSON.stringify({member,values,pending})
}

function combine(key:string,here:string,there:string){
  if(here===there)return here
  if(progress.has(key)){
    if(key.endsWith('-best'))return Number(there)>Number(here)?there:here
    const a=JSON.parse(here),b=JSON.parse(there)
    if(key==='zp-games'||key==='zp-racing'){
      for(const item of [a,b])if(item?.v!==1||!item.best||typeof item.best!=='object')throw Error('Unknown campaign')
    }
    if(key==='zp-stats'&&(!Array.isArray(a)||!Array.isArray(b)||new Set([...a,...b].map(row=>row[0])).size>16))return here
    if(key==='zp-album'&&(!Array.isArray(a)||!Array.isArray(b)))return here
    return mergeProgress({[key]:here},{[key]:there})[key as keyof AccountProgress]??here
  }
  if(key==='zp-purse'){
    JSON.parse(here);JSON.parse(there)
    const a=readPurse(here),b=readPurse(there)
    return JSON.stringify({...b,...a,spent:Math.max(a.spent,b.spent),guest:Math.max(a.guest??0,b.guest??0)||undefined,
      things:[...new Set([...a.things,...b.things])]})
  }
  if(key==='zp-pastimes'){
    const records=new Map(Object.entries<number>(JSON.parse(here)))
    for(const [name,score] of Object.entries<number>(JSON.parse(there)))if(score>(records.get(name)??0))records.set(name,score)
    return JSON.stringify(Object.fromEntries(records))
  }
  if(key.startsWith('zp-best-')&&Number(there)>0&&Number(there)<Number(here))return there
  if(['zp-driving-best','zp-stone-best','zp-coins'].includes(key)&&Number(there)>Number(here))return there
  return here
}

export function restore(store:Storage,member:string|null,packet:string){
  const source:Packet=JSON.parse(packet),scope=prefix(member)
  if(member!==source.member||!Array.isArray(source.values)||!Array.isArray(source.pending))throw Error('Wrong save')
  const plan=new Map<string,string>(),pending=scope+'zp-pending-save'
  const edits=new Set(store.getItem(pending)?.split(',').filter(Boolean))
  for(const [name,value] of source.values){
    if(typeof name!=='string'||typeof value!=='string'||!shared(name)&&!personal(name))throw Error('Unknown save')
    const key=shared(name)?name:scope+name
    const before=store.getItem(key)
    const after=before===null?value:combine(name,before,value)
    if(before===after)continue
    plan.set(key,after)
    if(member&&(progress.has(name)||before===null&&source.pending.includes(name)))edits.add(name)
  }
  if(member&&edits.size)plan.set(pending,[...edits].join(','))
  // Back up the first value replaced for each key. A member's backup stays
  // under that member's prefix so normal account deletion removes it too.
  const backupKey=scope+'zp-before-transfer'
  const backup=JSON.parse(store.getItem(backupKey)??'{}')
  let changed=false
  for(const key of plan.keys()){
    const before=store.getItem(key)
    if(before===null||Object.hasOwn(backup,key))continue
    backup[key]=before
    changed=true
  }
  // Prepare the entire merge before writing. On quota failure release new
  // entries in reverse order before restoring the previous values.
  const undo:[string,string|null,string][]=[]
  try{
    const entries=changed?[[backupKey,JSON.stringify(backup)] as Pair,...plan]:plan
    for(const [key,value] of entries){
      const old=store.getItem(key)
      store.setItem(key,value)
      undo.push([key,old,value])
    }
  }catch(error){
    for(const [key,old,value] of undo.reverse()){
      if(store.getItem(key)!==value)continue
      if(old===null)store.removeItem(key)
      else store.setItem(key,old)
    }
    throw error
  }
  return plan.size
}
