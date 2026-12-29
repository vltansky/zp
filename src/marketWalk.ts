import * as T from 'three'
import {detailFrame,round,dome} from './detailPlay.ts'
import {drawBench} from './benches.ts'
import {lens} from './lampGlow.ts'
import {alleyBeds,alleyLight} from './hardscape.ts'
import {distance,random,type Cell,type World} from './geography.ts'
import type {Point} from './types.ts'
import type {Batch,Blocker} from './street.ts'

const length=Math.hypot(140.14,174.79)
const angle=Math.atan2(-174.79,140.14)
type Plant=(x:number,z:number,h:number,species:number,clearance:number,width:number)=>void

// The twin white globes, timber seats and low stone rims follow the
// 2022 photographs. Only the western cutouts have mapped outlines.
export function marketWalk(w:World,c:Cell,batch:Batch,blocks:Blocker[],lamps:T.Vector3[],lod:number,tree:Plant){
  for(const area of c.areas){
    if(area.id!==2180602)continue
    if(lod<2)bookTable(w,c,batch,lod,blocks)
    const beds=alleyBeds(area)
    for(const [idx,bed] of beds.entries()){
      const n=bed.length
      const x=bed.reduce((s,p)=>s+p[0],0)/n,z=bed.reduce((s,p)=>s+p[1],0)/n
      // The whole rim belongs to its bed's centre, even across a seam.
      if(w.near(x,z)!==c)continue
      const rng=random(idx+2057)
      if(!w.wall(x,z,.9))tree(x,z,6.55+rng()*2.6,[0,2,0,3,1][idx%5],2.07+rng()*.72,4.92+rng()*2.24)
      if(lod===2)continue
      for(const [i,a] of bed.entries()){
        const b=bed[(i+1)%n],run=distance(a,b)
        const parts=lod===0?Math.ceil(run/1.21):1
        const at=(t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
        for(let j=0;j<parts;j++){
          const p=at((j+.008)/parts),q=at((j+.992)/parts)
          batch.rod(p[0],w.height(...p)+.038,p[1],q[0],w.height(...q)+.038,q[1],.147,
            (i+j)%3?0x87827c:0x797674,.173)
        }
      }
      const light=alleyLight(bed,idx,beds.length/2)
      if(light){
        const [u,v]=light
        const {block,shadow}=detailFrame(batch,light,angle,w.height)
        block([0,1.55,0],.108,3.12,.108,0x9c9e9c,0,round)
        block([0,.27,0],.23,.55,.23,0x77777a,0,round)
        block([0,2.88,0],.096,.098,1.33,0x868889)
        for(const side of [-1,1]){
          block([0,3.01,side*.59],.16,.26,.16,0x747574,0,round)
          block([0,3.24,side*.59],.4,.4,.4,0xf6f4ed,0,dome)
          lens(batch,u+side*.59*174.79/length,w.height(u,v)+3.24,v+side*.59*140.14/length,2.05)
        }
        if(!lod)lamps.push(new T.Vector3(u,w.height(u,v)+3.24,v))
        shadow(0,0,1.2)
        blocks.push([u,v,.14])
      }else if(n===4){
        const side=idx<beds.length/2?1:-1
        const p:Point=[x+side*2.92*174.79/length,z+side*2.92*140.14/length]
        drawBench(batch,w,lod,blocks,p,-angle+(side===1?0:Math.PI),w.wall.bind(w),{backrest:false},idx+800)
      }
    }
  }
}

// A rod can rotate about its own axis. Bake the pitch into the two
// panels so the ridge stays parallel to the table after the street yaw.
const canopy=[-1,1].map(s=>new T.BoxGeometry(2.46,.044,Math.hypot(.31,.88)).rotateX(s*Math.atan2(.31,.88)))

// A folding book table is visible in the street report. The pitch
// between two beds is approximate and is not a permanent mapped kiosk.
function bookTable(w:World,c:Cell,batch:Batch,lod:number,blocks:Blocker[]){
  const ux=140.14/length,uz=-174.79/length
  const x=1204.35+177.1*ux+5.38*uz,z=389.57+177.1*uz-5.38*ux
  if(w.near(x,z)!==c||w.wall(x,z,1.1))return
  const start=blocks.length
  batch.beginProp?.('stall',x,w.height(x,z),z)
  try{drawBooks(w,batch,lod,blocks,x,z,ux,uz)}finally{batch.endProp?.(blocks,start)}
}
function drawBooks(w:World,batch:Batch,lod:number,blocks:Blocker[],x:number,z:number,ux:number,uz:number){
  const {block,rod,shadow}=detailFrame(batch,[x,z],angle,w.height)
  const steel=0x606459
  for(const side of [-1,1]){
    for(const s of [-1,1])rod([side*.82,.015,s*.41],[side*.82,.79,-s*.41],.033,steel)
    block([side*1.08,1.04,-.41],.045,2.13,.045,steel)
  }
  block([0,.8,0],2.28,.072,.95,0xb7aa86)
  block([0,.695,-.473],2.28,.24,.027,0xbcb8a8)
  for(const s of [-1,1]){
    rod([-1.21,2.16,s*.88],[1.21,2.16,s*.88],.09,0x215d48)
    block([0,2.315,s*.44],1,1,1,0x237858,0,canopy[s===1?1:0])
    block([0,2.074,s*.88],2.45,.149,.038,0x22624e)
    block([0,2.033,s*.88],2.45,.036,.047,0xb3c9b6)
    blocks.push([x+ux*s*.77,z+uz*s*.77,.56])
  }
  blocks.push([x,z,.55])
  shadow(0,0,3.1,1.83)
  if(lod){
    block([0,.94,0],2.15,.23,.69,0x816c59)
    return
  }
  const covers=[0x804333,0xb6a765,0x4b5f65,0x464241,0x3e6558,0xa8977f]
  const rng=random(689067085)
  for(let i=0;i<8;i++)for(const v of [-.2,.16]){
    const u=(i-3.5)*.267,count=1+Math.floor(6*rng())
    for(let j=0;j<count;j++){
      const t=j*.041+.84
      block([u,t+.016,v],.226,.035,.293,0xcebd98)
      block([u,t+.036,v],.237,.01,.305,covers[Math.floor(rng()*covers.length)])
    }
  }
}
