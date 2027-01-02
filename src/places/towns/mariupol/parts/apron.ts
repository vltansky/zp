import * as T from 'three'
import type {World} from '../../../../geography.ts'
import {diffuse} from '../../../../surface.ts'

// The tint turns the stock red blocks pink-grey. The offset keeps the blocks in front of the lawn they follow at a few centimetres.
const blocks=new T.MeshStandardMaterial({map:diffuse[6],color:new T.Color(1,1.55,2.9),roughness:.95,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
const lift=.06,tile=3.2

/** A paved ring on the slope of the ground, between two radii. */
export function apron(w:World,x:number,z:number,inner:number,outer:number){
  const around=72,rings=Math.ceil((outer-inner)/2),position:number[]=[],uv:number[]=[],index:number[]=[]
  for(let k=0;k<=rings;k++)for(let i=0;i<=around;i++){
    const r=inner+(outer-inner)*k/rings,a=2*Math.PI*i/around,px=x+r*Math.cos(a),pz=z+r*Math.sin(a)
    position.push(px,w.ground(px,pz)+lift,pz)
    uv.push(px/tile,pz/tile)
    if(k===rings||i===around)continue
    const p=k*(around+1)+i,q=p+around+1
    index.push(p,q+1,q,p,p+1,q+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,blocks)
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  return mesh
}
