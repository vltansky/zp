import type * as T from 'three'
import type {Site} from '../../landmarks.ts'
import type {World} from '../../geography.ts'
import type {Point} from '../../types.ts'

/** A monument, a fountain or a bridge of a town: everything that is not a mapped building. */
export interface Scene {
  name:string
  /** The ground it stands on, in world metres. The camera's distance to these points decides when to build it. */
  points:Point[]
  margin:number
  /** Mapped fountain nodes this scene draws itself. The stock fountain stays away from them. */
  fountains?:readonly Point[]
  draw:(w:World,s:Site,out:T.Group)=>void|Generator<void>
}

// Filled by load.ts before the world exists, and empty at home.
export const scenes:Scene[]=[]
/** Map coordinates are rounded to centimetres, so half a metre tells two fountains apart. */
export const ownsFountain=(p:Point)=>scenes.some(s=>s.fountains?.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.5))
