import type * as T from 'three'
import type {Batches,Face} from '../masonry.ts'
import type {Frontage} from '../storefronts.ts'
import type {Staircase} from '../entrances.ts'
import type {Building,Elevation,Point} from '../types.ts'

type Lod=0|1|2
type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void

interface Base {b:Batches; building:Building; elevation:Elevation; lod:Lod; cap:Cap; group:T.Group}
// After generic style: the averaged grade, clockwise ring and roof height
// the generic shell would use. Hooks here still own the whole footprint.
interface Shell extends Base {ring:Point[]; y:number; bottom:number; top:number; roof:number; tint:number}

/** One tapering square tier of a distant silhouette: heights above the averaged
 * grade and half widths at the foot and the head, in metres. */
export interface FarTier {low:number; high:number; foot:number; head:number; tint:number}

// A hook returns true when it drew the building. False falls through to the
// next engine stage exactly as if no place owned the id.
export interface BuildingHooks {
  /** Cut the shared facade and line a drive whose posts and collision belong to an Interior. */
  interiorPassage?:(c:Base)=>import('../passageRows.ts').RowArch|undefined
  /** Surveyed roof finish, including flat caps behind parapets. */
  roofTint?:number
  /** Draw a single named bay of a generic wall, including the door marker.
   * Return false for neighbours. Keep the shared wall and upper floors. */
  storefront?:(f:Face,shop:Frontage,grade:number,seed:number,lod:Lod,near:boolean)=>boolean
  /** Suppress stock upper windows only where a place supplies the complete bay. */
  upperBay?:(edge:number,column:number)=>boolean
  /** Masonry behind a banner: no stock window centred here, w wide, h tall from y. */
  covered?:(x:number,z:number,w:number,y:number,h:number,height:Elevation)=>boolean
  /** Before generic styling. Replaces the footprint at every distance. */
  replace?:(c:Base)=>boolean
  /** After grade and ring are known, before roof caps. */
  shell?:(c:Shell)=>boolean
  /** After the roof cap, before generic facades. */
  facade?:(c:Shell)=>boolean
  /** Silhouette past the streamed streets. Without it the skyline extrudes the
   * footprint, which turns a mast into a slab. */
  far?:readonly FarTier[]
}

/** Collision rectangle in the edge frame: centre along the edge from its midpoint
 * (or the stair centre), outward distance, width along the edge, outward depth. */
export type Solid=readonly [lateral:number,outward:number,width:number,depth:number]
export type Push=(edge:number,stair?:Staircase,solids?:readonly Solid[])=>void

/** Building renderers. Lives in src/places/index.ts. */
export interface Place {
  /** Matches docs/places/<name>.md when the place has notes. */
  name:string
  buildings:Iterable<readonly [id:number,hooks:BuildingHooks]>
}

// Entrance data stays in its own list (src/places/entrances/index.ts) because
// geography -> entrances must load in plain node for qa/gapAudit.mjs. Building
// renderers pull in masonry, which plain node cannot strip.
// Convex footprint. A gable rises from edges 0 and 2 towards the ridge.
export type Shelter={corners:Point[];floor:number;roof:number;slope?:number}
export interface Interior {
  /** Rectangle inside the shell removed from the street surface for a cellar. */
  groundOpening?:{center:Point;u:number;v:number;width:number;depth:number}
  shelters?:Shelter[]
  floor:(x:number,z:number,previous?:number)=>number|undefined
  ceiling:(x:number,z:number,y:number)=>number|undefined
  // Undefined leaves the original building polygon in charge.
  blocked:(x:number,z:number,r:number,level?:number)=>boolean|undefined
}
export interface FootwayPlan {
  road:number
  walls:readonly [entry:number,exit:number]
  half:number
  rise:number
  /** The mapped sidewalk continues beyond both outer walls. */
  clip?:boolean
  bend?:boolean
}
export interface EntrancePlace {
  /** Walk-only passages following a mapped road through a building. */
  footways?:Iterable<readonly [id:number,plan:FootwayPlan]>
  interiors?:Iterable<readonly [id:number,plan:(b:Building,height:Elevation)=>Interior|undefined]>
  name:string
  /** Surveyed stairs. Shared by collision, rendering and terrain masks. */
  stairs?:Iterable<readonly [id:number,stair:Staircase]>
  /** Ids whose last tread meets the local pavement instead of the building datum. */
  toeAligned?:Iterable<number>
  /** Custom collision approaches. Return true to skip the generic stair. */
  approaches?:Iterable<readonly [id:number,(b:Building,push:Push)=>boolean]>
}

// One owner per id. A second claim would silently shadow the first place
// depending on index order, so it fails at module load instead.
export function claim<V>(into:Map<number,V>,id:number,value:V,kind:string,owner:string,owners:Map<string,string>){
  const key=`${kind}:${id}`,prior=owners.get(key)
  if(prior)throw new Error(`place registry: ${kind} ${id} claimed by both ${prior} and ${owner}`)
  owners.set(key,owner)
  into.set(id,value)
}

// Selecting the passage owners lazily keeps the Dumka entrance, which
// reads rows itself, from depending on a partially initialised registry.
export function collectFootways(places:readonly EntrancePlace[]){
  const plans=new Map<number,FootwayPlan>(),owners=new Map<string,string>()
  for(const place of places)for(const [id,plan] of place.footways??[])
    claim(plans,id,plan,'footway',place.name,owners)
  return plans
}
