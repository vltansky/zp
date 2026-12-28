import * as T from 'three'

// Only individually drawn façades can change layouts independently. The
// skyline batch and the overhead map consume matching, unpacked attributes.
export function compactFacade(g:T.BufferGeometry){
  const n=g.attributes.normal
  if(n instanceof T.BufferAttribute&&n.itemSize===3&&n.array instanceof Float32Array){
    // Pad to a four-byte vertex stride. The shader reads the first three
    // signed components and normalizes after interpolation.
    const a=n.array,out=new Int8Array(n.count*4)
    for(let i=0,j=0;i<a.length;i+=3,j+=4){
      out[j]=Math.round(127*a[i])
      out[j+1]=Math.round(127*a[i+1])
      out[j+2]=Math.round(127*a[i+2])
    }
    g.setAttribute('normal',new T.BufferAttribute(out,4,true))
  }
  // Keep linear RGB in its native format. Only atlas coordinates always
  // fit an unsigned unit range and a four-byte stride.
  const uv=g.attributes.uv1
  if(!(uv instanceof T.BufferAttribute)||uv.itemSize!==2||!(uv.array instanceof Float32Array))return
  const a=uv.array,out=new Uint16Array(a.length)
  for(let i=0;i<a.length;i++){
    if(!(a[i]>=0&&a[i]<=1))return
    out[i]=Math.round(65535*a[i])
  }
  g.setAttribute('uv1',new T.BufferAttribute(out,2,true))
}
