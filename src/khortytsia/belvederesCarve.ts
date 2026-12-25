import * as T from 'three'

// Smooth stone bodies: a signed distance field turned into one mesh with
// naive surface nets. It runs once, a slice per startup step.
export type Field=(x:number,y:number,z:number)=>number
type V=readonly [number,number,number]

export const ball=(c:V,r:V):Field=>{
  const least=Math.min(...r)
  return (x,y,z)=>(Math.hypot((x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2])-1)*least
}
export const limb=(a:V,b:V,r:number,r2=r):Field=>{
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=d[0]**2+d[1]**2+d[2]**2
  return (x,y,z)=>{
    const u=x-a[0],v=y-a[1],w=z-a[2]
    const t=Math.max(0,Math.min(1,(u*d[0]+v*d[1]+w*d[2])/l))
    return Math.hypot(u-d[0]*t,v-d[1]*t,w-d[2]*t)-r-(r2-r)*t
  }
}
/** Blend radius k rounds the joints like a carved block. */
export const blend=(k:number,...parts:Field[]):Field=>(x,y,z)=>{
  let d=parts[0](x,y,z)
  for(let i=1;i<parts.length;i++){
    const e=parts[i](x,y,z),h=Math.max(0,k-Math.abs(d-e))
    d=Math.min(d,e)-h*h/(4*k)
  }
  return d
}
export const cut=(a:Field,b:Field,k=.03):Field=>(x,y,z)=>{
  const d=a(x,y,z),e=-b(x,y,z),h=Math.max(0,k-Math.abs(d-e))
  return Math.max(d,e)+h*h/(4*k)
}

export function* carve(field:Field,lo:V,hi:V,step:number):Generator<void,T.BufferGeometry>{
  const [nx,ny,nz]=lo.map((v,i)=>Math.ceil((hi[i]-v)/step)+1)
  const value=new Float32Array(nx*ny*nz),id=new Int32Array(nx*ny*nz).fill(-1)
  const key=(i:number,j:number,k:number)=>i+nx*(j+ny*k)
  for(let k=0;k<nz;k++){
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)value[key(i,j,k)]=field(lo[0]+i*step,lo[1]+j*step,lo[2]+k*step)
    yield
  }
  const position:number[]=[],normal:number[]=[],uv:number[]=[],index:number[]=[]
  const corner=(i:number,j:number,k:number)=>{
    let inside=0
    for(let c=0;c<8;c++)if(value[key(i+(c&1),j+(c>>1&1),k+(c>>2))]<0)inside++
    return inside%8>0
  }
  for(let k=0;k<nz-1;k++){if(k%2)yield;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    if(!corner(i,j,k))continue
    let n=0,x=0,y=0,z=0
    for(let axis=0;axis<3;axis++)for(let c=0;c<4;c++){
      const p=[0,0,0];p[(axis+1)%3]=c&1;p[(axis+2)%3]=c>>1
      const q=[...p];q[axis]=1
      const a=value[key(i+p[0],j+p[1],k+p[2])],b=value[key(i+q[0],j+q[1],k+q[2])]
      if(a<0===b<0)continue
      p[axis]=a/(a-b)
      x+=p[0];y+=p[1];z+=p[2];n++
    }
    id[key(i,j,k)]=position.length/3
    const u=lo[0]+(i+x/n)*step,v=lo[1]+(j+y/n)*step,w=lo[2]+(k+z/n)*step,e=step*.4
    position.push(u,v,w);uv.push(u+w*.7,v+w*.3)
    const g=new T.Vector3(field(u+e,v,w)-field(u-e,v,w),field(u,v+e,w)-field(u,v-e,w),field(u,v,w+e)-field(u,v,w-e)).normalize()
    normal.push(g.x,g.y,g.z)
  }}
  yield
  const stride=[1,nx,nx*ny]
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++)for(let axis=0;axis<3;axis++){
    const o=key(i,j,k),inner=value[o]<0
    if(inner===value[o+stride[axis]]<0)continue
    const u=stride[(axis+1)%3],v=stride[(axis+2)%3]
    const a=id[o-u-v],b=id[o-v],c=id[o],d=id[o-u]
    if(inner)index.push(a,b,c,a,c,d)
    else index.push(a,c,b,a,d,c)
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(position,3))
  out.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  out.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  out.setIndex(index)
  return out
}
