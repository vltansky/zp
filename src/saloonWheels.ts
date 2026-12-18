import * as T from 'three'

// The 2101 export joins all tyres in one primitive and all rims in another.
// Separate their indices once, keeping the original vertex attributes shared.
export function saloonWheels(car:T.Group,g:T.BufferGeometry,m:T.MeshStandardMaterial){
  const pos=g.getAttribute('position'),index=g.index
  const corners=[[],[],[],[]] as number[][]
  for(let i=0;i<(index?.count??pos.count);i+=3){
    const a=index?index.getX(i):i
    const corner=(pos.getZ(a)>0?2:0)+(pos.getX(a)>0?1:0)
    corners[corner].push(a,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2)
  }
  for(const ids of corners){
    const part=new T.BufferGeometry()
    for(const [key,value] of Object.entries(g.attributes))part.setAttribute(key,value)
    part.setIndex(ids)
    const bounds=new T.Box3(),point=new T.Vector3()
    for(const id of ids)bounds.expandByPoint(point.fromBufferAttribute(pos,id))
    const hub=bounds.getCenter(new T.Vector3())
    const pivot=new T.Group()
    pivot.name='Wheel'
    pivot.position.copy(hub)
    const mesh=new T.Mesh(part,m)
    mesh.position.copy(hub).negate()
    mesh.castShadow=true
    pivot.add(mesh);car.add(pivot)
  }
}
