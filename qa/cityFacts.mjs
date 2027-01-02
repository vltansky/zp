// What somebody saw in the real city, one fact per line, compared with what the game draws.
// Pure functions for qa/city.mjs. Nothing here downloads or reads pictures.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {sensitive} from '../skills/zp-change-requests/sensitive.mjs'

const EAST=74800,SOUTH=111180
export const lonLat=([x,z])=>[35.11+x/EAST,47.85-z/SOUTH]
export const project=([lon,lat])=>[(lon-35.11)*EAST,(47.85-lat)*SOUTH]

// ---- facts ----
export const facts={
  levels:{valid:v=>Number.isInteger(v)&&v>0&&v<40,question:'Сколько этажей видно, считая первый?'},
  wall:{valid:v=>['brick','panel','render'].includes(v),question:'Чем кончается стена: голый кирпич brick, панель panel, штукатурка или облицовка render?'},
  // Stairs of the whole house, not doors of shops or cellars.
  entrances:{valid:v=>Number.isInteger(v)&&v>0&&v<40,question:'Сколько подъездов у всего дома? Только если видны обе длинные стены или есть документ.'}
}
// disagreement, player: picked because something looked wrong, so their share of errors says nothing about the city.
export const picks=['random','disagreement','player','survey']
const era='2017'

// `style` is the answer of buildingStyle for a building of World.
export const wallOf=style=>style.brick?'brick':style.tiled||style.block==='panel'?'panel':'render'

// A value of null records a look that could not settle the question. Without it the next
// agent opens the same panorama again and meets the same tree.
export function problems(batch){
  const out=[],seen=new Set(),say=(i,text)=>out.push(`${batch.batch??'batch'}${i==null?'':' #'+i}: ${text}`)
  if(!/^[a-z0-9-]+$/.test(batch.batch??''))say(null,'batch needs a short latin name')
  if(!/^\d{4}-\d\d-\d\d$/.test(batch.date??''))say(null,'date needs YYYY-MM-DD')
  if(!picks.includes(batch.pick))say(null,`pick must be one of ${picks.join(', ')}`)
  if(!batch.source||!batch.rights)say(null,'source and rights are required')
  if(!/^(19|20)\d\d(-\d\d)?$/.test(batch.captured??''))say(null,'captured is the year or month the picture was taken, not published')
  if(batch.pick==='random'&&(!batch.blind||!batch.seed||!batch.frame))say(null,'a random sample needs blind:true, seed and frame, otherwise its score is worthless')
  if(!batch.items?.length)say(null,'no items')
  for(const [i,o] of (batch.items??[]).entries()){
    const fact=facts[o.fact],key=o.way+' '+o.fact
    if(!Number.isSafeInteger(o.way)||o.way===0)say(i,'way must be a building id')
    if(!fact){say(i,'unknown fact '+o.fact);continue}
    if(seen.has(key))say(i,'repeats '+key)
    seen.add(key)
    if(o.value===undefined)say(i,'value is missing; use null when the picture does not settle it')
    if(o.value!==null&&o.value!==undefined&&!fact.valid(o.value))say(i,`${o.value} is not a possible ${o.fact}`)
    if(o.value===null&&!o.note)say(i,'say what hid it')
    if(o.sure!==undefined&&o.sure!==false)say(i,'sure is only ever false')
    if(sensitive(o.note)||sensitive(batch.note))say(i,'note is about a subject this public repository leaves out')
  }
  return out
}
export function load(dir=new URL('./seen/',import.meta.url).pathname){
  return readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>{
    const batch=JSON.parse(readFileSync(join(dir,f),'utf8'))
    if(batch.batch+'.json'!==f)throw Error(`${f} holds batch ${batch.batch}`)
    return batch
  })
}
export const flatten=batches=>batches.flatMap(({items,...batch})=>items.map(o=>({
  ...o,batch:batch.batch,pick:batch.pick,source:o.source??batch.source,captured:o.captured??batch.captured,date:batch.date
})))

// Compares every answered fact with the game. `drawn` maps way to the drawn facts.
export function check(rows,drawn){
  const out={agree:[],differ:[],accepted:[],late:[],unseen:[],gone:[],split:[]}
  const settled=new Map()
  for(const o of rows){
    if(o.value===null){out.unseen.push(o);continue}
    const key=o.way+' '+o.fact,other=settled.get(key)
    if(other&&other.value!==o.value)out.split.push([other,o])
    settled.set(key,o)
    const b=drawn.get(o.way)
    if(!b){out.gone.push(o);continue}
    const row={...o,drawn:b[o.fact]}
    if(row.drawn===o.value)out.agree.push(row)
    else if(o.accepted)out.accepted.push(row)
    // A later picture proves a different later city, not an error in summer 2016.
    else if(o.captured>=era)out.late.push(row)
    else out.differ.push(row)
  }
  return out
}

// Share of right answers with its 95 % Wilson interval. Twelve houses give a wide one, and it should show.
export function share(right,total){
  if(!total)return null
  const z=1.96,p=right/total,d=1+z*z/total
  const mid=(p+z*z/(2*total))/d,half=z*Math.sqrt(p*(1-p)/total+z*z/(4*total*total))/d
  return {right,total,share:p,low:Math.max(0,mid-half),high:Math.min(1,mid+half)}
}

// Seeded pick, so that a second reviewer can draw the same houses.
export function sample(ids,count,seed){
  let s=[...String(seed)].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261)
  const next=()=>{s=s+0x6d2b79f5>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
  const pool=[...ids].sort((a,b)=>a-b)
  for(let i=0;i<Math.min(count,pool.length);i++){
    const j=i+Math.floor(next()*(pool.length-i));[pool[i],pool[j]]=[pool[j],pool[i]]
  }
  return pool.slice(0,count)
}

// ---- where to stand ----
const cell=60
const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
const meets=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0
export function inside(p,ring){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j]
    if(az>p[1]!==bz>p[1]&&p[0]<(bx-ax)*(p[1]-az)/(bz-az)+ax)hit=!hit
  }
  return hit
}
export const centre=ring=>[0,1].map(i=>ring.reduce((s,p)=>s+p[i],0)/ring.length)
export const area=ring=>Math.abs(ring.reduce((s,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return s+x*v-z*u},0))/2
// Streets where a camera car can have passed. Yards and footways have no panoramas.
const driven=/^(primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$/

export class Sight{
  constructor(city,crowns=[]){
    this.walls=new Map();this.stands=new Map();this.crowns=new Map()
    const put=(map,x,z,item)=>{const k=Math.floor(x/cell)+','+Math.floor(z/cell);if(!map.has(k))map.set(k,new Set());map.get(k).add(item)}
    for(const b of city.buildings){
      if(b.p.length<3)continue
      const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1])
      for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.max(...xs)/cell;x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.max(...zs)/cell;z++)
        put(this.walls,x*cell,z*cell,b)
    }
    for(const r of city.roads){
      if(!driven.test(r.type)||r.tunnel)continue
      for(let i=1;i<r.p.length;i++){
        const [ax,az]=r.p[i-1],[bx,bz]=r.p[i],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/6))
        for(let k=0;k<n;k++){
          const at=[ax+(bx-ax)*k/n,az+(bz-az)*k/n]
          put(this.stands,...at,{at,street:r.name})
        }
      }
    }
    for(const c of crowns)put(this.crowns,c[0],c[1],c)
  }
  near(map,[x,z],reach){
    const out=new Set()
    for(let i=Math.floor((x-reach)/cell);i<=Math.floor((x+reach)/cell);i++)for(let j=Math.floor((z-reach)/cell);j<=Math.floor((z+reach)/cell);j++)
      for(const item of map.get(i+','+j)??[])out.add(item)
    return [...out]
  }
  blocked(from,to){
    const mid=[(from[0]+to[0])/2,(from[1]+to[1])/2],reach=Math.hypot(to[0]-from[0],to[1]-from[1])/2+1
    return this.near(this.walls,mid,reach).some(b=>inside(from,b.p)||b.p.some((p,i)=>meets(from,to,p,b.p[(i+1)%b.p.length])))
  }
  leaves(from,to){
    const mid=[(from[0]+to[0])/2,(from[1]+to[1])/2],l=Math.hypot(to[0]-from[0],to[1]-from[1])
    return this.near(this.crowns,mid,l/2+4).filter(([x,z])=>{
      const t=((x-from[0])*(to[0]-from[0])+(z-from[1])*(to[1]-from[1]))/(l*l)
      return t>.05&&t<.97&&Math.abs(cross(from,to,[x,z]))/l<2.5
    }).length
  }
  // The best street position for each wall longer than 7 m, best wall first.
  // OpenFACADES calls this an isovist search; here only outlines and mapped crowns block a view.
  views(b,levels=5,{alternate=false}={}){
    const turn=Math.sign(b.p.reduce((s,[x,z],i)=>{const [u,v]=b.p[(i+1)%b.p.length];return s+x*v-z*u},0))
    const height=levels*3.05,out=[],candidates=[]
    for(const [i,a] of b.p.entries()){
      const e=b.p[(i+1)%b.p.length],l=Math.hypot(e[0]-a[0],e[1]-a[1])
      if(l<7)continue
      const n=[(e[1]-a[1])/l*turn,-(e[0]-a[0])/l*turn],mid=[(a[0]+e[0])/2,(a[1]+e[1])/2]
      let best
      for(const {at,street} of this.near(this.stands,mid,75)){
        const dx=mid[0]-at[0],dz=mid[1]-at[1],d=Math.hypot(dx,dz)
        if(d<9||d>75)continue
        const square=-(dx*n[0]+dz*n[1])/d
        if(square<.26)continue
        const marks=[.15,.5,.85].map(t=>[a[0]+(e[0]-a[0])*t+n[0]*.3,a[1]+(e[1]-a[1])*t+n[1]*.3])
        const open=marks.filter(m=>!this.blocked(at,m))
        if(!open.length)continue
        const trees=open.reduce((s,m)=>s+this.leaves(at,m),0)/open.length
        // Full height fits a 60 degree view from about 0.8 of the height away.
        const score=open.length/3*square*Math.min(1,d/(height*.8))*Math.min(1,45/d)/(1+trees)
        if(!alternate&&best&&score<=best.score)continue
        const view={wall:i,length:l,at,street,distance:d,open:open.length/3,trees,score,...aim(at,mid,height)}
        if(!best||score>best.score)best=view
        if(alternate&&open.includes(marks[1]))candidates.push(view)
      }
      if(best)out.push(best)
    }
    // A long workshop may expose just one wall to a street. Look for
    // parallax on the same wall without changing public city rankings.
    if(alternate&&out.length===1){
      const [front]=out
      const second=candidates.filter(v=>{
        const gap=Math.abs(v.heading-front.heading)
        return Math.min(gap,360-gap)>=15&&Math.hypot(v.at[0]-front.at[0],v.at[1]-front.at[1])>=6
      }).sort((a,b)=>b.score-a.score)[0]
      if(second)out.push(second)
    }
    return out.sort((p,q)=>q.score*Math.min(q.length,40)-p.score*Math.min(p.length,40))
  }
}
// Same direction for the panorama and for the game. The panorama camera stands 2.4 m up, the player's eye 1.64 m.
export function aim(at,target,height){
  const dx=target[0]-at[0],dz=target[1]-at[1],d=Math.hypot(dx,dz)
  const top=Math.atan2(height-2,d)*180/Math.PI
  return {heading:(Math.atan2(dx,-dz)*180/Math.PI+360)%360,pitch:Math.min(35,Math.max(3,top-24))}
}
const f=(v,n)=>Number(v.toFixed(n))
export function links({at,heading,pitch}){
  const p=lonLat(at).map(v=>v.toFixed(6)).join('%2C')
  return {
    panorama:`https://yandex.com/maps/?ll=${p}&panorama%5Bpoint%5D=${p}&panorama%5Bdirection%5D=${heading.toFixed(1)}%2C${pitch.toFixed(1)}&panorama%5Bfull%5D=true&z=18&l=stv%2Csta`,
    game:{x:f(at[0],1),z:f(at[1],1),yaw:f(heading*Math.PI/180,4),pitch:f(pitch*Math.PI/180,4),fov:60}
  }
}
export function above(ring){
  const p=lonLat(centre(ring)).map(v=>v.toFixed(6)).join('%2C')
  return `https://yandex.com/maps/?l=sat&ll=${p}&z=19`
}
