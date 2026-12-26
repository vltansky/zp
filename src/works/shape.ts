import * as T from 'three'
import type {Point} from '../types.ts'

/** Surface patterns the shader of src/works/skyline.ts knows. */
export const finish={steel:0,wall:1,roof:2,concrete:3,stack:4,glow:5,lamp:6} as const
export type Finish=keyof typeof finish

// One indexed mesh for the whole works. Each vertex carries the centre of its
// structure, so a tower changes from street depth to horizon depth as a whole.
// `fine` parts are collected apart: the renderer leaves them out from afar.
export class Shape{
  position:number[]=[]
  normal:number[]=[]
  tint:number[]=[]
  along:number[]=[]
  centre:number[]=[]
  coarse:number[]=[]
  detail:number[]=[]
  fine=false
  middle:Point=[0,0]
  private vertex(x:number,y:number,z:number,n:readonly number[],rgb:number,kind:Finish,s:number,t:number){
    this.position.push(x,y,z)
    this.normal.push(Math.round(n[0]*127),Math.round(n[1]*127),Math.round(n[2]*127),0)
    this.tint.push(rgb>>16&255,rgb>>8&255,rgb&255,finish[kind]*32)
    this.along.push(s,t)
    this.centre.push(...this.middle)
    return this.position.length/3-1
  }
  private face(...i:number[]){
    const out=this.fine?this.detail:this.coarse
    for(let k=2;k<i.length;k++)out.push(i[0],i[k-1],i[k])
  }
  quad(p:readonly (readonly [number,number,number])[],rgb:number,kind:Finish='steel',s=1,t=1){
    const [a,b,c]=p,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1
    const m=n.map(k=>k/l)
    this.face(...p.map(([x,y,z],i)=>this.vertex(x,y,z,m,rgb,kind,i===1||i===2?s:0,i>1?t:0)))
  }
  /** Box between two points: `side` across, `tall` in the third direction. */
  beam(a:readonly [number,number,number],b:readonly [number,number,number],side:number,tall:number,rgb:number,kind:Finish='steel'){
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    const r=Math.abs(d.y)>.99?new T.Vector3(1,0,0):new T.Vector3(-d.z,0,d.x).normalize()
    const up=r.clone().cross(d).normalize()
    if(up.y<0)up.negate()
    const at=(e:readonly number[],i:number,j:number):[number,number,number]=>[
      e[0]+r.x*i*side/2+up.x*j*tall/2,e[1]+r.y*i*side/2+up.y*j*tall/2,e[2]+r.z*i*side/2+up.z*j*tall/2]
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]],len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    for(let k=0;k<4;k++){
      const [i,j]=ring[k],[p,q]=ring[(k+1)%4]
      this.quad([at(a,i,j),at(b,i,j),at(b,p,q),at(a,p,q)],rgb,kind,len,k%2?tall:side)
    }
    if(this.fine)return
    this.quad(ring.map(([i,j])=>at(a,i,j)),rgb,kind)
    this.quad(ring.map(([i,j])=>at(b,i,j)),rgb,kind)
  }
  /** Upright box on a rotated footprint. `u` is the unit vector of its width. */
  box(x:number,z:number,u:Point,width:number,depth:number,low:number,high:number,rgb:number,kind:Finish='steel',top=rgb,lid:Finish=kind==='wall'?'roof':kind){
    const at=(i:number,j:number):Point=>[x+u[0]*i*width/2-u[1]*j*depth/2,z+u[1]*i*width/2+u[0]*j*depth/2]
    this.prism([at(-1,-1),at(1,-1),at(1,1),at(-1,1)],low,high,rgb,kind,top,lid)
  }
  prism(ring:Point[],low:number,high:number,rgb:number,kind:Finish='steel',top=rgb,lid:Finish=kind==='wall'?'roof':kind){
    const contour=ring.map(([x,z])=>new T.Vector2(x,z)),turned=T.ShapeUtils.area(contour)<0
    let s=0
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length],w=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(w<.05)continue
      const k=turned?-1:1,n=[(b[1]-a[1])/w*k,0,-(b[0]-a[0])/w*k]
      this.face(this.vertex(a[0],low,a[1],n,rgb,kind,s,0),this.vertex(b[0],low,b[1],n,rgb,kind,s+w,0),
        this.vertex(b[0],high,b[1],n,rgb,kind,s+w,high-low),this.vertex(a[0],high,a[1],n,rgb,kind,s,high-low))
      s+=w
    }
    const v=ring.map(([x,z])=>this.vertex(x,high,z,[0,1,0],top,lid,x,z))
    for(const t of T.ShapeUtils.triangulateShape(contour,[]))this.face(...t.map(i=>v[i]))
  }
  /** Solid of revolution. The profile lists [radius, height] from the bottom up. */
  lathe(x:number,z:number,ground:number,profile:readonly Point[],sides:number,rgb:number,kind:Finish='steel',cap=true){
    let before:number[]=[]
    for(const [k,[r,y]] of profile.entries()){
      const p=profile[Math.max(0,k-1)],q=profile[Math.min(profile.length-1,k+1)]
      const run=Math.hypot(q[0]-p[0],q[1]-p[1])||1,up=-(q[0]-p[0])/run,out=(q[1]-p[1])/run
      const now=Array.from({length:sides+1},(_,i)=>{
        const t=i/sides*Math.PI*2,c=Math.cos(t),s=Math.sin(t)
        return this.vertex(x+c*r,ground+y,z+s*r,[c*out,up,s*out],rgb,kind,i/sides*2*Math.PI*profile[0][0],y)
      })
      if(k)for(let i=0;i<sides;i++)this.face(before[i],before[i+1],now[i+1],now[i])
      before=now
    }
    if(cap)this.face(...before.slice(0,-1))
  }
  pipe(path:readonly (readonly [number,number,number])[],r:number,sides:number,rgb:number){
    let before:number[]=[],s=0
    for(const [k,p] of path.entries()){
      const a=path[Math.max(0,k-1)],b=path[Math.min(path.length-1,k+1)]
      const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const e=(Math.abs(d.y)>.99?new T.Vector3(1,0,0):new T.Vector3(-d.z,0,d.x)).normalize(),f=e.clone().cross(d)
      if(k)s+=Math.hypot(p[0]-path[k-1][0],p[1]-path[k-1][1],p[2]-path[k-1][2])
      const now=Array.from({length:sides+1},(_,i)=>{
        const t=i/sides*Math.PI*2,n=e.clone().multiplyScalar(Math.cos(t)).addScaledVector(f,Math.sin(t))
        return this.vertex(p[0]+n.x*r,p[1]+n.y*r,p[2]+n.z*r,n.toArray(),rgb,'steel',s,i/sides*6.28*r)
      })
      if(k)for(let i=0;i<sides;i++)this.face(before[i],before[i+1],now[i+1],now[i])
      before=now
    }
  }
  /** `coarse` is how many indices the far view draws. */
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.position),3))
    g.setAttribute('normal',new T.BufferAttribute(new Int8Array(this.normal),4,true))
    g.setAttribute('tint',new T.BufferAttribute(new Uint8Array(this.tint),4,true))
    g.setAttribute('along',new T.BufferAttribute(new Float32Array(this.along),2))
    g.setAttribute('middle',new T.BufferAttribute(new Float32Array(this.centre),2))
    g.setIndex([...this.coarse,...this.detail])
    g.computeBoundingSphere()
    return {geometry:g,coarse:this.coarse.length,total:this.coarse.length+this.detail.length}
  }
}
