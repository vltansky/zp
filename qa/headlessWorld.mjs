// Headless World/District builder for geometry-only QA audits that do not need Player.
import {loadHeadless} from './headlessDom.mjs'

export async function createHeadlessWorld(cityInput){
  const [{World},{District},{GroundQueue},T]=await loadHeadless(()=>Promise.all([
    import('../src/geography.ts'),
    import('../src/stream.ts'),
    import('../src/groundQueue.ts'),
    import('three'),
  ]))
  const city=typeof cityInput==='string'?JSON.parse(cityInput):cityInput
  const world=new World(city)
  const scene=new T.Scene()
  const district=new District(world,scene,new GroundQueue('local'),false)
  return {city:world.city,world,scene,district}
}
