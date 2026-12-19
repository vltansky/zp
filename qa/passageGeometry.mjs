import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'

// Bundle the index and renderer together, as the worker does. Importing a
// second copy of World would seed a different set of building WeakMaps.
const {World,buildBuildings,buildLandmarkObstacles,Player,poliakPassages,indexPoliakPassage}=await importSource(`
  export {World} from './src/geography.ts'
  export {buildBuildings} from './src/buildings.ts'
  export {buildLandmarkObstacles} from './src/landmark-collision.ts'
  export {Player} from './src/motion.ts'
  export {poliakPassages,indexPoliakPassage} from './src/poliakPassagePlan.ts'`,{name:'qa-passageGeometry'})
const city=JSON.parse(readFileSync('data/city.json','utf8'))
city.details=JSON.parse(readFileSync('data/details.json','utf8'))
const world=new World(city),player=new Player(world)
player.obstacle=buildLandmarkObstacles(world.city)
export {world,player,buildBuildings,poliakPassages,indexPoliakPassage}
