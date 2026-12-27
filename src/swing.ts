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
  readonly balance:boolean
  constructor(x:number,y:number,z:number,yaw:number,balance=false){
    this.balance=balance
    this.pivot=new Vector3(x,y,z)
    this.axis=new Vector3(Math.cos(yaw),0,Math.sin(yaw))
  }
  seat(x:number,y:number,z:number,yaw:number){
    this.seats.push({rig:this,rest:new Vector3(x,y,z),x,y,z,yaw})
    return this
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
  step(dt:number,push:number){
    const target=(this.balance?.21:.65)*(.62+.38*Math.min(1,Math.abs(push)))
    // Ease into a periodic stroke from the original rest angle, including
    // the pre-tilted boards. The first push always lifts the lower end.
    const [a,b]=this.seats
    const centre=b?Math.atan2(b.rest.y-a.rest.y,Math.hypot(b.rest.x-a.rest.x,b.rest.z-a.rest.z)):0
    this.phase+=dt*(this.balance?3.4:2.35)
    this.amplitude+=(target-this.amplitude)*(1-Math.exp(-dt*2))
    this.angle=centre*(1-Math.exp(-this.phase))+this.amplitude*Math.sin(this.phase)
    this.move()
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
    this.angle=this.phase=this.amplitude=0
    this.move()
    this.draw()
  }
}
const product=new Matrix4()

export function nearbySwing(x:number,y:number,z:number){
  let best:SwingSeat|undefined,d=1.55
  for(const ref of rigs){
    const rig=ref.deref()
    if(!rig){rigs.delete(ref);continue}
    for(const seat of rig.seats){
      const r=Math.hypot(seat.x-x,seat.z-z)
      if(r<d&&Math.abs(y+.5-seat.y)<.95&&mounted(rig.parts[0].mesh)){best=seat;d=r}
    }
  }
  return best
}

export function swingExit(seat:SwingSeat,from:Point,free:(x:number,z:number)=>boolean){
  const {x,z}=seat.rest
  if(Math.hypot(from[0]-x,from[1]-z)>.65&&free(...from))return from
  for(const r of [1,1.4,1.8])for(let i=0;i<16;i++){
    const a=seat.yaw+i*Math.PI/8,spot:Point=[x+r*Math.sin(a),z-r*Math.cos(a)]
    if(free(...spot))return spot
  }
}
