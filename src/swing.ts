import {Matrix4,Vector3,type InstancedMesh,type Object3D} from 'three'
import type {Point} from './types.ts'

type Part={mesh:InstancedMesh,index:number,rest:Matrix4}
export type SwingSeat={
  rig:Swing
  rest:Vector3
  x:number;y:number;z:number;yaw:number
  venue?:never
}

// Streamed pages own their rigs. Discarded builds and evicted pages must
// not stay alive through the interaction index.
const rigs=new Set<WeakRef<Swing>>()
const owners=new WeakMap<InstancedMesh,Set<Swing>>()
function mounted(node:Object3D){
  while(node.parent)node=node.parent
  return node.type==='Scene'
}

// Board seats rise in turn, a disc turns about its post.
type Kind='swing'|'board'|'disc'
// Discs left turning by a rider who got off.
const coasting=new Set<Swing>()

export class Swing {
  parts:Part[]=[]
  seats:SwingSeat[]=[]
  pivot:Vector3
  axis:Vector3
  angle=0
  private phase=0
  private amplitude=0
  private transform=new Matrix4()
  private point=new Vector3()
  // Signed angular speed, radians per second.
  private pace=0
  guest?:string
  get velocity(){return this.pace}
  boost(){
    this.pace=Math.sign(this.pace||1)*Math.min(4,Math.abs(this.pace)+1.9)
  }
  // The passenger owns rotation. Observers advance between samples
  // and correct by the shortest arc, including across the wrap point.
  follow(name:string,angle:number,speed:number){
    const delta=angle-this.angle
    this.rotate(Math.atan2(Math.sin(delta),Math.cos(delta))*(this.guest===name?.4:1))
    this.guest=name
    this.pace=speed
    coasting.add(this)
  }
  readonly kind:Kind
  constructor(x:number,y:number,z:number,yaw:number,kind:Kind='swing'){
    this.kind=kind
    this.pivot=new Vector3(x,y,z)
    this.axis=kind==='disc'?new Vector3(0,1,0):new Vector3(Math.cos(yaw),0,Math.sin(yaw))
  }
  seat(x:number,y:number,z:number,yaw:number){
    this.seats.push({rig:this,rest:new Vector3(x,y,z),x,y,z,yaw})
    return this
  }
  // Places on a disc face the post. The angle runs from X towards Z.
  place(angle:number,r:number,y:number,aside=0){
    const c=Math.cos(angle),s=Math.sin(angle),{x,z}=this.pivot
    return this.seat(x+c*r-s*aside,y,z+s*r+c*aside,Math.atan2(-c,s))
  }
  bind(mesh:InstancedMesh,index:number,rest:Matrix4){
    if(!this.parts.length)rigs.add(new WeakRef(this))
    let group=owners.get(mesh)
    if(!group){
      owners.set(mesh,group=new Set())
      // Coalescing would discard the per-instance indices after binding.
      mesh.name='swing'
    }
    group.add(this)
    this.parts.push({mesh,index,rest})
  }
  // Returns how far the rider's view turns with the seat.
  step(dt:number,push:number){
    if(this.kind==='disc'){
      coasting.delete(this)
      // A hand on the rail keeps it turning gently, forward or back.
      return this.turn(dt,push?push*2.1:Math.sign(this.pace||1)*.8,.9)
    }
    if(this.kind==='swing'){
      const seat=this.seats[0]
      // Some seats face the opposite way along the same frame.
      const facing=this.axis.x*Math.cos(seat.yaw)+this.axis.z*Math.sin(seat.yaw)
      const gravity=9.81/(this.pivot.y-seat.rest.y)
      // Signed torque adds energy only along the stroke. Bound speed,
      // leaving the angle free to pass the top in either direction.
      this.pace+=dt*(2*push*facing-gravity*Math.sin(this.angle)-.24*this.pace)
      this.pace=Math.max(-5.8,Math.min(5.8,this.pace))
      this.angle+=dt*this.pace
      this.move()
      return 0
    }
    const target=.21*(.62+.38*Math.min(1,Math.abs(push)))
    // Ease into a periodic stroke from the original rest angle, including
    // the pre-tilted boards. The first push always lifts the lower end.
    const [a,b]=this.seats
    const centre=b?Math.atan2(b.rest.y-a.rest.y,Math.hypot(b.rest.x-a.rest.x,b.rest.z-a.rest.z)):0
    this.phase+=dt*3.4
    this.amplitude+=(target-this.amplitude)*(1-Math.exp(-dt*2))
    this.angle=centre*(1-Math.exp(-this.phase))+this.amplitude*Math.sin(this.phase)
    this.move()
    return 0
  }
  // The seated pose already follows the seat centre. Rotate only its
  // remaining offset, keeping both eyes and hips inside the arc.
  orient(rider:Object3D){
    if(this.kind!=='swing')return
    const seat=this.seats[0]
    this.point.set(seat.x,seat.y,seat.z)
    rider.position.sub(this.point).applyAxisAngle(this.axis,this.angle).add(this.point)
    rider.rotateOnWorldAxis(this.axis,this.angle)
  }
  private turn(dt:number,target:number,grip:number){
    this.pace+=(target-this.pace)*(1-Math.exp(-dt*grip))
    return this.rotate(this.pace*dt)
  }
  private rotate(by:number){
    this.angle=(this.angle+by)%(2*Math.PI)
    for(const seat of this.seats)seat.yaw-=by
    this.move()
    return -by
  }
  // The empty disc runs down. Streaming may drop it before it stops.
  coast(dt:number){
    if(this.guest){
      // A streamed replacement will bind on the next pose packet.
      if(!mounted(this.parts[0].mesh)){coasting.delete(this);return}
      this.rotate(this.pace*dt);this.draw();return
    }
    this.turn(dt,0,.7)
    if(Math.abs(this.pace)<.03||!mounted(this.parts[0].mesh)){this.pace=0;coasting.delete(this)}
    this.draw()
  }
  private move(){
    const m=this.transform.makeRotationAxis(this.axis,this.angle)
    m.setPosition(this.point.copy(this.pivot).applyMatrix4(m).negate().add(this.pivot))
    for(const seat of this.seats){
      const {x,y,z}=this.point.copy(seat.rest).applyMatrix4(m)
      seat.x=x;seat.y=y;seat.z=z
    }
  }
  // Physics substeps update the passenger. Upload just once per drawn frame.
  draw(){
    for(const {mesh,index,rest} of this.parts){
      mesh.setMatrixAt(index,product.multiplyMatrices(this.transform,rest))
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  reset(){
    if(this.kind==='disc'){coasting.add(this);return}
    this.angle=this.phase=this.amplitude=this.pace=0
    this.move()
    this.draw()
  }
}
const product=new Matrix4()

export function coastSwings(dt:number){
  for(const rig of coasting)rig.coast(dt)
}

export function nearbySwing(x:number,y:number,z:number){
  let best:SwingSeat|undefined,d=Infinity
  for(const ref of rigs){
    const rig=ref.deref()
    if(!rig){rigs.delete(ref);continue}
    // The rails of a disc keep the player further from its seats.
    const reach=rig.kind==='disc'?2:1.55
    for(const seat of rig.seats){
      const r=Math.hypot(seat.x-x,seat.z-z)
      if(r<d&&r<reach&&Math.abs(y+.5-seat.y)<.95&&mounted(rig.parts[0].mesh)){best=seat;d=r}
    }
  }
  return best
}

export function swingExit(seat:SwingSeat,from:Point,free:(x:number,z:number)=>boolean){
  // A disc stays where it turned to, a swing hangs back at rest.
  const disc=seat.rig.kind==='disc',{x,z}=disc?seat:seat.rest,{pivot}=seat.rig
  const rim=Math.hypot(x-pivot.x,z-pivot.z)+.7
  const open=(u:number,v:number)=>free(u,v)&&(!disc||Math.hypot(u-pivot.x,v-pivot.z)>rim)
  if(Math.hypot(from[0]-x,from[1]-z)>.65&&open(...from))return from
  for(const r of [1,1.4,1.8])for(let i=0;i<16;i++){
    const a=seat.yaw+i*Math.PI/8,spot:Point=[x+r*Math.sin(a),z-r*Math.cos(a)]
    if(open(...spot))return spot
  }
}

// Check the reported seat against the loaded model, including adjacent
// discs in the same playground. A streamed replacement has new instances.
export function discAt(p:{x:number;y:number;z:number},index:number,angle:number){
  const c=Math.cos(angle),s=Math.sin(angle)
  for(const ref of rigs){
    const rig=ref.deref()
    if(!rig||rig.kind!=='disc')continue
    const seat=rig.seats[index]
    if(!seat||Math.abs(p.y+.5-seat.y)>1)continue
    const {x,z}=rig.pivot,u=seat.rest.x-x,v=seat.rest.z-z
    if(Math.hypot(p.x-x-u*c-v*s,p.z-z-v*c+u*s)<.12&&mounted(rig.parts[0].mesh))return seat
  }
}
