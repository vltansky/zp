import {bazaars} from './bazaarGrounds.ts'
import {fair,fairLength} from './centre/plan.ts'
import {clamp,distance,nearest,type World} from './geography.ts'
import {townPlaces,type TownId} from './towns.ts'
import type {Point} from './types.ts'

// How busy a place is, 0..1. The middle of Соборний is full of people, the
// far streets have a passer-by now and then. There are no counts for 2015 and
// 2016: the busy places are the ones everybody in the city names.
interface Busy{a:Point;b:Point;level:number;
  // Metres from the line that stay fully busy, then where it has faded out.
  full:number;fade:number}
// From Металургів to площа Фестивальна.
const center:[from:number,to:number]=[-150,2570]
const station:Point=[5700,6110]
const grid=24
const plans=new WeakMap<World,{busy:Busy[];known:Map<number,number>}>()

// The busy places of a town follow from its map: the middle, the station, the
// streets without cars, and wherever shops and stops are.
function townPlan(w:World,id:TownId){
  const {centre,station}=townPlaces(id),busy:Busy[]=[
    {a:centre,b:centre,level:.85,full:260,fade:800},
    {a:station,b:station,level:.8,full:120,fade:260}]
  for(const r of w.city.roads)if(r.type==='pedestrian')
    for(let i=1;i<r.p.length;i++)busy.push({a:r.p[i-1],b:r.p[i],level:1,full:40,fade:160})
  const blocks=new Map<string,Point>()
  for(const {type,p} of w.city.items)if(type==='shop'||type==='bus_stop'){
    const k=Math.floor(p[0]/72)+','+Math.floor(p[1]/72)
    if(!blocks.has(k))blocks.set(k,p)
  }
  for(const p of blocks.values())busy.push({a:p,b:p,level:.75,full:50,fade:170})
  return {busy,known:new Map<number,number>()}
}
function plan(w:World){
  if(w.city.town)return townPlan(w,w.city.town as TownId)
  const busy:Busy[]=[]
  for(const r of w.city.roads){
    const avenue=r.name==='Соборний проспект'
    if(!avenue&&r.name!=='проспект Металургів')continue
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],core=avenue&&a[0]>center[0]&&a[0]<center[1]
      busy.push(core?{a,b,level:1,full:130,fade:360}:{a,b,level:.6,full:50,fade:190})
    }
  }
  for(const {gate} of bazaars)if(gate)busy.push({a:gate.at,b:gate.at,level:.9,full:90,fade:220})
  // The weekend market between the circus and the theatre.
  busy.push({a:fair(0,0),b:fair(fairLength,0),level:.7,full:40,fade:120})
  busy.push({a:station,b:station,level:.8,full:120,fade:260})
  return {busy,known:new Map<number,number>()}
}
export function bustle(w:World,x:number,z:number){
  let p=plans.get(w)
  if(!p)plans.set(w,p=plan(w))
  const i=Math.floor(x/grid),j=Math.floor(z/grid),id=i*65536+j
  let v=p.known.get(id)
  if(v===undefined){
    const at:Point=[(i+.5)*grid,(j+.5)*grid]
    v=0
    for(const {a,b,level,full,fade} of p.busy){
      const reach=fade+grid
      if(at[0]<Math.min(a[0],b[0])-reach||at[0]>Math.max(a[0],b[0])+reach||at[1]<Math.min(a[1],b[1])-reach||at[1]>Math.max(a[1],b[1])+reach)continue
      v=Math.max(v,level*clamp((fade-distance(at,nearest(at[0],at[1],a,b)))/(fade-full),0,1))
    }
    p.known.set(id,v)
  }
  return v
}

// The hour the streets live by, set from the sky every frame. There are no
// counts by the hour, so the curve is estimated: full from morning till the
// evening, a passer-by or two before dawn. Full hours change nothing.
export const clock={hour:14}
const day:readonly [hour:number,share:number][]=[[0,.16],[1.5,.07],[4.5,.06],[6,.35],[8,1],[19,1],[21,.7],[22.5,.38],[24,.16]]
export function outdoors(hour=clock.hour){
  const h=((hour%24)+24)%24
  for(let i=1;i<day.length;i++)if(h<=day[i][0]){
    const [a,p]=day[i-1],[b,q]=day[i]
    return p+(q-p)*(h-a)/(b-a)
  }
  return 1
}
// The same people and drivers stay out as the city empties, and the first to
// leave are the last to come back.
export const awake=(seed:number,share:number)=>share>=1||(Math.imul(seed^(seed>>>13),0x5bd1e995)>>>0)/2**32<share
