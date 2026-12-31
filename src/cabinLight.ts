import * as T from 'three'

// Light reaches a cabin only through its glass. The same six openings answer
// two questions: how much sky each vertex sees, traced once when the cabin is
// built, and whether the sun of this minute falls on a pixel, in the shader.
type Line=readonly [y0:number,z0:number,y1:number,z1:number]
export type Openings={
  // Windscreen and rear window: lower and upper edge as height and z, with
  // half of the width at each.
  screen:Line;screenHalf:readonly [number,number]
  rear:Line;rearHalf:readonly [number,number]
  // Side glass: x and height at the belt and under the roof, front and rear
  // edge as z at the belt and under the roof, and the solid post between doors.
  side:readonly [x0:number,y0:number,x1:number,y1:number]
  sideZ:readonly [front0:number,front1:number,rear0:number,rear1:number]
  post:readonly [number,number]
  roof:number
}
type V3=readonly [number,number,number]

// 1 when the ray leaves through glass, 0 when it meets metal. Cabins are close
// to convex, so the first plane on the way is the one it leaves by.
export function leaves(o:Openings,[px,py,pz]:V3,[dx,dy,dz]:V3){
  let best=dy>0?(o.roof-py)/dy:Infinity,open=false
  const across=(line:Line,half:readonly [number,number],front:boolean)=>{
    const [y0,z0,y1,z1]=line,ny=z1-z0,nz=-(y1-y0),speed=dy*ny+dz*nz
    if(front?dz>=0:dz<=0)return
    if(Math.abs(speed)<1e-6)return
    const t=((y0-py)*ny+(z0-pz)*nz)/speed
    if(t<=1e-4||t>=best)return
    const v=(py+dy*t-y0)/(y1-y0),x=px+dx*t
    best=t;open=v>0&&v<1&&Math.abs(x)<half[0]+(half[1]-half[0])*v
  }
  across(o.screen,o.screenHalf,true)
  across(o.rear,o.rearHalf,false)
  if(Math.abs(dx)>1e-6){
    // Tilted side glass, mirrored onto one side.
    const s=Math.sign(dx),[x0,y0,x1,y1]=o.side,lean=(x1-x0)/(y1-y0)
    const t=(x0+(py-y0)*lean-px*s)/(dx*s-dy*lean)
    if(t>1e-4&&t<best){
      const y=py+dy*t,z=pz+dz*t,v=(y-y0)/(y1-y0),[f0,f1,r0,r1]=o.sideZ
      open=v>0&&v<1&&z>f0+(f1-f0)*v&&z<r0+(r1-r0)*v&&(z<o.post[0]||z>o.post[1])
    }
  }
  return open
}

export const cabinSun=(o:Openings)=>({
  cabinSunAt:{value:new T.Vector3(0,1,0)},
  cabinReach:{value:new T.Vector3()},
  cabinScreen:{value:new T.Vector4(...o.screen)},cabinRear:{value:new T.Vector4(...o.rear)},
  cabinHalf:{value:new T.Vector4(...o.screenHalf,...o.rearHalf)},
  cabinSide:{value:new T.Vector4(...o.side)},cabinSideZ:{value:new T.Vector4(...o.sideZ)},
  cabinPost:{value:new T.Vector3(...o.post,o.roof)}
})

// The penumbra widens with the way from the frame of the window, by the
// half degree that the sun spans, and half a centimetre of rubber.
export const sunThroughGlass=`
  uniform vec3 cabinSunAt,cabinPost;
  uniform vec4 cabinScreen,cabinRear,cabinHalf,cabinSide,cabinSideZ;
  float cabinEdge(float inside,float soft){return smoothstep(-soft,soft,inside);}
  void cabinPane(vec3 p,vec3 d,vec4 line,vec2 wide,float spread,inout float best,inout float open){
    vec2 n=vec2(line.w-line.y,line.x-line.z);
    float speed=dot(d.yz,n),t=dot(line.xy-p.yz,n)/(abs(speed)<1e-5?1e-5:speed);
    if(t<=0.||t>=best)return;
    float v=(p.y+d.y*t-line.x)/(line.z-line.x),rise=length(n),soft=.005+spread*t;
    best=t;
    open=cabinEdge(v*rise,soft)*cabinEdge((1.-v)*rise,soft)*cabinEdge(mix(wide.x,wide.y,clamp(v,0.,1.))-abs(p.x+d.x*t),soft);
  }
  // How far the way from p along d leads out through glass, 0..1. 'spread' is
  // the width of the cone in radians: the sun's disc, or a blurred reflection.
  float cabinOpen(vec3 p,vec3 d,float spread){
    float best=d.y>0.?(cabinPost.z-p.y)/d.y:99.,open=0.;
    if(d.z<0.)cabinPane(p,d,cabinScreen,cabinHalf.xy,spread,best,open);
    else cabinPane(p,d,cabinRear,cabinHalf.zw,spread,best,open);
    float s=d.x<0.?-1.:1.,lean=(cabinSide.z-cabinSide.x)/(cabinSide.w-cabinSide.y);
    float t=(cabinSide.x+(p.y-cabinSide.y)*lean-p.x*s)/max(1e-5,d.x*s-d.y*lean);
    if(t>0.&&t<best){
      float y=p.y+d.y*t,z=p.z+d.z*t,v=(y-cabinSide.y)/(cabinSide.w-cabinSide.y),soft=.005+spread*t;
      open=cabinEdge(y-cabinSide.y,soft)*cabinEdge(cabinSide.w-y,soft)
        *cabinEdge(z-mix(cabinSideZ.x,cabinSideZ.y,v),soft)*cabinEdge(mix(cabinSideZ.z,cabinSideZ.w,v)-z,soft)
        *max(cabinEdge(cabinPost.x-z,soft),cabinEdge(z-cabinPost.y,soft));
    }
    return open;
  }
  float cabinSunlight(vec3 p){return cabinOpen(p,cabinSunAt,.006);}`

const cell=.028,rays=40
// Cosine-weighted directions about +Z.
const pattern=Array.from({length:rays},(_,i)=>{
  let bits=i,radical=0,f=.5
  while(bits){radical+=(bits&1)*f;bits>>=1;f/=2}
  const r=Math.sqrt((i+.5)/rays),a=2*Math.PI*radical
  return [r*Math.cos(a),r*Math.sin(a),Math.sqrt(1-r*r)] as const
})

// How much daylight reaches each vertex, 0..1: rays that pass the furniture
// and leave through glass bring sky or street, the rest a little bounce.
// Runs in slices, since a cabin has tens of thousands of vertices.
export function shadeCabin(o:Openings,parts:readonly {position:ArrayLike<number>;normal:ArrayLike<number>;out:Uint8Array;stride:number;solid:boolean}[]){
  const min=[-.95,.1,-1.4],n=[70,52,130],cells=new Uint8Array(n[0]*n[1]*n[2])
  const key=(x:number,y:number,z:number)=>{
    const i=Math.floor((x-min[0])/cell),j=Math.floor((y-min[1])/cell),k=Math.floor((z-min[2])/cell)
    return i<0||j<0||k<0||i>=n[0]||j>=n[1]||k>=n[2]?-1:i+n[0]*(j+n[1]*k)
  }
  const seen=new Map<string,number>()
  let part=0,at=0,filled=false
  function fill(){
    for(const {position:p,solid} of parts){
      if(!solid)continue
      for(let t=0;t<p.length;t+=9){
        const edge=Math.max(...[0,3,6].map(a=>{const b=(a+3)%9;return Math.hypot(p[t+a]-p[t+b],p[t+a+1]-p[t+b+1],p[t+a+2]-p[t+b+2])}))
        const steps=Math.min(80,Math.ceil(edge/(cell*.7)))
        for(let i=0;i<=steps;i++)for(let j=0;j<=steps-i;j++){
          const u=i/steps,v=j/steps,w=1-u-v
          const k=key(p[t]*w+p[t+3]*u+p[t+6]*v,p[t+1]*w+p[t+4]*u+p[t+7]*v,p[t+2]*w+p[t+5]*u+p[t+8]*v)
          if(k>=0)cells[k]=1
        }
      }
    }
  }
  function trace(x:number,y:number,z:number,nx:number,ny:number,nz:number){
    const sx=Math.abs(nx)<.9?1:0,sy=1-sx
    let tx=sy*nz,ty=-sx*nz,tz=sx*ny-sy*nx
    const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l
    const bx=ny*tz-nz*ty,by=nz*tx-nx*tz,bz=nx*ty-ny*tx
    const ox=x+nx*cell*1.5,oy=y+ny*cell*1.5,oz=z+nz*cell*1.5
    let sum=0
    for(const [u,v,w] of pattern){
      const dx=tx*u+bx*v+nx*w,dy=ty*u+by*v+ny*w,dz=tz*u+bz*v+nz*w
      let hit=0
      for(let t=0;t<2;t+=cell*.9){
        const k=key(ox+dx*t,oy+dy*t,oz+dz*t)
        if(k<0)break
        if(cells[k]){hit=t+cell;break}
      }
      // A near wall is in its own shade, a far one is lit like the cabin.
      if(hit)sum+=.16*Math.min(1,hit/.35)
      else sum+=leaves(o,[ox,oy,oz],[dx,dy,dz])?dy>-.05?1:.5:.16
    }
    return sum/rays
  }
  // True once every vertex is done.
  return (milliseconds:number)=>{
    const end=performance.now()+milliseconds
    if(!filled){fill();filled=true;return false}
    while(part<parts.length){
      const {position:p,normal:q,out,stride}=parts[part]
      for(;at<p.length/3;at++){
        const x=p[at*3],y=p[at*3+1],z=p[at*3+2],a=q[at*3],b=q[at*3+1],c=q[at*3+2]
        const id=Math.round(x*200)+','+Math.round(y*200)+','+Math.round(z*200)+','+Math.round(a*4)+','+Math.round(b*4)+','+Math.round(c*4)
        let value=seen.get(id)
        if(value===undefined)seen.set(id,value=Math.round(255*Math.min(1,trace(x,y,z,a,b,c)*1.15)))
        out[at*stride+1]=value
        if((at&31)===31&&performance.now()>end){at++;return false}
      }
      part++;at=0
    }
    return true
  }
}
