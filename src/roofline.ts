import {fittedEave} from './roofBounds.ts'
import * as T from 'three'
import {Face,type Batches} from './masonry.ts'
import {hipShape} from './massing.ts'
import {HOME} from './profiles.ts'
import {estimatedFloors,roofWings} from './residential.ts'
import type {Building,Point} from './types.ts'

export function cap(b:Batches,ring:Point[],y:number,tint:number){
  const poly=ring.map(([x,z])=>new T.Vector2(x,z))
  const buf=b.plain, start=buf.positions.length/3
  for(const [x,z] of ring) buf.vertex(x,y,z,tint,0,0)
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(poly,[]))buf.indices.push(start+k,start+j,start+i)
}

export function ridgedRoof(f:Face,y:number,breadth:number,top:number,hip:number,c:number,reverse=c,eave=.31) {
  const l=-eave,r=f.length+eave,b=-breadth-eave,d=eave
  const peak: [number,number,number]=[hip,top,-breadth*.5]
  const far: [number,number,number]=[f.length-hip,top,-breadth*.5]
  f.poly([l,y,d],[r,y,d],far,peak,c)
  f.poly([r,y,b],[l,y,b],peak,far,reverse,.83)
  f.poly([l,y,b],[l,y,d],peak,peak,c,.72)
  f.poly([r,y,d],[r,y,b],far,far,c,.77)
}
export function roofline(b:Batches,building:Building,ring:Point[],top:number,c:number) {
  if(building.id===HOME){
    const p=building.p
    for(const [i,j] of [[4,3],[5,4]]){
      const f=new Face(p[i],p[j],b)
      ridgedRoof(f,top+.04,11.84,top+1.91,5.93,i===5?0xaaa99e:0x938a79,0x645e57)
      for(let k=5;k<f.length-3;k+=i===5?16.96:11.67){
        f.box(k,top+.52,.79,1.65,-3.27,.72,0x9d8572,true)
        f.box(k,top+2.16,.89,.11,-3.2,.84,0x554e47,true)
      }
      const span=f.length+.62
      f.box(f.length/2,top-.094,span,.135,.353,.376,0x423834,true)
      f.box(f.length/2,top+.018,span,.047,.391,.107,0x796d5f,true)
      for(let k=.3;k<f.length;k+=1.23)f.box(k,top-.113,.036,.15,.367,.113,0x534c43)
    }
    return
  }
  if(!building.roof&&building.type==='apartments'&&
    (estimatedFloors(building)===2||ring.length===6&&building.levels===2&&!building.height)){
    // A mapped floor count must not make the same credible paired wings
    // flat. Leave partial and non-orthogonal fits without a guessed roof.
    const wings=roofWings(ring)
    if(ring.length===6&&wings.length!==2)return
    // Validate both wings before writing either to the shared mesh.
    const plans=wings.map(({a,end,depth})=>{
      const face=new Face(a,end,b)
      const eave=fittedEave(ring,face,depth,depth*.47,.31)
      return {face,depth,eave}
    })
    if(plans.some(p=>p.eave===undefined))return 'flat'
    for(const {face,depth,eave} of plans){
      ridgedRoof(face,top+.03,depth,top+2.39,depth*.47,c,0x69625f,eave)
      for(let x=8;x<face.length-5;x+=13.5){
        face.box(x,top,.75,2.57,-depth*.31,.81,0x927761,true)
        face.box(x,top+2.55,.92,.15,-depth*.31+.087,.99,0x504e4c,true)
      }
    }
    return
  }
  const shape=building.roof==='flat'?undefined:hipShape(ring)
  if(!shape)return
  const {i,w,d}=shape
  const hip=building.roof==='gabled'?0:building.roof==='pyramidal'?w*.5:d*.43
  const face=new Face(ring[i],ring[(i+1)%4],b)
  const eave=fittedEave(ring,face,d,hip,.31)
  if(eave===undefined)return 'flat'
  ridgedRoof(face,top+.02,d,top+Math.min(2.48,d*.167),hip,c,c,eave)
}
