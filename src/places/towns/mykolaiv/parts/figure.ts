import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'

type V3=readonly [number,number,number]
export interface Pose{
  /** Coat length from the shoulders down, in parts of the body height. */
  coat:number
  head:'peaked'|'cap'|'hood'|'bare'
  /** Elbow and hand of the left (-x) and right (+x) arm. */
  arms:readonly [readonly [V3,V3],readonly [V3,V3]]
  kneel?:boolean
  cape?:boolean
  beard?:boolean
  /** Turn about the vertical, in radians. */
  turn?:number
}

const limb=new T.CylinderGeometry(.47,.47,1,10),orb=new T.SphereGeometry(.5,14,10)
const disc=new T.CylinderGeometry(.5,.44,1,14)
// Cloth hangs in folds that deepen towards the hem.
const skirt=new T.LatheGeometry([[0,-.5],[.47,-.5],[.42,-.2],[.37,.2],[.34,.38],[.28,.45],[.17,.49],[0,.5]].map(([a,b])=>new T.Vector2(a,b)),36)
{
  const p=skirt.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const k=1+.1*(.5-p.getY(i))*Math.sin(Math.atan2(p.getZ(i),p.getX(i))*9)
    p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k)
  }
  skirt.computeVertexNormals()
}
export const bronze=new T.MeshStandardMaterial({roughness:.5,metalness:.45})

/** A cast figure two units tall, facing local +z, scaled by k. The site frame is already on its feet. */
export function figure(s:Site,x:number,y:number,z:number,k:number,col:number,pose:Pose){
  const turn=pose.turn??0,c0=Math.cos(turn),s0=Math.sin(turn)
  const put=(a:number,b:number,c:number,sx:number,sy:number,sz:number,geo:T.BufferGeometry)=>
    s.put(x+(a*c0+c*s0)*k,y+b*k,z+(c*c0-a*s0)*k,sx*k,sy*k,sz*k,col,geo,undefined,turn)
  const bar=(a:V3,b:V3,d:number)=>s.bar(
    x+(a[0]*c0+a[2]*s0)*k,y+a[1]*k,z+(a[2]*c0-a[0]*s0)*k,x+(b[0]*c0+b[2]*s0)*k,y+b[1]*k,z+(b[2]*c0-b[0]*s0)*k,d*k,col,limb)
  const drop=pose.kneel?.42:0
  if(pose.kneel){
    bar([-.13,.62,0],[-.16,.56,.42],.2)
    bar([-.16,.56,.42],[-.16,.05,.36],.17)
    put(-.16,.56,.42,.21,.21,.21,orb)
    put(-.16,.05,.44,.13,.1,.3,orb)
    bar([.13,.62,0],[.15,.12,.1],.2)
    bar([.15,.1,.1],[.15,.08,-.38],.16)
  }else for(const u of [-.11,.11]){
    bar([u,.95,0],[u*1.15,.5,.03],.2)
    put(u*1.15,.5,.03,.19,.19,.19,orb)
    bar([u*1.15,.5,.03],[u*1.3,.05,0],.16)
  }
  if(!pose.kneel)for(const u of [-.15,.15])put(u,.05,.07,.13,.1,.3,orb)
  const shoulders=1.62-drop,hem=Math.max(shoulders-pose.coat*2,.1)
  put(0,(shoulders+hem)/2-.02,0,pose.cape?.76:.56,shoulders-hem,pose.cape?.56:.42,skirt)
  put(0,1.42-drop,0,.56,.52,.35,orb)
  put(0,1.57-drop,0,.58,.17,.27,orb)
  put(0,1.69-drop,0,.13,.2,.13,disc)
  const y1=1.85-drop
  put(0,y1,.01,.2,.27,.23,orb)
  if(pose.beard)put(0,y1-.11,.08,.16,.2,.13,orb)
  if(pose.head==='hood')put(0,y1+.03,-.03,.3,.33,.29,orb)
  else if(pose.head!=='bare'){
    put(0,y1+.11,0,pose.head==='peaked'?.27:.24,.09,pose.head==='peaked'?.28:.25,disc)
    if(pose.head==='peaked')put(0,y1+.07,.13,.2,.03,.14,orb)
  }
  pose.arms.forEach(([elbow,hand],i)=>{
    bar([(i?1:-1)*.25,1.54-drop,0],elbow,.17)
    bar(elbow,hand,.13)
    put((i?1:-1)*.25,1.53-drop,0,.21,.21,.21,orb)
    put(...elbow,.16,.16,.16,orb)
    put(...hand,.11,.13,.11,orb)
  })
}
