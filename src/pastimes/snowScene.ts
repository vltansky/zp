import * as T from 'three'
import type {Hit,Snowball} from './snowball.ts'

// Balls in the air, the powder of a hit and the lumps left on walls share one
// instanced mesh: a snowball fight is a single draw call.
const lumps=48,grains=160,balls=24,melts=90
type Anchor=()=>{x:number;y:number;z:number;yaw:number}
type Lump={m:T.Matrix4;born:number;follow?:()=>boolean}
type Grain={x:number;y:number;z:number;vx:number;vy:number;vz:number;size:number;floor:number;left:number}
/** `size` of a ball in the air: larger for a camera far above. */
export function snowScene(size=.043){
  const shape=new T.IcosahedronGeometry(1,2),at=shape.getAttribute('position')
  // Hand-pressed, not turned on a lathe.
  for(let i=0;i<at.count;i++){
    const x=at.getX(i),y=at.getY(i),z=at.getZ(i)
    const k=1+.1*Math.sin(x*5.1+y*3.7)*Math.cos(z*4.3-y*2.9)
    at.setXYZ(i,x*k,y*k,z*k)
  }
  shape.computeVertexNormals()
  const mesh=new T.InstancedMesh(shape,new T.MeshStandardMaterial({color:0xdce4ec,roughness:.95}),lumps+grains+balls)
  mesh.name='snowballs';mesh.count=0
  const bounds=new T.Box3(),round=mesh.boundingSphere=new T.Sphere()
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const left:Lump[]=[],dust:Grain[]=[]
  const m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),n=new T.Vector3(),up=new T.Vector3(0,0,1),spin=new T.Quaternion()
  let time=0
  return {
    mesh,
    get busy(){return left.length+dust.length>0},
    hit(h:Hit,floor:number,anchor?:Anchor){
      const count=h.what==='water'?0:16
      for(let i=0;i<count&&dust.length<grains;i++){
        const a=Math.random()*Math.PI*2,b=.5+Math.random()*1.7
        dust.push({x:h.x+h.nx*.06,y:h.y+h.ny*.05,z:h.z+h.nz*.06,
          vx:Math.sin(a)*b+h.nx*1.3,vy:.4+Math.random()*1.7,vz:Math.cos(a)*b+h.nz*1.3,
          size:.008+Math.random()*.017,floor,left:.5+Math.random()*.6})
      }
      if(anchor){
        const {x,y,z,yaw}=anchor(),dx=h.x-x,dz=h.z-z,dy=h.y-y,mark=new T.Matrix4()
        const body=h.what==='body',fit=body?.215/(Math.hypot(dx,dz)||1):1
        const face=Math.atan2(h.nx,h.nz),axis=new T.Vector3(0,1,0)
        let prevX=x,prevZ=z
        if(left.length>=lumps)left.shift()
        left.push({m:mark,born:time,follow:()=>{
          const target=anchor(),angle=yaw-target.yaw,c=Math.cos(angle),sin=Math.sin(angle)
          if(Math.hypot(target.x-prevX,target.z-prevZ)>4)return false
          prevX=target.x;prevZ=target.z
          p.set(target.x+fit*(c*dx+sin*dz),target.y+dy,target.z+fit*(c*dz-sin*dx))
          q.setFromAxisAngle(axis,face+angle)
          mark.compose(p,q,s.set(.113,.093,body?.078:.118))
          return true
        }})
        return
      }
      if(h.what!=='wall'&&h.what!=='ground')return
      n.set(h.nx,h.ny,h.nz)
      q.setFromUnitVectors(up,n).multiply(spin.setFromAxisAngle(up,Math.random()*6.28))
      const spread=.075+Math.random()*.03
      if(left.length>=lumps)left.shift()
      left.push({m:new T.Matrix4().compose(p.set(h.x,h.y,h.z).addScaledVector(n,h.what==='wall'?.045:.008),q,
        s.set(spread*(1+.3*Math.random()),spread,h.what==='wall'?.022:.03)),born:time})
    },
    frame(dt:number,flying:readonly Pick<Snowball,'x'|'y'|'z'|'age'|'delay'>[]){
      time+=dt
      while(left.length&&time-left[0].born>melts)left.shift()
      let i=0
      bounds.makeEmpty()
      for(let j=left.length-1;j>=0;j--){
        const l=left[j]
        if(l.follow&&(time-l.born>9||!l.follow())){left.splice(j,1);continue}
        mesh.setMatrixAt(i++,l.m);bounds.expandByPoint(p.setFromMatrixPosition(l.m))
      }
      q.identity()
      for(let k=dust.length;k--;){
        const g=dust[k]
        g.left-=dt;g.vy-=9.81*dt
        g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt
        if(g.left<=0||g.y<g.floor){dust[k]=dust.at(-1)!;dust.pop()}
      }
      for(const g of dust){
        mesh.setMatrixAt(i++,m.compose(p.set(g.x,g.y,g.z),q,s.setScalar(g.size)));bounds.expandByPoint(p)
      }
      for(const b of flying)if(b.delay<=0&&i<lumps+grains+balls){
        q.setFromEuler(new T.Euler(b.age*9,b.age*5,0))
        mesh.setMatrixAt(i++,m.compose(p.set(b.x,b.y,b.z),q,s.setScalar(size)));bounds.expandByPoint(p)
      }
      mesh.count=i
      mesh.visible=i>0
      if(!i)return
      mesh.instanceMatrix.needsUpdate=true
      bounds.getBoundingSphere(round).radius+=.2
    }
  }
}
