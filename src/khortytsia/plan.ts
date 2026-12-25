import type {City,Point} from '../types.ts'

/** Capsule wall between two points; a post repeats its own point. `fence` is
 * the height of a rail that a walker may jump over; without it the wall holds. */
export type Barrier=(a:Point,b:Point,radius:number,fence?:number)=>void
export type Height=(x:number,z:number)=>number
export type Disc=readonly [x:number,z:number,radius:number]

/** Pure data of one group of places on Khortytsia. Collision and the ground
 * mask read it without a renderer, so plan files never import three. */
export interface IslandPlan {
  barriers?:(line:Barrier,city:City)=>void
  /** Discs where no surveyed or inferred tree may stand. */
  clear?:readonly Disc[]
  /** Discs drawn as paving by `paint`, so grass and flowers skip them. */
  paved?:readonly Disc[]
  /** Paint the ground mask in world metres. Skipped unless the page touches a `paved` disc. */
  paint?:(g:CanvasRenderingContext2D)=>void
  /** Walking level of raised floors and stairs, or undefined where the terrain is bare.
   * It runs on every ground query near the island: reject by a box first. */
  floor?:(x:number,z:number,height:Height)=>number|undefined
}
