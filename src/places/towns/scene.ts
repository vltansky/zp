import type * as T from 'three'
import type {Site} from '../../landmarks.ts'
import type {World} from '../../geography.ts'
import type {Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

/** A monument, a fountain or a bridge of a town: everything that is not a mapped building. */
export interface Scene {
  name:string
  /** The ground it stands on, in world metres. The camera's distance to these points decides when to build it. */
  points:Point[]
  margin:number
  /** Mapped fountain nodes this scene draws itself. The stock fountain stays away from them. */
  fountains?:readonly Point[]
  /** What stops people and cars. The drawing itself has no collision. */
  solids?:readonly MapDetail[]
  draw:(w:World,s:Site,out:T.Group)=>void|Generator<void>
}

// Filled by load.ts before the world exists, and empty at home.
export const scenes:Scene[]=[]
/** Map coordinates are rounded to centimetres, so half a metre tells two fountains apart. */
export const ownsFountain=(p:Point)=>scenes.some(s=>s.fountains?.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.5))

/** A solid box of a scene. Its width runs along (u,v) in x and z. */
export const solidBox=(id:string,p:Point,width:number,depth:number,u=1,v=0):MapDetail=>({id,kind:'kiosk',p:[p],size:{width,depth},angle:Math.atan2(v,u)})
/** A round plinth or basin: six crossed boxes make a twelve-sided prism inside the circle. */
export const solidRound=(id:string,p:Point,radius:number)=>Array.from({length:6},(_,k)=>{
  const a=k*Math.PI/6,half=Math.PI/12
  return solidBox(`${id}/${k}`,p,2*radius*Math.cos(half),2*radius*Math.sin(half),Math.cos(a),Math.sin(a))
})
