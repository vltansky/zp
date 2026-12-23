import type * as T from 'three'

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
