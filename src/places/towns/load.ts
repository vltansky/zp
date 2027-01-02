import type {Place} from '../place.ts'
import type {TownId} from '../../towns.ts'
import {wear} from '../../facadeMaterials.ts'
import {withMasonry} from './landmarkWalls.ts'
import {scenes,type Scene} from './scene.ts'

type Index=()=>Promise<[object,object]>
const indexes:Record<TownId,Index>={
  dnipro:()=>Promise.all([import('./dnipro/index.ts'),import('./dnipro/scenery/index.ts')]),
  kharkiv:()=>Promise.all([import('./kharkiv/index.ts'),import('./kharkiv/scenery/index.ts')]),
  kherson:()=>Promise.all([import('./kherson/index.ts'),import('./kherson/scenery/index.ts')]),
  mariupol:()=>Promise.all([import('./mariupol/index.ts'),import('./mariupol/scenery/index.ts')]),
  mykolaiv:()=>Promise.all([import('./mykolaiv/index.ts'),import('./mykolaiv/scenery/index.ts')]),
}

let loaded:Promise<void>|undefined
/** Fetch the landmarks of one town. Must finish before the first street tile is
 * built, or a tile keeps the stock house where a landmark stands. */
export const loadTown=(town:string)=>loaded??=(async()=>{
  const [{register},[places,scenery]]=await Promise.all([import('../registry.ts'),indexes[town as TownId]()])
  register((Object.values(places) as Place[]).map(withMasonry))
  // Home walls were matched to photographs of worn streets. Elsewhere that much reads as dirt.
  wear.value=.4
  scenes.push(...Object.values(scenery) as Scene[])
})()
