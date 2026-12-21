import {bathers} from './places/shore/swimmers.ts'
import * as T from 'three'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {edgeLamps,marker,deckAngle,pierY,landingGap,moorings,type Pier} from './quayPlan.ts'
import {agedFinish} from './landingPaint.ts'
import {lens,localLamp} from './lampGlow.ts'
import {concreteMaps} from './tramStreet.ts'

const cube=new T.BoxGeometry()
const round=new T.CylinderGeometry(.5,.5,1,32)
const hoop=new T.CylinderGeometry(.5,.5,1,36,1,true)
const globe=new T.SphereGeometry(.5,16,10)
const stone=new T.MeshStandardMaterial({...concreteMaps,normalScale:new T.Vector2(.24,.24),roughness:.89})
const paint=agedFinish('band'),base=agedFinish('drum'),door=agedFinish('door')
const enamel=new T.MeshStandardMaterial({roughness:.74,side:T.DoubleSide})
const light=new T.MeshStandardMaterial({roughness:.45,emissive:0x59421d,emissiveIntensity:.47})
const up=new T.Vector3(0,1,0)
const blue=0x3c7293,ice=0xc7c8bf

// The 2013 photograph looks down the long arm toward the striped crown.
// The original perimeter is retained, including both rounded noses.
export function landing(b:Batch,d:Pier,lod:number,lamps:T.Vector3[]){
  const h=pierY(d,0),p=d.p
  if(lod<2)b.group.add(bathers())
  // Paired piles under each crossbeam, inset from the surveyed slab edges.
  function piles(x:number,z:number,angle:number,width:number){
    b.block(x,h-.49,z,width,.32,.53,0x8d887f,-angle)
    for(const sign of [-1,1]){
      const offset=sign*(width/2-.45),a=x+Math.cos(angle)*offset,c=z+Math.sin(angle)*offset
      b.block(a,h-1.58,c,.59,2.08,.59,0x96938a,0,round)
      if(lod<2)b.block(a,h-2.16,c,.62,.31,.62,0x5f6659,0,round)
    }
  }
  for(let i=0;i<12;i++)piles(-871+6.04*i,1416.42+4.87*i,deckAngle+Math.PI/2,5.65)
  for(let i=0;i<6;i++)piles(-824-4.82*i,1388+6.34*i,deckAngle,3.8)
  function fence(a:Point,end:Point){
    const dx=end[0]-a[0],dz=end[1]-a[1],n=Math.hypot(dx,dz)
    const rot=-Math.atan2(dz,dx),c=-dz/n,s=dx/n
    const q=new T.Quaternion().setFromAxisAngle(up,rot)
    const at=(u:number):Point=>[a[0]+dx*u/n+c*.205,a[1]+dz*u/n+s*.205]
    const count=Math.max(1,Math.round(n/5.85))
    for(let i=0;i<count;i++){
      const x0=n*i/count,x1=n*(i+1)/count,len=x1-x0
      const [x,z]=at((x0+x1)*.5)
      for(const y of [.14,.99])b.block(x,h+y,z,len,.096,.128,blue,rot)
      if(lod===2)continue
      const [px,pz]=at(x0)
      if(n>1.2){
        b.stamp(cube,stone,px,h+.565,pz,.38,1.13,.43,q,0xe1e2de)
        b.block(px,h+1.14,pz,.424,.062,.47,0x8f8a79,rot)
        b.shadow(px,h,pz,1.09,.95,rot)
      }
      const bars=Math.max(2,Math.round(len/(lod===0?.113:.24)))
      for(let j=0;j<bars;j++){
        const [u,v]=at(x0+len*(j+.5)/bars)
        b.block(u,h+.55,v,lod===0?.035:.055,.83,.047,(i+j)%6===2?0x315977:blue,rot)
      }
    }
  }
  // The only opening is where the two sides of the approach meet land.
  for(let i=0;i<p.length;i++){
    const a=p[i],end=p[(i+1)%p.length]
    if(!landingGap(a,end))fence(a,end)
    else if(lod<2)b.stamp(cube,stone,a[0]+.04,h+.565,a[1]+.34,.38,1.13,.43,new T.Quaternion().setFromAxisAngle(up,-deckAngle),0xf4f4ef)
  }
  const [x,z]=marker,u=Math.cos(deckAngle),v=Math.sin(deckAngle)
  const q=new T.Quaternion().setFromAxisAngle(up,-deckAngle)
  const point=(a:number,s:number):Point=>[x+u*a-v*s,z+v*a+u*s]
  b.stamp(round,base,x,h+1.27,z,2.59,2.54,2.59,q,0xffffff)
  b.stamp(cube,door,x-u*1.262,h+1.01,z-v*1.262,.119,2.02,.99,q,0xffffff)
  b.block(x,h+2.52,z,2.26,.105,2.18,0xbdbab0,-deckAngle)
  b.shadow(x,h,z,4.66,4.66)
  for(const side of [-1,1]){
    const [a,c]=point(0,side*.52)
    b.block(a,h+6.13,c,.34,7.21,.34,ice,0,round)
    b.block(a,h+10.91,c,.115,.95,.095,ice,-deckAngle)
    b.rod(a,h+11.35,c,a+v*.43*side,h+10.48,c-u*.43*side,.129,ice)
  }
  for(const [height,width,depth,tone] of [
    [9.12,2.49,.48,0x6c94aa],[9.74,1.54,.25,0xe5e4db],[9.965,3.75,.24,0xbfbeb0],
    [10.18,3.73,.36,0xffffff],[10.44,3.68,.21,0xe2ded3]
  ])b.stamp(depth===.48?hoop:round,depth===.36?paint:enamel,x,h+height,z,width,depth,width,q,tone)
  for(const [x,z] of edgeLamps){
    b.block(x,h+1.89,z,.094,3.78,.094,0xb9b3a5,0,round)
    b.block(x,h+.33,z,.23,.66,.23,0x968f7e,0,round)
    b.block(x,h+3.72,z,.23,.12,.23,0x635c52,0,round)
    b.stamp(globe,light,x,h+3.983,z,.51,.51,.51,q,0xe6d6a5)
    b.shadow(x,h,z,.72,.72)
    lamps.push(localLamp(x,h+3.78,z))
    lens(b,x,h+3.983,z,2.46)
  }
  if(lod===2)return
  // The dark mooring heads sit on the river side of the concrete deck.
  for(const [a,c] of moorings){
    b.block(a,h+.047,c,.53,.094,.53,0x383633,0,round)
    b.block(a,h+.21,c,.26,.34,.26,0x282927,0,round)
    b.block(a,h+.39,c,.46,.13,.46,0x292927,0,round)
    b.shadow(a,h,c,.86,.86)
  }
}
