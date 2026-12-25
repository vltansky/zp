import {Face,hash,type Batches,type Vertex} from '../../masonry.ts'
import type {Point} from '../../types.ts'

/** Free-standing shapes in world metres, drawn into the page of a building. */
export class Craft{
  readonly f:Face
  constructor(readonly b:Batches){this.f=new Face([0,0],[1,0],b)}
  /** One quad turned away from `inner`. */
  quad(a:Vertex,b:Vertex,c:Vertex,d:Vertex,col:number,inner:Vertex,shade=1,wood=false){
    const e=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],g=[d[0]-b[0],d[1]-b[1],d[2]-b[2]]
    const n=[e[1]*g[2]-e[2]*g[1],e[2]*g[0]-e[0]*g[2],e[0]*g[1]-e[1]*g[0]]
    let away=0
    for(let i=0;i<3;i++)away+=n[i]*((a[i]+b[i]+c[i]+d[i])/4-inner[i])
    const q=away<0?[d,c,b,a]:[a,b,c,d]
    if(!wood)return this.f.poly(q[0],q[1],q[2],q[3],col,shade)
    const buf=this.b.timber
    for(const p of q){
      const along=Math.abs(e[0])>Math.abs(e[2])?p[0]:p[2]
      this.f.vertex(buf,p,col,along/1.6,Math.abs(n[1])>Math.hypot(n[0],n[2])?(p[0]+p[2]-along)/1.6:p[1]/1.6,shade)
    }
    buf.quad()
  }
  /** A cloth or board seen from both sides. */
  sheet(a:Vertex,b:Vertex,c:Vertex,d:Vertex,col:number,under=.72){
    this.f.poly(a,b,c,d,col);this.f.poly(d,c,b,a,col,under)
  }
  beam(a:Vertex,b:Vertex,width:number,height:number,col:number){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],flat=Math.hypot(dx,dz),l=Math.hypot(flat,dy)
    const s=flat<.01?[1,0,0]:[-dz/flat,0,dx/flat],t=[(dy*s[2]-dz*s[1])/l,(dz*s[0]-dx*s[2])/l,(dx*s[1]-dy*s[0])/l]
    const at=(p:Vertex,i:number,j:number):Vertex=>[0,1,2].map(k=>p[k]+s[k]*i*width/2+t[k]*j*height/2) as Vertex
    const middle:Vertex=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]]
    ring.forEach(([i,j],k)=>{const [m,n]=ring[(k+1)%4];this.quad(at(a,i,j),at(b,i,j),at(b,m,n),at(a,m,n),col,middle)})
    for(const p of [a,b])this.quad(at(p,-1,-1),at(p,1,-1),at(p,1,1),at(p,-1,1),col,middle)
  }
  /** Round spar. Ends stay open, they are too thin to look into. */
  spar(a:Vertex,b:Vertex,r:number,end:number,col:number,n=6){
    const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),k=d.map(v=>v/l)
    const s=Math.abs(k[1])>.9?[1,0,0]:[-k[2],0,k[0]],m=Math.hypot(...s),e=s.map(v=>v/m)
    const t=[k[1]*e[2]-k[2]*e[1],k[2]*e[0]-k[0]*e[2],k[0]*e[1]-k[1]*e[0]]
    const at=(p:Vertex,q:number,i:number):Vertex=>{
      const c=Math.cos(i/n*Math.PI*2)*q,w=Math.sin(i/n*Math.PI*2)*q
      return [p[0]+e[0]*c+t[0]*w,p[1]+e[1]*c+t[1]*w,p[2]+e[2]*c+t[2]*w]
    }
    const middle:Vertex=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]
    for(let i=0;i<n;i++)this.quad(at(a,r,i),at(a,r,i+1),at(b,end,i+1),at(b,end,i),col,middle)
  }
  /** Square sun shade on one post. */
  parasol(x:number,y:number,z:number,half:number,col:number,yaw:number){
    const c=Math.cos(yaw)*half,s=Math.sin(yaw)*half,top:Vertex=[x,y+3.05,z]
    this.spar([x,y,z],[x,y+3,z],.045,.045,0xc9c9c4,4)
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]):Vertex=>[x+i*c-j*s,y+2.3,z+i*s+j*c])
    ring.forEach((p,i)=>{
      const q=ring[(i+1)%4]
      this.sheet(q,p,top,top,col,.8)
      this.sheet([p[0],y+2.08,p[2]],p,q,[q[0],y+2.08,q[2]],col,.8)
    })
  }
  /** Table with two benches along `yaw`. */
  table(x:number,y:number,z:number,yaw:number,col:number,length=1.5){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const at=(u:number,v:number,h:number):Vertex=>[x+u*c-v*s,y+h,z+u*s+v*c]
    this.beam(at(-length/2,0,.74),at(length/2,0,.74),.78,.06,col)
    for(const u of [-.45,.45])this.beam(at(u*length,0,0),at(u*length,0,.72),.5,.08,col)
    for(const v of [-.78,.78]){
      this.beam(at(-length/2,v,.44),at(length/2,v,.44),.3,.06,col)
      for(const u of [-.42,.42])this.beam(at(u*length,v,0),at(u*length,v,.42),.08,.25,col)
    }
  }
}

/** Clusters of vine leaves scattered over a w by h patch of a wall face. */
export function vines(f:Face,x:number,y:number,w:number,h:number,d:number,n:number,size=.55){
  const b=f.batches.ivy
  for(let i=0;i<n;i++){
    const u=x+(hash(i*7+n)-.5)*w,v=y+hash(i*13+n+3)*h,r=size*(.65+.7*hash(i*5+1)),lean=(hash(i+n*3)-.5)*.3
    const tint=[0xadc48c,0x9db37a,0xbccd98][i%3]
    for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])f.vertex(b,[u+r*p,v+r*q,d+lean*p+.1*hash(i+9)],tint,(p+1)/2,(q+1)/2)
    b.quad()
  }
}

/** Wall face with its outside away from the middle of the outline. */
export function outward(a:Point,b:Point,ring:readonly Point[],batches:Batches){
  const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
  const f=new Face(a,b,batches),out=-(x-a[0])*f.v+(z-a[1])*f.u
  return out>0?new Face(b,a,batches):f
}
