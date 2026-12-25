import type * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'

/** One streamed group of meshes. It loads near the island and costs nothing elsewhere. */
export interface IslandSite {
  name:string
  points:Point[]
  margin:number
  draw:(w:World,s:Site,out:T.Group)=>void|Generator<void>
}
