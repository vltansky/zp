import * as T from 'three'

// Writes one instance colour and says whether the stored value changed.
export function recolor(attribute:T.InstancedBufferAttribute,index:number,{r,g,b}:T.Color){
  const a=attribute.array,i=index*3
  if(a[i]===Math.fround(r)&&a[i+1]===Math.fround(g)&&a[i+2]===Math.fround(b))return false
  a[i]=r;a[i+1]=g;a[i+2]=b
  return true
}

// Writes one instance wear value and says whether the stored value changed.
export function rewear(attribute:T.InstancedBufferAttribute,index:number,wear:number){
  const a=attribute.array
  if(a[index]===Math.fround(wear))return false
  a[index]=wear
  return true
}

// Copies a 4x4 matrix directly into the instance buffer without Matrix4.toArray.
export function writeMatrix(attribute:T.InstancedBufferAttribute,index:number,m:T.Matrix4){
  const a=attribute.array,e=m.elements,o=index<<4
  a[o]=e[0];a[o+1]=e[1];a[o+2]=e[2];a[o+3]=e[3]
  a[o+4]=e[4];a[o+5]=e[5];a[o+6]=e[6];a[o+7]=e[7]
  a[o+8]=e[8];a[o+9]=e[9];a[o+10]=e[10];a[o+11]=e[11]
  a[o+12]=e[12];a[o+13]=e[13];a[o+14]=e[14];a[o+15]=e[15]
}

// Writes one instance matrix and says whether any element changed.
export function rematrix(attribute:T.InstancedBufferAttribute,index:number,m:T.Matrix4){
  const a=attribute.array,e=m.elements,o=index<<4
  let changed=false
  for(let k=0;k<16;k++){
    const v=Math.fround(e[k])
    if(a[o+k]!==v){a[o+k]=v;changed=true}
  }
  return changed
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
