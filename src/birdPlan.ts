import {bustle} from './bustle.ts'
import {inside,isDrive,isRail,key,size,type World} from './geography.ts'
import {roofTop} from './roofTops.ts'
import {shoreline} from './shoreline.ts'
import type {Building} from './types.ts'

// Where birds live. The species are on the list of the Khortytsia reserve
// (https://hortica.zp.ua/ua/nature/fauna-flora/list). Nobody counted them by
// street, so places and numbers below are estimates: pigeons where people sit
// and eat, crows on lawns, gulls over the Dnipro, swifts and a dovecote's
// flock over blocks of flats. All of it repeats, so a square keeps its birds.
export type Perch={x:number;z:number;species:'pigeon'|'crow';count:number;seed:number}
export type Loft={x:number;z:number;y:number;species:'pigeon'|'gull'|'swift';count:number;radius:number;seed:number}

export function dice(seed:number){
  let s=seed|0
  return ()=>{
    s=s+0x6D2B79F5|0
    let t=Math.imul(s^s>>>15,1|s)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
const mixed=(i:number,j:number,salt:number)=>Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(salt,83492791)

// Squares and gates where a flock is always about.
const squares=['festival','bulvar','circus','station','city-hall','dovzhenko','metalurh','rainbow','dk','bucket']
const tops=new WeakMap<Building,number>()
const topOf=(w:World,b:Building)=>{
  let top=tops.get(b)
  if(top===undefined)tops.set(b,top=roofTop(w,b).top)
  return top
}
// Is a house in the way at this height, with `r` metres to spare?
export function houseAt(w:World,x:number,z:number,y:number,r:number){
  for(const b of w.near(x,z).walls){
    let l=Infinity,t=Infinity,right=-Infinity,bottom=-Infinity
    for(const [u,v] of b.p){l=Math.min(l,u);right=Math.max(right,u);t=Math.min(t,v);bottom=Math.max(bottom,v)}
    if(x<l-r||x>right+r||z<t-r||z>bottom+r||y>topOf(w,b)+1)continue
    if(inside(x,z,b.p)||r>0&&[[r,0],[-r,0],[0,r],[0,-r]].some(([u,v])=>inside(x+u,z+v,b.p)))return true
  }
  return false
}
export function roofsAround(w:World,x:number,z:number,r:number){
  let top=w.height(x,z)
  for(let i=Math.floor((x-r)/size);i<=(x+r)/size;i++)for(let j=Math.floor((z-r)/size);j<=(z+r)/size;j++)
    for(const b of w.cells.get(key(i,j))?.walls??[])
      if(b.p.some(([u,v])=>Math.hypot(u-x,v-z)<r))top=Math.max(top,topOf(w,b))
  return top
}
// Level open ground off the roads, where a pigeon has room to walk.
export function footing(w:World,x:number,z:number,room=.35){
  if(w.wall(x,z,room)||w.wet(x,z))return false
  for(const e of w.near(x,z).edges){
    if(!isDrive(e.r)&&!isRail(e.r))continue
    const dx=e.b[0]-e.a[0],dz=e.b[1]-e.a[1],u=Math.max(0,Math.min(1,((x-e.a[0])*dx+(z-e.a[1])*dz)/(dx*dx+dz*dz||1)))
    if(Math.hypot(x-e.a[0]-dx*u,z-e.a[1]-dz*u)<e.r.w/2+.8+room)return false
  }
  return Math.abs(w.height(x+.6,z)-w.height(x-.6,z))+Math.abs(w.height(x,z+.6)-w.height(x,z-.6))<.22
}

export function birdPlan(w:World){
  const perches=new Map<number,Perch[]>(),lofts=new Map<string,Loft|undefined>()
  const river=w.city.areas.filter(a=>a.type==='water'&&Math.abs(a.p.reduce((sum,[x,z],i)=>{
    const [u,v]=a.p[(i+1)%a.p.length]
    return sum+x*v-z*u
  },0))>2e6).map(shoreline)
  const known=w.city.places.filter(p=>squares.includes(p.id))
  const roomy=(x:number,z:number)=>footing(w,x,z,1.4)&&!houseAt(w,x,z,w.height(x,z),2)

  function perchesIn(i:number,j:number){
    const id=key(i,j)
    let list=perches.get(id)
    if(list)return list
    perches.set(id,list=[])
    const cell=w.cells.get(id)
    if(!cell)return list
    const random=dice(mixed(i,j,1)),busy=bustle(w,(i+.5)*size,(j+.5)*size)
    const free=(x:number,z:number,gap:number)=>roomy(x,z)&&!list!.some(p=>Math.hypot(p.x-x,p.z-z)<gap)
    for(const {p:[x,z]} of known){
      if(Math.floor(x/size)!==i||Math.floor(z/size)!==j)continue
      for(let n=0;n<40;n++){
        const a=random()*2*Math.PI,d=7+n*.45,u=x+Math.sin(a)*d,v=z-Math.cos(a)*d
        if(Math.floor(u/size)!==i||Math.floor(v/size)!==j||!free(u,v,9))continue
        list.push({x:u,z:v,species:'pigeon',count:13+Math.floor(random()*5),seed:mixed(i,j,n+7)})
        break
      }
    }
    if(!cell.buildings.length&&busy<.1&&!cell.areas.length)return list
    // Pigeons keep to paving, kiosks, stops and benches when there are any.
    const crumbs=cell.items.filter(o=>o.type==='bench'||o.type==='bus_stop'||o.type==='shop').map(o=>o.p)
    const flocks=cell.buildings.length?Number(random()<.3+.7*busy)+Number(random()<.45*busy):0
    for(let k=0;k<flocks;k++)for(let n=0;n<14;n++){
      const near=crumbs.length&&n<9?crumbs[Math.floor(random()*crumbs.length)]:undefined
      const a=random()*2*Math.PI,d=2.5+random()*6
      const x=near?near[0]+Math.sin(a)*d:(i+random())*size,z=near?near[1]-Math.cos(a)*d:(j+random())*size
      if(Math.floor(x/size)!==i||Math.floor(z/size)!==j||!free(x,z,24))continue
      list.push({x,z,species:'pigeon',count:4+Math.floor(random()*(4+6*busy)),seed:mixed(i,j,n+60*k+100)})
      break
    }
    const lawns=cell.areas.filter(a=>a.type==='grass'||a.type==='park'||a.type==='wood')
    if(lawns.length&&random()<.4)for(let n=0;n<14;n++){
      const x=(i+random())*size,z=(j+random())*size
      if(!lawns.some(a=>inside(x,z,a.p))||!free(x,z,20))continue
      list.push({x,z,species:'crow',count:1+Math.floor(random()*2.6),seed:mixed(i,j,n+300)})
      break
    }
    return list
  }

  // One party per square of a lattice, or none.
  function loft(species:Loft['species'],i:number,j:number):Loft|undefined{
    const id=species+i+','+j
    if(lofts.has(id))return lofts.get(id)
    const step=lattice[species],random=dice(mixed(i,j,step)),x=(i+.2+random()*.6)*step,z=(j+.2+random()*.6)*step
    let found:Loft|undefined
    const seed=mixed(i,j,step+1)
    if(species==='gull'){
      const wet=(r:number)=>[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([u,v])=>river.some(hit=>hit(x+u,z+v)))
      const spans=w.near(x,z).edges.some(e=>e.r.bridge)
      if(wet(34)&&!spans)found={x,z,y:w.height(x,z),species,count:3+Math.floor(random()*4),radius:15+random()*17,seed}
    }else{
      const homes=w.near(x,z).buildings.length
      if(homes>1&&random()<(species==='swift'?.7:.55)){
        const radius=species==='swift'?24+random()*20:34+random()*18
        found={x,z,y:roofsAround(w,x,z,radius+12)+(species==='swift'?4:9),species,count:species==='swift'?4+Math.floor(random()*4):9+Math.floor(random()*6),radius,seed}
      }
    }
    lofts.set(id,found)
    return found
  }
  function loftsNear(species:Loft['species'],x:number,z:number,reach:number){
    const step=lattice[species],out:Loft[]=[]
    for(let i=Math.floor((x-reach)/step);i<=(x+reach)/step;i++)for(let j=Math.floor((z-reach)/step);j<=(z+reach)/step;j++){
      const p=loft(species,i,j)
      if(p&&Math.hypot(p.x-x,p.z-z)<reach)out.push(p)
    }
    return out
  }
  return {perchesIn,loftsNear}
}
const lattice:Record<Loft['species'],number>={gull:170,swift:240,pigeon:330}
