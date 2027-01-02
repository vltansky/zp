import {kerbTrees} from './kerbTrees.ts'
import {withTownSquares} from './places/towns/squares.ts'
import {distance,inArea} from './planar.ts'
import type {Survey} from './treeSurvey.ts'
import type {Area,City,Point} from './types.ts'

const page=128
/** No page may hold more crowns than the busiest surveyed page at home. */
export const fullest=85
type Stand={step:number;fill:number;low:number;high:number}
// Spacing in metres, the share of sites that hold a tree, and the height range.
// A mapped wood or park is known to hold trees, only their places are estimated.
const stands:Partial<Record<string,Stand>>={
  wood:{step:13.5,fill:.94,low:9,high:17},
  park:{step:14.5,fill:.74,low:8,high:17},
  grass:{step:21,fill:.3,low:5,high:11},
}
const courtyard:Stand={step:13,fill:.42,low:7,high:14}
const garden:Stand={step:14,fill:.34,low:4,high:7}

// Same tree after every visit and for every player: a site depends on its
// coordinates alone, never on the order of the map.
function hash(i:number,j:number,salt:number){
  let n=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(salt,1274126177)
  n=Math.imul(n^n>>>13,1103515245)
  return ((n^n>>>16)>>>0)/4294967296
}

function bounds(ps:readonly Point[]){
  const box=[Infinity,Infinity,-Infinity,-Infinity]
  for(const [x,z] of ps){
    box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],z)
    box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],z)
  }
  return box
}

export interface Clearing {p:readonly Point[];margin:number}

// The upright box of a slanting street or bridge covers whole quarters beside
// it. Holding the ground to a strip along its longest line too keeps those planted.
function keptOpen({p,margin}:Clearing){
  const [l,t,r,b]=bounds(p),box=[l-margin,t-margin,r+margin,b+margin]
  let long=0,u=1,v=0
  for(const [i,a] of p.entries())for(const c of p.slice(i+1)){
    const d=distance(a,c)
    if(d>long){long=d;u=(c[0]-a[0])/d;v=(c[1]-a[1])/d}
  }
  const across=p.map(([x,z])=>x*v-z*u),low=Math.min(...across)-margin,high=Math.max(...across)+margin
  return {box,holds:(x:number,z:number)=>{
    const s=x*v-z*u
    return x>box[0]&&x<box[2]&&z>box[1]&&z<box[3]&&s>low&&s<high
  }}
}

/** Estimated trees for a town without a canopy survey. Streets, walls, water
 * and paving reject a stem later, when its page is built. */
export function plantTown(city:City,clearings:readonly Clearing[]=[]):Survey{
  const pages=new Map<string,{i:number;j:number;bytes:string;count:number}>()
  const taken=new Set<string>()
  const open=new Map<string,ReturnType<typeof keptOpen>[]>()
  for(const clearing of clearings){
    const kept=keptOpen(clearing),{box}=kept
    for(let i=Math.floor(box[0]/page);i<=box[2]/page;i++)
      for(let j=Math.floor(box[1]/page);j<=box[3]/page;j++){
        const k=i+','+j
        open.set(k,[...open.get(k)??[],kept])
      }
  }
  const clear=(x:number,z:number)=>!open.get(Math.floor(x/page)+','+Math.floor(z/page))?.some(o=>o.holds(x,z))
  const plant=(x:number,z:number,h:number,width:number)=>{
    // Two stands may overlap. The first one owns the ground around its stem.
    const spot=Math.floor(x/6)+','+Math.floor(z/6)
    if(taken.has(spot))return
    const i=Math.floor(x/page),j=Math.floor(z/page),k=i+','+j
    if(!clear(x,z))return
    let own=pages.get(k)
    if(!own)pages.set(k,own={i,j,bytes:'',count:0})
    if(own.count>=fullest)return
    taken.add(spot)
    own.count++
    own.bytes+=String.fromCharCode(Math.floor((x-i*page)*2),Math.floor((z-j*page)*2),h|width-3<<5)
  }
  const sow=([l,t,r,b]:number[],{step,fill,low,high}:Stand,salt:number,holds:(x:number,z:number)=>boolean)=>{
    for(let i=Math.floor(l/step);i<=r/step;i++)for(let j=Math.floor(t/step);j<=b/step;j++){
      if(hash(i,j,salt)>fill)continue
      const x=(i+.5+(hash(i,j,salt+1)-.5)*.72)*step,z=(j+.5+(hash(i,j,salt+2)-.5)*.72)*step
      if(!holds(x,z))continue
      const h=Math.round(low+(high-low)*hash(i,j,salt+3))
      plant(x,z,h,Math.max(3,Math.min(10,Math.round(h*(.52+.22*hash(i,j,salt+4))))))
    }
  }
  const inside=(a:Area)=>(x:number,z:number)=>inArea(x,z,a)
  for(const type of ['wood','park','grass']){
    for(const a of city.areas)if(a.type===type)sow(bounds(a.p),stands[type]!,type.length*10,inside(a))
  }
  for(const b of city.buildings){
    const box=bounds(b.p),area=(box[2]-box[0])*(box[3]-box[1])
    if(area<60)continue
    const low=area<260&&(b.levels??1)<3
    const ring=low?9:17
    const [l,t,r,d]=box
    sow([l-ring,t-ring,r+ring,d+ring],low?garden:courtyard,low?70:90,
      (x,z)=>!(x>l-3.5&&x<r+3.5&&z>t-3.5&&z<d+3.5)&&x>l-ring&&x<r+ring&&z>t-ring&&z<d+ring)
  }
  return {nodes:[],rows:kerbTrees(withTownSquares(city),clear),pages:[...pages.values()].map(({i,j,bytes})=>[i,j,btoa(bytes)])}
}
