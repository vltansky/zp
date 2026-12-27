import * as T from 'three'
import type {Site,Strike} from './streetDamage.ts'
import {mode} from './streetDamage.ts'
import type {MapDetail} from './mapDetail.ts'

type Part={mesh:T.InstancedMesh,i:number,rest?:T.Matrix4,decal:boolean,plank?:number}
export type Prop=Site&{y:number,parts:Part[],down?:boolean,light?:T.Vector3,panel?:Panel}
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
  const turn=phase==='shake'?.085*Math.sin(t*13)*(1-t):phase==='bend'?.48*ease:
    low?0:bench&&power<10?.2*bounce:(flight?Math.PI*2:0)*ease+Math.PI*.49*(Math.min(1,t*t*2.2)-bounce*.22)
  const lift=(flight?1.8:bench?.42:.05)*bounce+(down?ease*(bench&&power>=10?.35:flight?.22:kind==='tree'?.25:.055):0)
  origin.makeTranslation(-x,-y,-z)
  transform.makeRotationAxis(axis.set(dz,0,-dx),turn)
  if(low&&down)transform.elements[5]=1-.85*ease
  transform.setPosition(x+dx*travel*ease,y+lift,z+dz*travel*ease).multiply(origin)
  for(const part of prop.parts){
    const {mesh,i}=part
    if(!part.rest){
      if(!hit)continue
      mesh.getMatrixAt(i,part.rest=new T.Matrix4())
    }
    let motion=transform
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
    const m=!hit?part.rest:part.decal?down?zero:part.rest:out.multiplyMatrices(motion,part.rest)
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
