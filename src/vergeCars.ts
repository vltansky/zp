import {busRoads} from './busNetwork.ts'
import {inCrossing} from './crossings.ts'
import {footPaths} from './footPaths.ts'
import {distance,inArea,isDrive,isRail,nearest,size,type Cell,type World} from './geography.ts'
import {nearStem} from './stemClearance.ts'
import type {Point} from './types.ts'

// Cars pulled off narrow yard lanes and side streets, wheels on the verge, and
// the rows beside two squares. Only the festival row and the fact that the
// fountains' lot stood fuller follow the August 2016 panoramas. Which verge has
// cars, and every exact spot, is estimated. See docs/car-parked.md.
export interface VergeCar {x:number;z:number;yaw:number;seed:number}

const hash=(a:number,b:number)=>{
  let h=Math.imul(a^Math.imul(b+0x51,0x9e3779b1),0x85ebca6b)
  h=Math.imul(h^h>>>13,0xc2b2ae35)
  return ((h^h>>>16)>>>0)/4294967296
}
const lanes=new Set(['service','residential','living_street','unclassified'])
const reserved=new Set(['pitch','sand','playground','water','parking','flowerbed','pedestrian','square'])

// Stations along a line, in car widths. Gaps are left out.
const rows:readonly {from:Point;to:Point;step:number;yaw:number;taken:readonly number[]}[]=[
  // Площа Фестивальна: nose to the paving in front of the administration.
  {from:[2263.4,1257.7],to:[2198.6,1204.2],step:2.8,yaw:.8812,taken:[3,4,6,7,8,11,12,13,14,15,16,17,18,19,22,23,24,25,26,28,29]},
  // Between the fountains and the Дніпроспецсталь palace. The mapped lot
  // (way 804240755) draws half of its stations.
  {from:[421.41,-31.5],to:[360.9,43.75],step:2.8465,yaw:5.60584,taken:[1,2,3,6,8,9,12,15,16,19,21,22,25,26,29,30]}]

function planted(c:Cell){return c.treeRows?.flatMap(r=>r.stems)??[]}

function open(w:World,x:number,z:number,yaw:number,pad:number){
  const dx=Math.cos(yaw),dz=-Math.sin(yaw),c=w.near(x,z)
  if([-1.4,0,1.4].some(k=>w.wall(x+dx*k,z+dz*k,pad)||w.wet(x+dx*k,z+dz*k)))return false
  if(Math.abs(w.height(x+dx*2,z+dz*2)-w.height(x-dx*2,z-dz*2))>.5||
    Math.abs(w.height(x+dz,z-dx)-w.height(x-dz,z+dx))>.3)return false
  const apart=(a:Point,b:Point)=>Math.min(...[-1.6,0,1.6].map(k=>{
    const p:Point=[x+dx*k,z+dz*k]
    return distance(p,nearest(...p,a,b))
  }))
  if(c.edges.some(e=>!e.r.bridge&&apart(e.a,e.b)<e.r.w/2+(isDrive(e.r)?.98:isRail(e.r)?2.4:1.1)))return false
  if(c.walks.some(d=>d.to&&apart(d.p,d.to)<2.1))return false
  if(c.crossings.some(k=>inCrossing(k,x,z,4.2)))return false
  if(c.items.some(i=>i.type!=='shop'&&distance(i.p,[x,z])<3.2))return false
  if(c.covers.some(d=>d.p.some(p=>distance(p,[x,z])<(d.kind==='bus_stop'?8.5:4.2))))return false
  if(c.details.some(d=>d.p.some((p,i)=>apart(p,d.p[Math.min(i+1,d.p.length-1)])<1.5)))return false
  if(w.city.places.some(p=>distance([x,z],nearest(x,z,p.p,p.target))<5.3))return false
  if(planted(c).some(p=>apart([p[0],p[1]],[p[0],p[1]])<1.3))return false
  return ![-1.6,0,1.6].some(k=>nearStem(w,x+dx*k,z+dz*k,1.3))
}

export function* vergeCars(w:World,c:Cell):Generator<void,VergeCar[]>{
  const out:VergeCar[]=[]
  const mine=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  for(const [n,row] of rows.entries()){
    const len=distance(row.from,row.to)
    for(const k of row.taken){
      const t=k*row.step/len,x=row.from[0]+(row.to[0]-row.from[0])*t,z=row.from[1]+(row.to[1]-row.from[1])*t
      if(!mine(x,z)||!open(w,x,z,row.yaw,.95))continue
      const seed=hash(n*131+k,7)
      out.push({x,z,yaw:row.yaw+(seed<.3?Math.PI:0)+(hash(k,n+3)-.5)*.05,seed})
    }
  }
  // Few houses of a town have their floors mapped, and its people park along
  // the old two and three storey streets as well.
  const town=!!w.city.town,floors=town?1:3,runs=town?.72:.55
  for(const e of c.edges){
    const {a,b,len,r,start}=e
    if(!lanes.has(r.type)||r.bridge||r.w<3||r.w>=6.9||busRoads.has(r.id)||e.total<34)continue
    yield
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,yaw=-Math.atan2(dz,dx)
    const from=Math.max(start+3.4,11),to=Math.min(start+len-3.4,e.total-11)
    // Stations count from the start of the way, so a page seam moves nothing.
    for(let n=Math.ceil(from/6);n*6<=to;n++){
      const run=Math.floor(n/4),side=hash(r.id,run*3+1)<.5?-1:1
      if(hash(r.id,run*3)>runs||hash(r.id,n*7+2)>.72)continue
      const seed=hash(r.id,n*11+5),d=n*6-start+(seed-.5)*.7,off=side*(r.w/2+1.12+hash(r.id,n*13)*.22)
      const x=a[0]+dx*d-dz*off,z=a[1]+dz*d+dx*off
      if(!mine(x,z))continue
      // People park where they live: beside blocks of flats.
      if(!w.near(x,z).buildings.some(o=>(o.levels??(town?2:0))>floors&&o.p.some(p=>distance(p,[x,z])<46)))continue
      const angle=yaw+(hash(r.id,n*17)-.5)*.09
      if(!open(w,x,z,angle,1.1))continue
      if(c.areas.some(o=>reserved.has(o.type)&&[-2,0,2].some(k=>inArea(x+dx*k,z+dz*k,o))))continue
      yield
      if(footPaths(w,[x,z],8).some(p=>[-1.6,0,1.6].some(k=>{
        const q:Point=[x+dx*k,z+dz*k]
        return distance(q,nearest(...q,p.a,p.b))<p.r.w/2+1.2
      })))continue
      out.push({x,z,yaw:angle+(seed<.4?Math.PI:0),seed})
    }
  }
  return out
}
