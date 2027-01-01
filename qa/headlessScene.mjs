// Headless World/District/Player builder for Node QA audits that probe collision via Player.
import {loadHeadless} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

export async function createHeadlessScene(cityInput){
  const {city,world,scene,district}=await createHeadlessWorld(cityInput)
  const [{Player},{buildLandmarkObstacles}]=await loadHeadless(()=>Promise.all([
    import('../src/motion.ts'),
    import('../src/landmark-collision.ts'),
  ]))
  const player=new Player(world)
  const landmark=buildLandmarkObstacles(world.city)
  player.obstacle=(x,z,r,_moving,climb)=>district.playerObstacle(x,z,r,climb)||landmark(x,z,r,player.y,climb)
  return {city,world,scene,district,player}
}
