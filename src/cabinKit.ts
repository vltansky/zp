import * as T from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Finish} from './cabinFinish.ts'

// Shapes of a cabin: rounded profiles pulled across the car, padded blocks,
// pipes, frames and air vents. Every size is in metres in the car's frame:
// x to the right, y up, z towards the rear.
export type Point=readonly [number,number]
export type P3=readonly [number,number,number]

// Rounds the corners of a closed outline and splits its long edges, so that
// light traced per vertex has somewhere to land.
function outline(points:readonly Point[],radius:number,step=.05){
  const out:[number,number][]=[],n=points.length
  for(let i=0;i<n;i++){
    const p=points[i],a=points[(i+n-1)%n],b=points[(i+1)%n]
    const la=Math.hypot(a[0]-p[0],a[1]-p[1]),lb=Math.hypot(b[0]-p[0],b[1]-p[1]),r=Math.min(radius,la*.45,lb*.45)
    const from=[p[0]+(a[0]-p[0])/la*r,p[1]+(a[1]-p[1])/la*r],to=[p[0]+(b[0]-p[0])/lb*r,p[1]+(b[1]-p[1])/lb*r]
    for(let k=0;k<=4;k++){
      const t=k/4,u=1-t
      out.push([from[0]*u*u+2*p[0]*u*t+to[0]*t*t,from[1]*u*u+2*p[1]*u*t+to[1]*t*t])
    }
    const m=points[(i+2)%n],lm=Math.hypot(m[0]-b[0],m[1]-b[1]),rb=Math.min(radius,lb*.45,lm*.45)
    const free=lb-r-rb,cuts=Math.floor(free/step)
    for(let k=1;k<=cuts;k++){
      const t=(r+free*k/(cuts+1))/lb
      out.push([p[0]+(b[0]-p[0])*t,p[1]+(b[1]-p[1])*t])
    }
  }
  return out
}

// A closed outline pulled from one x to another with softened ends. The
// outline is [z, y]. `bend` may move each point as it travels.
export function pull(points:readonly Point[],x0:number,x1:number,{radius=.008,edge=.004,step=.06,bend}:{radius?:number;edge?:number;step?:number;bend?:(x:number,y:number,z:number)=>P3}={}){
  const line=outline(points,radius),n=line.length
  let area=0
  for(let i=0;i<n;i++){const [a,b]=line[i],[c,d]=line[(i+1)%n];area+=a*d-c*b}
  const turn=Math.sign(area)||1
  const inward=line.map((p,i)=>{
    const a=line[(i+n-1)%n],b=line[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1
    return [-dy/l*turn,dx/l*turn] as const
  })
  const rings:[number,number][]=[[x0,edge],[x0+edge*.3,edge*.3],[x0+edge,0]]
  const cuts=Math.max(1,Math.round((x1-x0-2*edge)/step))
  for(let k=1;k<cuts;k++)rings.push([x0+edge+(x1-x0-2*edge)*k/cuts,0])
  rings.push([x1-edge,0],[x1-edge*.3,edge*.3],[x1,edge])
  const at=([x,inset]:readonly [number,number],i:number):P3=>{
    const z=line[i][0]+inward[i][0]*inset,y=line[i][1]+inward[i][1]*inset
    return bend?bend(x,y,z):[x,y,z]
  }
  const position:number[]=[]
  const tri=(...v:P3[])=>{for(const p of turn>0?v:[v[0],v[2],v[1]])position.push(...p)}
  for(let r=0;r+1<rings.length;r++)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=at(rings[r],i),b=at(rings[r],j),c=at(rings[r+1],i),d=at(rings[r+1],j)
    tri(a,c,b);tri(b,c,d)
  }
  const caps=T.ShapeUtils.triangulateShape(line.map(p=>new T.Vector2(...p)),[])
  const last=rings.length-1
  for(const [a,b,c] of caps){
    position.push(...at(rings[0],a),...at(rings[0],b),...at(rings[0],c),...at(rings[last],a),...at(rings[last],c),...at(rings[last],b))
  }
  // Earcut keeps the outline's own turn, so both caps may need a flip.
  if(turn<0){
    const start=position.length-caps.length*18
    for(let k=start;k<position.length;k+=9)for(let e=0;e<3;e++)[position[k+3+e],position[k+6+e]]=[position[k+6+e],position[k+3+e]]
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  return closed(toCreasedNormals(g,.75))
}

const flipped=(g:T.BufferGeometry)=>{
  for(const name of ['position','normal']){
    const a=g.attributes[name].array as Float32Array
    for(let i=0;i<a.length;i+=9)for(let e=0;e<3;e++)[a[i+3+e],a[i+6+e]]=[a[i+6+e],a[i+3+e]]
  }
  return g
}
// The same, pulled from front to rear. The outline is [x, y].
export const run=(points:readonly Point[],z0:number,z1:number,options:{radius?:number;edge?:number;step?:number}={})=>
  flipped(pull(points,z0,z1,options).applyMatrix4(new T.Matrix4().set(0,0,1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1)))

// A padded block with exact round edges. `shape` may push the surface about.
// A part with no open side: its far half can be left out, see `faced`.
function closed(g:T.BufferGeometry){g.userData.closed=true;return g}
export function pad(w:number,h:number,d:number,r:number,step=.045,shape?:(p:T.Vector3)=>void){
  r=Math.min(r,w/2.01,h/2.01,d/2.01)
  const part=(l:number)=>Math.max(3,Math.min(16,Math.round(l/step)))
  const g=new T.BoxGeometry(w,h,d,part(w),part(h),part(d)),pos=g.attributes.position,normal=g.attributes.normal
  const p=new T.Vector3(),q=new T.Vector3(),half=new T.Vector3(w/2,h/2,d/2)
  // Two outer rows of each face round the edge, the rest stay flat.
  const settle=(v:number,l:number,n:number)=>{
    const i=Math.round((v/l+.5)*n),k=Math.min(i,n-i)
    return k>=2||n<5?v:Math.sign(v)*(l/2-(k===0?0:r*.62))
  }
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i)
    p.set(settle(p.x,w,part(w)),settle(p.y,h,part(h)),settle(p.z,d,part(d)))
    q.copy(p)
    q.set(T.MathUtils.clamp(p.x,r-half.x,half.x-r),T.MathUtils.clamp(p.y,r-half.y,half.y-r),T.MathUtils.clamp(p.z,r-half.z,half.z-r))
    p.sub(q)
    if(p.lengthSq()>1e-12){p.normalize();normal.setXYZ(i,p.x,p.y,p.z);p.multiplyScalar(r)}
    p.add(q)
    shape?.(p)
    pos.setXYZ(i,p.x,p.y,p.z)
  }
  if(!shape)return closed(g.toNonIndexed())
  g.deleteAttribute('uv')
  return closed(toCreasedNormals(g,1.2))
}
export const box=(w:number,h:number,d:number)=>closed(new T.BoxGeometry(w,h,d).toNonIndexed())

// A smooth sheet from a function of u and v, its face towards the driver.
export function sheetOf(at:(u:number,v:number)=>P3,nu:number,nv:number){
  const g=new T.PlaneGeometry(1,1,nu,nv),pos=g.attributes.position
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,...at(pos.getX(i)+.5,.5-pos.getY(i)))
  g.computeVertexNormals()
  const n=g.attributes.normal,c=new T.Vector3(...at(.5,.5)),sum=new T.Vector3()
  for(let i=0;i<n.count;i++)sum.x+=n.getX(i),sum.y+=n.getY(i),sum.z+=n.getZ(i)
  if(sum.dot(c.negate().add(new T.Vector3(0,1.1,0)))>=0)return g.toNonIndexed()
  for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i))
  // Only the winding is left to turn: flipped() moves both together.
  return flipped(g.toNonIndexed())
}

export function pipe(points:readonly P3[],radius:number,sides=8){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'catmullrom',.5)
  return closed(new T.TubeGeometry(curve,Math.max(6,points.length*5),radius,sides).toNonIndexed())
}
// A round knob or cap that faces the driver, +z.
export const knob=(r:number,depth:number,sides=20,taper=.88)=>
  closed(new T.LatheGeometry([[0,depth],[r*taper*.86,depth],[r*taper,depth*.9],[r,depth*.12],[r,0]].map(([x,y])=>new T.Vector2(x,y)),sides).rotateX(Math.PI/2).toNonIndexed())
export const ring=(r:number,tube:number,sides=8,around=40)=>closed(new T.TorusGeometry(r,tube,sides,around).toNonIndexed())

const rounded=(path:T.Path,w:number,h:number,r:number)=>{
  const x=w/2,y=h/2
  r=Math.min(r,x*.98,y*.98)
  path.moveTo(-x+r,-y).lineTo(x-r,-y).absarc(x-r,-y+r,r,-Math.PI/2,0,false).lineTo(x,y-r).absarc(x-r,y-r,r,0,Math.PI/2,false)
  path.lineTo(-x+r,y).absarc(-x+r,y-r,r,Math.PI/2,Math.PI,false).lineTo(-x,-y+r).absarc(-x+r,-y+r,r,Math.PI,Math.PI*1.5,false)
  return path
}
// A flat frame with a bevelled edge that faces +z, its back on z = 0.
export function frame(w:number,h:number,border:number,depth:number,r=.008){
  const shape=rounded(new T.Shape(),w,h,r) as T.Shape,bevel=Math.min(border*.3,depth*.45,.003)
  shape.holes.push(rounded(new T.Path(),w-2*border,h-2*border,Math.max(.001,r-border*.7)))
  return closed(toCreasedNormals(new T.ExtrudeGeometry(shape,{depth:depth-bevel,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:4}),.6))
}
export function plate(w:number,h:number,depth:number,r=.006){
  const shape=rounded(new T.Shape(),w,h,r) as T.Shape,bevel=Math.min(depth*.45,.003)
  return closed(toCreasedNormals(new T.ExtrudeGeometry(shape,{depth:depth-bevel,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:4}),.6))
}

// The moulded middle of a steering wheel: every point of the outline can be
// seen from the centre, so the skin is a fan of rays with a rounded brim.
// The outline is the right half from top to bottom, in units of 'rim'.
export function star(half:readonly Point[],rim:number,{depth=.02,round=.009,lift=.012,dish=0,soft=2,rays=160}:{depth?:number;round?:number;lift?:number;dish?:number;soft?:number;rays?:number}={}){
  const all=[...half,...[...half].reverse().filter(([x])=>x>1e-6).map(([x,y])=>[-x,y] as const)],n=all.length
  let reach=Array.from({length:rays},(_,k)=>{
    const a=k/rays*Math.PI*2,c=Math.cos(a),s=Math.sin(a)
    let far=0
    for(let i=0;i<n;i++){
      const [x0,y0]=all[i],[x1,y1]=all[(i+1)%n],dx=x1-x0,dy=y1-y0,d=c*dy-s*dx
      if(Math.abs(d)<1e-9)continue
      const t=(x0*dy-y0*dx)/d,u=(x0*s-y0*c)/d
      if(t>0&&u>=-1e-6&&u<=1+1e-6)far=Math.max(far,t)
    }
    return far*rim
  })
  for(let k=0;k<soft;k++)reach=reach.map((r,i)=>(reach[(i+rays-1)%rays]+2*r+reach[(i+1)%rays])/4)
  const inset=[1,.55,.2,0],inner=[0,.3,.6,.85,.95,.985],rows=inner.length+inset.length+1
  const at=(row:number,k:number):P3=>{
    const a=k/rays*Math.PI*2,edge=reach[k%rays],free=edge-round
    let r=edge,low=0
    if(row<inner.length)r=free*inner[row]
    else if(row<rows-1){const e=1-inset[row-inner.length];r=edge-round*(1-e);low=round*(1-Math.sqrt(Math.max(0,1-e*e)))}
    else low=depth
    const q=r/rim
    return [r*Math.cos(a),r*Math.sin(a),lift*(1-q*q)+dish*q*q-low]
  }
  const position:number[]=[]
  for(let k=0;k<rays;k++)for(let row=0;row+1<rows;row++){
    const a=at(row,k),b=at(row+1,k),c=at(row+1,k+1),d=at(row,k+1)
    if(row)position.push(...a,...b,...d)
    position.push(...b,...c,...d)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  const made=toCreasedNormals(g,.9)
  // Its thin slices would break the light line on edges into teeth.
  made.userData.plain=true
  return made
}

export type Placed=readonly [x:number,y:number,z:number,tilt?:number,turn?:number,roll?:number]
const turnBy=new T.Euler(),matrix=new T.Matrix4(),spin=new T.Quaternion(),place=new T.Vector3(),one=new T.Vector3(1,1,1)
const pose=([x,y,z,tilt=0,turn=0,roll=0]:Placed)=>
  matrix.compose(place.set(x,y,z),spin.setFromEuler(turnBy.set(tilt,turn,roll,'YXZ')),one)

export class Kit{
  // The gear stick moves, so it is a mesh of its own about its foot.
  stick?:{kit:Kit;at:P3;knob:P3}
  private parts:{g:T.BufferGeometry;finish:Finish}[]=[]
  add(finish:Finish,g:T.BufferGeometry,at?:Placed){
    if(at)g.applyMatrix4(pose(at))
    this.parts.push({g:g.index?g.toNonIndexed():g,finish})
    return this
  }
  // Left and right copies of a part built on the right-hand side.
  pair(finish:Finish,g:T.BufferGeometry){
    const left=g.clone().scale(-1,1,1)
    return this.add(finish,g).add(finish,flipped(left.index?left.toNonIndexed():left))
  }
  /** Leaves out the faces of closed parts that no eye between two corners can
   *  see: backs of keys and frames, undersides of pads. */
  faced(from:P3,to:P3){
    const eyes=Array.from({length:8},(_,i)=>new T.Vector3(i&1?to[0]:from[0],i&2?to[1]:from[1],i&4?to[2]:from[2]))
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),plane=new T.Plane()
    for(const part of this.parts){
      const {position:p,normal:n}=part.g.attributes
      if(!part.g.userData.closed)continue
      const at:number[]=[],facing:number[]=[]
      for(let i=0;i<p.count;i+=3){
        plane.setFromCoplanarPoints(a.fromBufferAttribute(p,i),b.fromBufferAttribute(p,i+1),c.fromBufferAttribute(p,i+2))
        // A sliver without area has no plane and no pixels either.
        if(!eyes.some(eye=>plane.distanceToPoint(eye)>0))continue
        for(let k=i;k<i+3;k++){at.push(p.getX(k),p.getY(k),p.getZ(k));facing.push(n.getX(k),n.getY(k),n.getZ(k))}
      }
      part.g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(at,3)).setAttribute('normal',new T.Float32BufferAttribute(facing,3))
    }
    return this
  }
  // An air vent: frame, dark throat, louvres. Faces +z before `at`.
  vent(w:number,h:number,slats:number,at:Placed,{frame:rim,slat,upright=true,bars=2}:{frame:Finish;slat:Finish;upright?:boolean;bars?:number}){
    const put=(finish:Finish,g:T.BufferGeometry)=>this.add(finish,g,at)
    put(rim,frame(w,h,.006,.008,.005))
    put([0x050505,.95,0,0],box(w-.008,h-.008,.002).translate(0,0,-.022))
    for(const [a,b,c,d] of [[w-.01,.002,0,h/2-.005],[w-.01,.002,0,.005-h/2],[.002,h-.01,w/2-.005,0],[.002,h-.01,.005-w/2,0]])put(slat,box(a,b,.024).translate(c,d,-.01))
    const l=upright?w:h
    for(let i=1;i<slats;i++){
      const at=(i/slats-.5)*(l-.01)
      put(slat,upright?box(.0022,h-.012,.017).rotateY(.42).translate(at,0,-.009):box(w-.012,.0022,.017).rotateX(-.4).translate(0,at,-.009))
    }
    for(let i=1;i<=bars;i++){
      const at=(i/(bars+1)-.5)*((upright?h:w)-.01)
      put(slat,upright?box(w-.012,.0026,.008).translate(0,at,-.017):box(.003,h-.012,.012).translate(at,0,-.003))
    }
    return this
  }
  // Everything in one mesh. Texture coordinates are metres on the surface.
  // `stand` is the height of a part that is built about its own centre.
  build(stand=0){
    let count=0
    for(const {g} of this.parts)count+=g.attributes.position.count
    const position=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2)
    const color=new Uint16Array(count*4),finish=new Uint8Array(count*4),shade=new Uint8Array(count*4)
    const rgb=new T.Color()
    let k=0
    for(const {g,finish:[hex,rough,metal,grain,cloth=0]} of this.parts){
      const p=g.attributes.position.array,n=g.attributes.normal.array,size=g.attributes.position.count
      position.set(p,k*3);normal.set(n,k*3)
      rgb.setHex(hex)
      for(let i=0;i<size;i+=3){
        // One projection for the whole triangle, along its main direction.
        let ax=0,ay=0,az=0
        for(let c=0;c<3;c++){ax+=n[(i+c)*3];ay+=n[(i+c)*3+1];az+=n[(i+c)*3+2]}
        ax=Math.abs(ax);ay=Math.abs(ay);az=Math.abs(az)
        for(let c=i;c<i+3;c++){
          const x=p[c*3],y=p[c*3+1],z=p[c*3+2],o=k+c,up=n[c*3+1]
          uv[o*2]=ax>ay&&ax>az?z:x;uv[o*2+1]=ay>=ax&&ay>=az?z:y
          color.set([rgb.r*65535,rgb.g*65535,rgb.b*65535,65535],o*4)
          finish.set([rough*255,metal*255,grain*255,Math.max(0,up-.55)*2.2*255*(1-metal)],o*4)
          // Open to the sky by facing and height, until the trace is ready.
          shade.set([255*T.MathUtils.clamp((.18+.24*(up*.5+.5))*T.MathUtils.smoothstep(y+stand,.35,1)+.05,0,1),0,(cloth||(g.userData.plain?.49:0))*255,0],o*4)
        }
      }
      k+=size
    }
    const made=new T.BufferGeometry()
    made.setAttribute('position',new T.BufferAttribute(position,3))
    made.setAttribute('normal',new T.BufferAttribute(normal,3))
    made.setAttribute('uv',new T.BufferAttribute(uv,2))
    made.setAttribute('color',new T.BufferAttribute(color,4,true))
    made.setAttribute('finish',new T.BufferAttribute(finish,4,true))
    made.setAttribute('shade',new T.BufferAttribute(shade,4,true))
    return made
  }
}
