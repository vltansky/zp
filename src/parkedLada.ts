import * as T from 'three'

type StaticPart={geometry:T.BufferGeometry;material:T.Material|T.Material[];transform:T.Matrix4;shadow:boolean;paint:boolean}
const parts:StaticPart[]=[]

// Freeze local pivots before the driving animation starts. Parked instances
// share only geometry and materials, never wheel transforms or visibility.
export function registerLada(car:T.Group){
  car.updateMatrixWorld(true)
  parts.length=0
  const align=new T.Matrix4().makeRotationY(-Math.PI/2)
  car.traverse(o=>{
    if(o instanceof T.Mesh)parts.push({
      geometry:o.geometry,material:o.material,transform:align.clone().multiply(o.matrixWorld),
      shadow:o.castShadow,paint:o.material.name==='CarBody'
    })
  })
}

export const ladaReady=()=>parts.length>0

export function parkedLadas(entries:[T.Matrix4,number][]){
  const group=new T.Group()
  for(const p of parts){
    const batch=new T.InstancedMesh(p.geometry,p.material,entries.length)
    for(const [index,[pose,tint]] of entries.entries()){
      batch.setMatrixAt(index,pose.clone().multiply(p.transform))
      if(p.paint)batch.setColorAt(index,new T.Color(tint))
    }
    if(p.paint)batch.name="parked-body"
    batch.castShadow=p.shadow;batch.receiveShadow=true
    group.add(batch)
  }
  return group
}
