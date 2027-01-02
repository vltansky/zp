import type {Mission,Result} from './types.ts'

// One versioned record. Money and unlocks are derived from the stars, so a
// partial write or a replay can never make them disagree.
export const storageKey='zp-games'
const version=1
interface Best{seconds?:number;stars:number;pay:number;plays:number}
export type Record1={v:1;best:{[id:string]:Best}}
type Store=Pick<Storage,'getItem'|'setItem'>

const count=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0

// Anything unknown becomes an empty record. Entries are checked one by one,
// so a single damaged result does not cost the player the others.
export function parse(text:string|null|undefined):Record1{
  const empty:Record1={v:version,best:{}}
  if(!text)return empty
  let data:unknown
  try{data=JSON.parse(text)}catch{return empty}// Hand-edited or truncated storage starts afresh.
  if(!data||typeof data!=='object')return empty
  const {v,best}=data as {v?:unknown;best?:unknown}
  // A future version migrates here. A newer record from another tab is not
  // understood, and is left alone by `save` below.
  if(v!==version||!best||typeof best!=='object')return empty
  for(const [id,b] of Object.entries(best as {[id:string]:unknown})){
    if(!b||typeof b!=='object'||id==='__proto__')continue
    const {stars,pay,plays,seconds}=b as {[k:string]:unknown}
    empty.best[id]={stars:count(stars,3),pay:count(pay,1e5),plays:count(plays,1e6)}
    if(typeof seconds==='number'&&seconds>0&&Number.isFinite(seconds))empty.best[id].seconds=seconds
  }
  return empty
}
function newer(text:string|null){
  try{return Number((JSON.parse(text??'{}') as {v?:unknown}).v)>version}catch{return false}// Damaged text may be replaced.
}

export const starsOf=(r:Result)=>r.met[0]?r.met.filter(Boolean).length:0
// A first star already pays well, so a hard level still moves the story on.
export const payOf=(m:Pick<Mission,'pay'>,stars:number)=>stars?Math.round(m.pay*[0,.6,.8,1][stars]/5)*5:0

// Tasks taken out of the game. Old records still hold their stars, so an id
// is never given to another task.
const cut=new Set(['yard-2','kiosk-3','round-1','port-2','race-1'])
// Every kind of task opens by itself, one level after another: port-3 waits
// for port-1 and for nothing else.
export const before=(id:string)=>{
  const [,kind,n]=/^(.+)-(\d+)$/.exec(id)!
  for(let i=+n-1;i>0;i--)if(!cut.has(kind+'-'+i))return kind+'-'+i
}
export type Stars=(id:string)=>number

export class Progress{
  private store?:Store
  private data:Record1
  private missions:readonly Mission[]
  private key:string
  constructor(missions:readonly Mission[],store?:()=>Store|undefined,key=storageKey){
    this.key=key
    this.missions=missions
    let text:string|null=null
    // Private windows and blocked cookies throw on access or on read. The
    // campaign then lives until the page closes.
    try{this.store=store?.();text=this.store?.getItem(key)??null}catch{this.store=undefined}
    if(newer(text))this.store=undefined
    this.data=parse(text)
  }
  best(id:string){return this.data.best[id]}
  get results():Readonly<Record1['best']>{return this.data.best}
  stars(id:string){return this.data.best[id]?.stars??0}
  get money(){return this.missions.reduce((s,m)=>s+(this.best(m.id)?.pay??0),0)}
  get total(){return this.missions.reduce((s,m)=>s+this.stars(m.id),0)}
  get complete(){return this.missions.every(m=>this.stars(m.id)>0)}
  // Anything finished stays open for replay.
  unlocked(id:string){
    if(!this.missions.some(m=>m.id===id))return false
    const earlier=before(id)
    return !earlier||this.stars(id)>0||this.stars(earlier)>0
  }
  get next(){return this.missions.find(m=>!this.stars(m.id)&&this.unlocked(m.id))}
  // The task to offer when this one is done: the next open one down the list.
  after(id:string){
    const i=this.missions.findIndex(m=>m.id===id)+1
    return [...this.missions.slice(i),...this.missions.slice(0,i)].find(m=>!this.stars(m.id)&&this.unlocked(m.id))
  }
  // Merges any progress restored into storage after this page opened.
  reload(){
    if(!this.store)return
    let text:string|null=null
    try{text=this.store.getItem(this.key)??null}catch{return}
    if(newer(text))return
    const next=parse(text)
    for(const [id,b] of Object.entries(next.best)){
      const old=this.data.best[id]
      if(!old){this.data.best[id]=b;continue}
      this.data.best[id]={stars:Math.max(b.stars,old.stars),pay:Math.max(b.pay,old.pay),plays:Math.max(b.plays,old.plays)}
      if(b.seconds||old.seconds)this.data.best[id].seconds=Math.min(b.seconds??Infinity,old.seconds??Infinity)
    }
  }
  // Returns what this attempt changed. A replay adds only the improvement.
  record(m:Mission,r:Result){
    const stars=starsOf(r),pay=payOf(m,stars),old=this.best(m.id)
    const improved=stars>(old?.stars??0)
    const added=Math.max(0,pay-(old?.pay??0))
    this.data.best[m.id]={stars:Math.max(stars,old?.stars??0),pay:Math.max(pay,old?.pay??0),plays:(old?.plays??0)+1}
    if(r.seconds||old?.seconds)this.data.best[m.id].seconds=Math.min(r.seconds??Infinity,old?.seconds??Infinity)
    this.save()
    return {stars,pay,added,improved,first:!!stars&&!old?.stars}
  }
  /** Keeps the best takings of a job without stars. Like a replay, it adds only the improvement. */
  bank(id:string,takings:number){
    const old=this.best(id),pay=Math.max(takings,old?.pay??0)
    this.data.best[id]={stars:0,pay,plays:(old?.plays??0)+1}
    this.save()
    return {added:pay-(old?.pay??0),best:pay}
  }
  private save(){
    try{this.store?.setItem(this.key,JSON.stringify(this.data))}catch{this.store=undefined}// Full or revoked storage: keep playing in memory.
  }
  get saved(){return !!this.store}
}
