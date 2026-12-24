import * as T from 'three'

// Writes one instance colour and says whether the stored value changed.
export function recolor(attribute:T.InstancedBufferAttribute,index:number,{r,g,b}:T.Color){
  const a=attribute.array,i=index*3
  if(a[i]===Math.fround(r)&&a[i+1]===Math.fround(g)&&a[i+2]===Math.fround(b))return false
  a[i]=r;a[i+1]=g;a[i+2]=b
  return true
}

// Three clears the ranges once it uploads them. A range still pending from a
// frame that was never drawn must survive, or its values never reach the GPU.
export function uploadFrom0(attribute:T.BufferAttribute,length:number){
  for(const {start,count} of attribute.updateRanges)length=Math.max(length,start+count)
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,length)
  attribute.needsUpdate=true
}

function doubled(attribute:T.InstancedBufferAttribute){
  const from=attribute.array,to=new (from.constructor as Float32ArrayConstructor)(from.length*2)
  to.set(from)
  const next=new T.InstancedBufferAttribute(to,attribute.itemSize,attribute.normalized,attribute.meshPerAttribute)
  next.setUsage(attribute.usage)
  return next
}

// A traffic pool must hold a whole car park of one part, yet draws a few of
// it. Pools start small and double when a crowded street needs more.
export function growPool(mesh:T.InstancedMesh){
  // Frees the GPU copies of the matrices and colours. Three uploads the new
  // arrays in full with the next draw.
  mesh.dispose()
  mesh.instanceMatrix=doubled(mesh.instanceMatrix)
  if(mesh.instanceColor)mesh.instanceColor=doubled(mesh.instanceColor)
  for(const [name,attribute] of Object.entries(mesh.geometry.attributes)){
    if(attribute instanceof T.InstancedBufferAttribute)mesh.geometry.setAttribute(name,doubled(attribute))
  }
}
