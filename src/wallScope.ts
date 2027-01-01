import type {DoorPlan} from './doorPlan.ts'
import type * as T from 'three'
import type {Building,Elevation,Point} from './types.ts'
import type {Front,Institution} from './institutionPlan.ts'
import type {Tower} from './aprilPlan.ts'
import type {CourtArch} from './courtyardArchPlan.ts'
import type {Staircase} from './entrances.ts'
import type {WingSection} from './wingGrade.ts'
import type {RowArch} from './passageRows.ts'
import type {Batches} from './masonry.ts'
import type {Facades} from './wallShade.ts'
import type {BlockWall} from './buildingStyle.ts'

// Everything the per-edge wall pass reads from one building's massing.
// buildBuildings owns massing and roofs; this module owns every wall face.
export interface WallScope {
  storefront?:import('./places/place.ts').BuildingHooks['storefront']
  upperBay?:import('./places/place.ts').BuildingHooks['upperBay']
  covered?:import('./places/place.ts').BuildingHooks['covered']
  academy:boolean
  b:Batches
  wet?: (x:number,z:number)=>boolean
  block:BlockWall|undefined
  blocked:((x:number,z:number,r:number)=>boolean)|undefined
  bottom:number
  brick:boolean
  building:Building
  cinemaYard:boolean
  civic:Institution|undefined
  compact:boolean
  domesticBalconies:boolean
  elevation:Elevation
  estimated:number|undefined
  finish:{wall:number;base:number;brick:boolean}|undefined
  flat:boolean
  front:Front|undefined
  group:T.Group
  grouped:RowArch[]|undefined
  heights:number[]
  heritage:readonly [edge:number,rows:number,rise:number,colour:number,form:'block'|'brick'|'civic'|'stone']|undefined
  home:boolean
  id:number
  levels:number
  lod:0|1|2
  market:boolean
  mat:Batches['paint']
  medvedeva:Staircase|undefined
  openings:Point[]|undefined
  p:Point[]
  plans:DoorPlan|undefined
  plates:object[]
  profile:[number,number,number]|undefined
  publicHall:boolean
  ring:Point[]
  rise:number
  roof:number
  schoolBlock:boolean
  schoolNumber:number|undefined
  shade:Facades|undefined
  shells:WingSection[]
  small:boolean
  stall:boolean
  steel:boolean
  stepped:{ring:Point[];level:number;joints:Map<Point,number>}[]|undefined
  survey:[wall:number,base:number]|undefined
  tiers:{ring:Point[];floors:number;tone:number;party:Map<Point,number>}[]|undefined
  tiled:boolean
  tint:number
  top:number
  tower:Tower|undefined
  tunnel:CourtArch|undefined
  type:string
  wings:Required<WingSection>[]|undefined
  y:number
}
