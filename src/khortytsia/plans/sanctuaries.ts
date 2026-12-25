import type {Disc,IslandPlan} from '../plan.ts'
import {sichBarrows} from '../../barrows.ts'
import {settingWalls,cromlechPoint,cromlechRings,greatRing,smallRing,egg,mokosh,bronzeRing,bristle,scythian,karakaika,menhir} from './sanctuaryStones.ts'
import {ship,shipWalls} from './tryhlav.ts'

const rings:Disc[]=cromlechRings.map(({x,y,r})=>[...cromlechPoint(x,y),r/108+1.1])
// Trodden soil where grass blades would otherwise hide the low stones.
const worn:Disc[]=[
  ...cromlechRings.map(({x,y,r}):Disc=>[...cromlechPoint(x,y),r/108+.35]),
  [greatRing.x,greatRing.z,5.6],[smallRing.x,smallRing.z,3.95],
  [egg.x,egg.z,2.1],[bronzeRing.x,bronzeRing.z,2.3],[bristle.x,bristle.z,3],
  [scythian.x,scythian.z,3.1],[...karakaika.p,3.9],
  [ship.x-3.4,ship.z,3.4],[ship.x,ship.z,3.6],[ship.x+3.4,ship.z,3.2]
]
export const plan:IslandPlan={
  barriers(line){settingWalls(line);shipWalls(line)},
  clear:[...rings,...sichBarrows.map(({x,z,r}):Disc=>[x,z,r-.3]),[greatRing.x,greatRing.z,8],[smallRing.x,smallRing.z,6],[-2688,-278,3.5],
    [egg.x,egg.z,3.6],[mokosh.x,mokosh.z,1.6],[-2506,186,6],[scythian.x,scythian.z,4.2],
    [...karakaika.p,6],[...menhir,1.5],[ship.x-3.5,ship.z,6.5],[ship.x+3.5,ship.z,6.5]],
  paved:worn,
  paint(g){
    g.fillStyle='#530000'
    for(const [x,z,r] of worn){g.beginPath();g.arc(x,z,r-.12,0,Math.PI*2);g.fill()}
  }
}
