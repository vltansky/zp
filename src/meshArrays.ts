import {BufferAttribute,type BufferGeometry} from 'three'

// `new Float32Array(list)` goes through the generic conversion of a JavaScript
// array and costs twice a plain copy.
export function floats(list:readonly number[]){
  const out=new Float32Array(list.length)
  for(let i=0;i<out.length;i++)out[i]=list[i]
  return out
}

// BufferGeometry.computeVertexNormals() for a new indexed mesh, without the
// vector objects. The same operations in the same order, so the same normals.
export function vertexNormals(g:BufferGeometry){
  const p=g.attributes.position.array,index=g.index!.array,n=new Float32Array(p.length)
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
    const bx=p[b],by=p[b+1],bz=p[b+2]
    const cx=p[c]-bx,cy=p[c+1]-by,cz=p[c+2]-bz,ax=p[a]-bx,ay=p[a+1]-by,az=p[a+2]-bz
    const x=cy*az-cz*ay,y=cz*ax-cx*az,z=cx*ay-cy*ax
    const a0=n[a]+x,a1=n[a+1]+y,a2=n[a+2]+z
    const b0=n[b]+x,b1=n[b+1]+y,b2=n[b+2]+z
    const c0=n[c]+x,c1=n[c+1]+y,c2=n[c+2]+z
    n[a]=a0;n[a+1]=a1;n[a+2]=a2
    n[b]=b0;n[b+1]=b1;n[b+2]=b2
    n[c]=c0;n[c+1]=c1;n[c+2]=c2
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],k=1/(Math.sqrt(x*x+y*y+z*z)||1)
    n[i]=x*k;n[i+1]=y*k;n[i+2]=z*k
  }
  g.setAttribute('normal',new BufferAttribute(n,3))
}
