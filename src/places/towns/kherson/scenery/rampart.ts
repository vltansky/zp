import * as T from 'three'
import type {World} from '../../../../geography.ts'
import type {Scene} from '../../scene.ts'
import {fortress,gateDepth,gateWidth} from '../parts/fortress.ts'
import {planBox,spot} from '../parts/paving.ts'

// The earth rampart either side of the gate, 2013-2018: dry grass on a low bank.
// Its outline is not mapped: the length follows the photographs and the paths that go round it.
const grass=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
const back=-gateDepth-7,front=1.5,height=4.8

const ease=(t:number)=>{const q=Math.min(1,Math.max(0,t));return q*q*(3-2*q)}

function bank(w:World,out:T.Group,gate:number,end:number){
  const n=Math.ceil(Math.abs(end-gate)/1.5),rows=14,position:number[]=[],color:number[]=[],index:number[]=[],c=new T.Color()
  const turn=end>gate
  for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
    const x=gate+(end-gate)*i/n,rear=-gateDepth+(back+gateDepth)*ease(Math.abs(x-gate)/9),d=front+(rear-front)*j/rows,[px,pz]=spot(fortress,x,d)
    const rough=Math.sin(x*1.7+d*.9)*.5+Math.sin(x*.53-d*1.9)*.5
    const h=height*ease((front-d)/6)*ease((d-rear)/Math.min(6.5,(front-rear)/2))*ease(Math.abs(end-x)/9)*(1+.035*rough)
    position.push(px-fortress.x,w.ground(px,pz)-.12+h,pz-fortress.z)
    c.set(rough>.1?0x514c3b:0x45452f).multiplyScalar(.94+.08*rough)
    color.push(c.r,c.g,c.b)
  }
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
    const a=i*(rows+1)+j,b=a+1,e=a+rows+1,g=e+1
    index.push(...(turn?[a,e,g,a,g,b]:[a,g,e,a,b,g]))
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,grass)
  mesh.position.set(fortress.x,0,fortress.z)
  mesh.castShadow=mesh.receiveShadow=true
  out.add(mesh)
}

const ends=[-25,66] as const
export const scene:Scene={name:'kherson-rampart',points:ends.flatMap(x=>[front,back].map(d=>[...spot(fortress,x,d)] as [number,number])),margin:4,solids:[
  // The toe of the slope stays open, so nobody stops in front of bare ground.
  planBox('scene/rampart/north',fortress,-20,0,-gateDepth+1,-.5),
  planBox('scene/rampart/north-rear',fortress,-20,-7,back+2,-gateDepth+1),
  planBox('scene/rampart/south',fortress,gateWidth,61,-gateDepth+1,-.5),
  planBox('scene/rampart/south-rear',fortress,gateWidth+7,61,back+2,-gateDepth+1),
],draw(w,_s,out){
  bank(w,out,.05,ends[0])
  bank(w,out,gateWidth-.05,ends[1])
}}
