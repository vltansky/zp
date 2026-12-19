import * as T from 'three'
import {carErrors,lodGeometry,lodReady} from './vehicleLod.ts'

type StaticPart={geometry:T.BufferGeometry;lods:[T.BufferGeometry,T.BufferGeometry,T.BufferGeometry];material:T.Material|T.Material[];transform:T.Matrix4;shadow:boolean;paint:boolean}
const parts:StaticPart[]=[]
let lodsPrepared=false

// Freeze local pivots before the driving animation starts. Parked instances
// share only geometry and materials, never wheel transforms or visibility.
export function registerLada(car:T.Group){
  car.updateMatrixWorld(true)
  parts.length=0
  lodsPrepared=false
  const align=new T.Matrix4().makeRotationY(-Math.PI/2)
  car.traverse(o=>{
    if(o instanceof T.Mesh)parts.push({
      geometry:o.geometry,lods:[o.geometry,o.geometry,o.geometry],material:o.material,
      transform:align.clone().multiply(o.matrixWorld),
      shadow:o.castShadow,paint:o.material.name==='CarBody'
    })
  })
  const snapshot=[...parts]
  lodReady.then(()=>{
    if(!snapshot.length||snapshot[0]!==parts[0])return
    for(const p of snapshot){
      p.lods=[p.geometry,lodGeometry(p.geometry,carErrors[1]),lodGeometry(p.geometry,carErrors[2])]
    }
    lodsPrepared=true
  })
}

export const ladaReady=()=>parts.length>0

const poseBuf=new T.Matrix4()
const tintBuf=new T.Color()

function buildLevel(entries:[T.Matrix4,number][],tier:0|1|2){
  const group=new T.Group()
  for(const p of parts){
    const batch=new T.InstancedMesh(p.lods[tier],p.material,entries.length)
    for(const [index,[pose,tint]] of entries.entries()){
      batch.setMatrixAt(index,poseBuf.multiplyMatrices(pose,p.transform))
      if(p.paint)batch.setColorAt(index,tintBuf.setHex(tint))
    }
    // Keep parked-body only on LOD0 so layer audits read world instance matrices once.
    if(p.paint&&tier===0)batch.name="parked-body"
    batch.castShadow=p.shadow;batch.receiveShadow=true
    group.add(batch)
  }
  return group
}

export function parkedLadas(entries:[T.Matrix4,number][]){
  if(!lodsPrepared||!entries.length)return buildLevel(entries,0)
  // Place the LOD pivot at the parked cluster centroid while keeping instance
  // matrices in world space via the opposing level-group offset.
  let cx=0,cy=0,cz=0
  for(const [pose] of entries){cx+=pose.elements[12];cy+=pose.elements[13];cz+=pose.elements[14]}
  cx/=entries.length;cy/=entries.length;cz/=entries.length
  let radius=0
  for(const [pose] of entries){
    radius=Math.max(radius,Math.hypot(pose.elements[12]-cx,pose.elements[13]-cy,pose.elements[14]-cz))
  }
  const lod=new T.LOD()
  lod.position.set(cx,cy,cz)
  const ranges=[0,38+radius,88+radius] as const
  for(const tier of [0,1,2] as const){
    const level=buildLevel(entries,tier)
    level.position.set(-cx,-cy,-cz)
    lod.addLevel(level,ranges[tier],.1)
  }
  return lod
}
