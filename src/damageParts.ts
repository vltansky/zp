import * as T from 'three'
import type {Site,Strike} from './streetDamage.ts'
import {mode} from './streetDamage.ts'
import type {MapDetail} from './mapDetail.ts'

type Part={mesh:T.InstancedMesh,i:number,rest?:T.Matrix4,decal:boolean,plank?:number}
export type Prop=Site&{bearing?:number,front?:import('./damageFronts.ts').Front,record?:MapDetail,y:number,parts:Part[],down?:boolean,light?:T.Vector3,panel?:Panel}
export type Panel={record:MapDetail,i:number,n:number}
export const owners=new WeakMap<object,Prop>()
export const pageProps=new WeakMap<T.Group,Prop[]>()
const slots=new WeakMap<T.InstancedMesh,Part[]>()
export const pools=new WeakMap<T.InstancedMesh,{mesh:T.InstancedMesh,slots:number[]}>()
export function bind(prop:Prop,mesh:T.InstancedMesh,i:number,decal:boolean,plank?:number){
  const part={mesh,i,decal,plank}
  prop.parts.push(part)
  let list=slots.get(mesh)
  if(!list)slots.set(mesh,list=[])
  list.push(part)
}
// Coalescing moves the ordinary instances first and overhead wires last.
export function rebind(src:T.InstancedMesh,dst:T.InstancedMesh,from:number,to:number,offset:number){
  const list=slots.get(src)
  if(list)for(const part of list)if(part.i>=from&&part.i<to){
    part.mesh=dst;part.i+=offset-from
  }
}

const transform=new T.Matrix4(),out=new T.Matrix4(),axis=new T.Vector3()
const split=new T.Matrix4(),origin=new T.Matrix4(),zero=new T.Matrix4().makeScale(0,0,0)
export function poseProp(prop:Prop,hit?:Strike,age=0){
  const {kind,x,y,z}=prop
  const phase=hit?mode(kind,hit.power):undefined
  const down=phase==='fall'||phase==='fly'
  prop.down=down
  const dx=Math.sin(hit?.angle??0),dz=-Math.cos(hit?.angle??0)
  const flight=phase==='fly',bench=kind==='bench',low=kind==='hedge'
  const t=Math.min(1,age/(flight?.94:kind==='lamp'?1.15:.65))
  const ease=1-(1-t)**2,bounce=Math.abs(Math.sin(t*2*Math.PI))*(1-t)
  const power=hit?.power??0
  const travel=flight?Math.min(6,.24*power):bench?Math.min(2,.1*power):0
  const broken=phase==='break'
  const turn=broken?(kind==='signal'?.46*ease:0):phase==='shake'?.085*Math.sin(t*13)*(1-t):phase==='bend'?.48*ease:
    low?0:bench&&power<10?.2*bounce:(flight?Math.PI*2:0)*ease+Math.PI*.49*(Math.min(1,t*t*2.2)-bounce*.22)
  const lift=(flight?1.8:bench?.42:.05)*bounce+(down?ease*(bench&&power>=10?.35:flight?.22:kind==='tree'?.25:kind==='billboard'?.16:.055):0)
  origin.makeTranslation(-x,-y,-z)
  transform.makeRotationAxis(axis.set(dz,0,-dx),turn)
  if(low&&down)transform.elements[5]=1-.85*ease
  if(broken&&kind==='shelter'||down&&kind==='stall'){
    const compression=kind==='stall'?.84:.19
    transform.identity()
    transform.elements[5]=1-compression*ease
    transform.elements[4]=dx*.27*ease
    transform.elements[6]=dz*.27*ease
  }
  transform.setPosition(x+dx*travel*ease,y+lift,z+dz*travel*ease).multiply(origin)
  for(const part of prop.parts){
    const {mesh,i}=part
    if(!part.rest){
      if(!hit)continue
      mesh.getMatrixAt(i,part.rest=new T.Matrix4())
    }
    let motion=transform
    const e=part.rest.elements,h=e[13]-y
    if(broken&&kind==='signal'&&mesh.geometry.type==='SphereGeometry'&&h>2.7&&Math.abs(e[5])<.16)motion=zero
    if(broken&&kind==='branch'){
      // Leave the rooted trunk and shake only the crown.
      if(h>2.8)motion=split.makeTranslation(.22*dx*Math.sin(t*15)*(1-t),-.12*ease,.22*dz*Math.sin(t*15)*(1-t))
      else motion=split.identity()
    }
    if(broken&&kind==='kiosk'){
      const a=prop.front?.angle??0
      const depth=(e[14]-z)*Math.cos(a)-(e[12]-x)*Math.sin(a)
      if(mesh.material instanceof T.Material&&mesh.material.transparent&&h<2.3)motion=zero
      else if(depth>(prop.front?.height??0)/2+.14&&h>1.67){
        motion=split.makeTranslation(-Math.sin(a)*.42*ease,-(h-.16)*t*t,Math.cos(a)*.42*ease)
      }else motion=split.identity()
    }
    if(broken&&kind==='shelter'){
      if(h<.08||Math.hypot(e[12]-x,e[14]-z)>3.1)motion=split.identity()
      else if(mesh.geometry.type==='PlaneGeometry'&&h>.6&&h<2)motion=zero
    }
    if(down&&kind==='table'){
      const n=part.plank??-1,side=n<0?0:n%2?1:-1,d=n<0?1.25:n===0?2.1:1.6+n*.2
      const a=side*.68,ux=dx*Math.cos(a)+dz*Math.sin(a),uz=dz*Math.cos(a)-dx*Math.sin(a)
      motion=split.makeRotationAxis(axis.set(uz,0,-ux),ease*(n===0?1.48:1.27))
      motion.setPosition(x+ux*d*ease,y+(n===0?1.03:n<0?.42:.86)*ease+.55*bounce,z+uz*d*ease).multiply(origin)
    }
    // A board and its two bolts share a trajectory. Use its construction
    // index, since material sorting differs between near and distant pages.
    if(bench&&power>=10&&part.plank!==undefined){
      const n=part.plank,side=(n%2?1:-1)*(.18+n*.07),d=travel+.45+.17*n
      const e=part.rest.elements,yaw=Math.atan2(-e[2],e[0])
      const h=n>=5?.61+.111*(n-5):.462
      motion=split.makeRotationY(yaw+side*ease)
      if(n>=5)motion.multiply(out.makeRotationX(-1.39*ease))
      motion.multiply(out.makeRotationY(-yaw))
      motion.setPosition(x+(dx*d+dz*side)*ease,y+h+(.04-h)*ease+bounce*(.7+.08*n),z+(dz*d-dx*side)*ease)
      motion.multiply(out.makeTranslation(-x,-y-h,-z))
    }
    const m=!hit?part.rest:part.decal?down||broken&&kind==='signal'?zero:part.rest:motion===zero?zero:out.multiplyMatrices(motion,part.rest)
    mesh.setMatrixAt(i,m)
    mesh.instanceMatrix.needsUpdate=true
    // Middle-distance pages can be re-packed while a sign is down.
    const pool=pools.get(mesh)
    if(pool){
      pool.mesh.setMatrixAt(pool.slots[i],m)
      pool.mesh.instanceMatrix.needsUpdate=true
    }
    if(!hit)part.rest=undefined
  }
}
