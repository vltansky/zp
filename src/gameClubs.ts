import type {Staircase} from './entrances.ts'
import type {Point} from './types.ts'

// Reconstructed bays, measured along the reversed OSM edge like Approach.
// The search index loads independently of the building mesh. The coordinates
// below are checked against the actual stair centres in qa/atlasPois.spec.ts.
interface Club {
  id:string; name:string; host:number; p:Point; detail:string
  stair:Staircase; color:number; accent:number
}
const stair=(edge:number,center:number):Staircase=>({
  edge,center,width:2.36,landing:1,count:2,rise:0,flare:0,cheek:.14
})
const yard='Двори біля електротехнічного коледжу (орієнтовно)'
export const gameClubs:Club[]=[
  {id:'w1434479416',name:'Галактика',host:1434479416,p:[1071.067,577.066],detail:'вулиця Сталеварів, 15',
    stair:stair(0,.395),color:0x302262,accent:0x7edfff},
  {id:'clubs/vk',name:'ВК',host:769123812,p:[1054.105,247.277],detail:yard,
    stair:stair(4,.26),color:0x064862,accent:0x64ffe0},
  {id:'clubs/ak',name:'АК',host:769123812,p:[1084.556,228.782],detail:yard,
    stair:stair(3,.55),color:0x861e26,accent:0xffc34b}
]
export const clubBuildings=[...new Set(gameClubs.map(c=>c.host))]
