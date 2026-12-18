import type {Site} from './landmarks.ts'
import type {Batch,Blocker} from './street.ts'
import type {World} from './geography.ts'
import type {Seat} from './types.ts'
import * as T from 'three'
import {round,dome} from './detailPlay.ts'
import {lens,localLamp} from './lampGlow.ts'
import {at,beds,railed,gardenTrees,gardenSeats,gardenLamps,gardenUrns,yawU} from './pintaPlan.ts'

type Rect=readonly [number,number,number,number]
const edges=([u0,u1,v0,v1]:Rect):[number,number,number,number][]=>[[u0,v0,u1,v0],[u1,v0,u1,v1],[u1,v1,u0,v1],[u0,v1,u0,v0]]

// Low green railings round the two big lawn beds: posts, a top and a mid
// rail and three pickets per 1.2 m bay, each bay set on its own grade.
const green=0x2f4a36
export function pintaRailings(w:World,s:Site){
  for(const i of railed)for(const [u0,v0,u1,v1] of edges(beds[i])){
    const len=Math.hypot(u1-u0,v1-v0),n=Math.max(1,Math.round(len/1.2))
    const yaw=u0===u1?yawU+Math.PI/2:yawU
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,[x,z]=at(u0+(u1-u0)*t,v0+(v1-v0)*t),y=w.height(x,z),step=len/n
      const [px,pz]=at(u0+(u1-u0)*k/n,v0+(v1-v0)*k/n),py=w.height(px,pz)
      s.put(px,py+.27,pz,.04,.54,.04,green,undefined,undefined,yaw)
      for(const h of [.5,.22])s.put(x,y+h,z,step,.03,.03,green,undefined,undefined,yaw)
      for(const e of [-.25,0,.25])s.put(x+e*Math.cos(yaw)*step,y+.33,z-e*Math.sin(yaw)*step,.022,.36,.022,green,undefined,undefined,yaw)
    }
  }
}

// Concrete kerbs round every bed, plus the garden's trees, benches, lamps and urns.
export function pintaGarden(batch:Batch,w:World,lod:number,blocks:Blocker[],lamps:T.Vector3[],inside:(x:number,z:number)=>boolean,
  bench:(x:number,z:number,a:number,seat?:Seat)=>void,tree:(x:number,z:number,h:number,species:number,clearance?:number)=>void){
  if(!inside(...at(16,14)))return
  for(const [u,v,h,species] of gardenTrees)tree(...at(u,v),h,species,2.6)
  if(lod>=2)return
  for(const bed of beds)for(const [u0,v0,u1,v1] of edges(bed)){
    const len=Math.hypot(u1-u0,v1-v0),n=Math.ceil(len/1.25),yaw=u0===u1?yawU+Math.PI/2:yawU
    for(let k=0;k<n;k++){
      const [x,z]=at(u0+(u1-u0)*(k+.5)/n,v0+(v1-v0)*(k+.5)/n)
      batch.block(x,w.height(x,z)+.04,z,len/n-.02,.16,.12,k%3?0xa8a296:0x989286,yaw)
    }
  }
  for(const [i,[u,v,fu,fv]] of gardenSeats.entries()){
    const [x,z]=at(u,v),[dx,dz]=[fu*.7732-fv*.6342,fu*.6342+fv*.7732]
    bench(x,z,Math.atan2(dx,dz),{backrest:true,bin:i%3===1})
  }
  const near=lod===0,iron=0x2b3332
  for(const [u,v] of gardenLamps){
    const [x,z]=at(u,v),y=w.ground(x,z)
    batch.block(x,y+1.9,z,.1,3.8,.1,iron,0,round)
    batch.block(x,y+.3,z,.22,.6,.22,iron,0,round)
    batch.block(x,y+3.82,z,.2,.12,.2,iron,0,round)
    batch.block(x,y+4.06,z,.42,.42,.42,0xffefd2,0,dome)
    lens(batch,x,y+4.06,z,2.2)
    if(near)lamps.push(localLamp(x,y+4.06,z))
    blocks.push([x,z,.12])
  }
  for(const [u,v] of gardenUrns){
    const [x,z]=at(u,v),y=w.ground(x,z)
    batch.block(x,y+.2,z,.42,.4,.42,0x8d877d,0,round)
    batch.block(x,y+.43,z,.5,.06,.5,0x9c958a,0,round)
    batch.block(x,y+.44,z,.4,.02,.4,0x2a2622,0,round)
    blocks.push([x,z,.27])
  }
}

