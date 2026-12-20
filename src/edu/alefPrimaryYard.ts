import {Quaternion} from 'three'
import {shrubs} from '../barriers.ts'
import {primaryAngle,primaryPoint as p,primaryGates,primaryShelters,bedPoint,primaryId} from './alefPrimaryPlan.ts'
import {detailFrame,dome} from '../detailPlay.ts'
import {annualPatch} from '../flowerbeds.ts'
import {size} from '../grid.ts'
import type {World,Cell} from '../geography.ts'
import type {Batch,Blocker} from '../streetBatch.ts'
import type {Point} from '../types.ts'

const upright=new Quaternion()
const paint=0x315c4d,wood=0x926541
function bench(batch:Batch,w:World,point:Point,angle:number,length:number,lod:number,blocks:Blocker[]){
  const {block,ground}=detailFrame(batch,point,angle,w.height)
  for(const u of [-length*.39,length*.39]){
    block([u,.235,0],.074,.58,.38,paint)
    block([u,.54,.215],.067,.78,.059,paint)
    blocks.push([point[0]+u*Math.cos(angle),point[1]+u*Math.sin(angle),.24])
  }
  blocks.push([...point,.25])
  const n=lod===2?1:4
  for(let i=0;i<n;i++)block([0,.48,(i+.5)*.47/n-.235],length,.06,.47/n-.012,wood)
  for(const h of [.69,.851])block([0,h,.193],length,.141,.05,wood)
  for(const u of [-length*.39,length*.39])block([u,ground(u,0),0],.14,.19,.43,0x838273)
}

export function primaryYard(batch:Batch,w:World,cell:Cell,lod:number,blocks:Blocker[]){
  if(cell.i!==6||cell.j<7||cell.j>8)return
  if(!w.approaches.some(a=>a.buildingId===primaryId))return
  // The oval crosses a tile edge. Assign each section by its own centre,
  // not by the school's tile, so streaming never doubles its curb or flowers.
  const owns=([x,z]:Point)=>Math.floor(x/size)===cell.i&&Math.floor(z/size)===cell.j
  for(const [x,z,width,depth] of primaryShelters){
    const centre=p(x,z)
    if(!owns(centre))continue
    const {block,rod,ground}=detailFrame(batch,centre,primaryAngle,w.height)
    const back=z<20?-1:1
    block([0,2.42,0],width+.48,.11,depth+.55,0x798883)
    for(const side of [-1,1]){
      block([0,2.34,side*(depth/2+.13)],width+.36,.15,.101,paint)
      for(const u of [-width/2,width/2]){
        const v=side*depth/2
        rod([u,ground(u,v),v],[u,2.42,v],.098,paint)
        if(!lod)rod([u,1.76,v],[u-Math.sign(u)*.65,2.38,v],.061,paint)
      }
    }
    // Leave a gap under the timber skirt where the ground slopes away.
    for(let i=0;i<6;i++)block([0,.34+i*.169,back*depth/2],width,.151,.092,i%2?0x496e61:0x527966)
    if(!lod)for(let i=-10;i<=10;i++)block([i*width/20,2.49,0],.038,.036,depth+.55,0x919e96)
    for(const side of [-1,1])bench(batch,w,p(x+side*width*.23,z+back*(depth/2-.49)),primaryAngle+(back<0?Math.PI:0),width*.41,lod,blocks)
  }
  for(const [x,z,half] of primaryGates)for(const side of [-1,1]){
    const post=p(x,z+side*half)
    if(!owns(post))continue
    const {block,rod}=detailFrame(batch,post,primaryAngle,w.height)
    block([0,.92,0],.17,1.93,.17,paint)
    block([0,1.91,0],.22,.071,.22,0x8c9984)
    const dir=x<0?1:-1
    for(const h of [.28,1.48])block([dir*.055,h,0],.215,.118,.141,0x555e53)
    if(lod<2)rod([dir*.12,.16,0],[dir*(half-.06),1.6,0],.037,paint)
  }
  for(const [x,z,turn] of [[13,39.1,0],[24.9,30,-1.57],[1.2,30,1.57],[45.5,35,-1.57]]){
    if(owns(p(x,z)))bench(batch,w,p(x,z),primaryAngle+turn,2.23,lod,blocks)
  }
  if(lod===2)return
  for(let i=0;i<48;i++){
    const t=i*Math.PI/24,a=bedPoint(t),b=bedPoint(t+Math.PI/24),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
    if(owns([x,z]))batch.block(x,w.height(x,z)+.054,z,Math.hypot(b[0]-a[0],b[1]-a[1])-.014,.18,.14,
      i%3?0xb8ae98:0xc3bca9,-Math.atan2(b[1]-a[1],b[0]-a[0]))
    for(const scale of [.69,.88]){
      const [u,v]=bedPoint(t,scale)
      if(owns([u,v]))annualPatch(batch,u,w.height(u,v),v,t,.8,scale<.8?0xd9ad54:0xbd5448,!lod)
    }
  }
  for(const [u,v] of [[2,17],[3,17],[4,17],[20,15],[21,15],[22,15],[23,15],[24,15],[25,15],[13,30],[14,30],[12,30]]){
    const [x,z]=p(u,v)
    if(!owns([x,z]))continue
    const y=w.height(x,z)
    batch.stamp(dome,shrubs,x,y+.45,z,1.56,1.28,1.22,upright,u%2?0xb1ba97:0x99ae85)
    if(!lod)batch.stamp(dome,shrubs,x+.26,y+.8,z+.12,1.04,.75+.12*Math.cos(u),.91,upright,0xb8c59c)
  }
  // Faded practice lines fit the open strip between the exercise frames.
  const track=p(35,34)
  if(owns(track)){
    const {ground,stripe}=detailFrame(batch,track,primaryAngle,w.height)
    const line=(x:number,z:number,a:number,b:number)=>stripe([x,ground(x,z)+.024,z],[a,ground(a,b)+.024,b],.071,0xbab59f)
    for(let i=-7;i<7;i++)for(const u of [-1.4,0,1.4])line(u,i,u,i+1)
    for(const v of [-7,7])line(-1.4,v,1.4,v)
    for(let i=0;i<8;i++){
      const v=i*.59-4,r=i%3===1?.59:.295
      line(3-r,v,3+r,v)
      for(const u of [3-r,3+r])line(u,v,u,v+.59)
      if(r>.3)line(3,v,3,v+.59)
      line(3-r,v+.59,3+r,v+.59)
    }
  }
}
