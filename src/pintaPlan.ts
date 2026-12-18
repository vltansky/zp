import {inside} from './geography.ts'
import type {Point} from './types.ts'

// Пинта, Соборний (Леніна), 171: a mini-brewery pub at the north-east end
// of the clock house (OSM node 1013320906, named 2016-07-21). Its summer
// pavilion stands against the end wall of way 92417267, not on the avenue
// front, and opens onto the small tree garden in front of 169. Pavilion
// size, dark-brown roof and the garden's trees, paths and beds are read
// from Esri World Imagery against the OSM outlines; the white drapes follow
// the 2016-08-17 panorama note in src/cafeCatalogue.ts. Bench, lamp and
// fence positions are reconstructions, not survey points.
export const pintaBuilding=92417267

// Local frame: u runs out of the end wall towards the garden, v runs along
// the wall from the avenue corner (OSM node of p[9]) towards the yard.
const origin:Point=[344.01,-227.35]
const U:Point=[.7732,.6342],V:Point=[-.6342,.7732]
export const wallLength=15.83
export const at=(u:number,v:number):Point=>[origin[0]+U[0]*u+V[0]*v,origin[1]+U[1]*u+V[1]*v]
export const local=([x,z]:Point):Point=>{
  const dx=x-origin[0],dz=z-origin[1]
  return [dx*U[0]+dz*U[1],dx*V[0]+dz*V[1]]
}
// World yaw of the +u direction for Site/Batch boxes (rotation about Y).
export const yawU=-Math.atan2(U[1],U[0])

// Timber pavilion on a low deck, open on the avenue and garden sides.
export const pavilion={depth:5.6,from:1,to:14.6,eave:2.75,ridge:3.85,deck:.05}
// Openings in the balustrade (v ranges on the garden front, u on the avenue side).
export const gardenDoor={from:5.2,to:7.8}
export const avenueDoor={from:3.9,to:5.4}
// Two long beer tables [u, v] parallel to the wall, clear of both doors.
export const pintaTables:Point[]=[[2.9,3.6],[2.9,12.2]]
// Glass door from the pavilion into the brewery hall inside 171.
export const hallDoor={v:9.6,width:1.7}

// OSM node 4641522232: a small courtyard fountain off the pavilion corner.
export const fountain=at(8.35,6.5)
export const fountainRadius=1.2
export const pintaFountain=(x:number,z:number)=>Math.hypot(x-fountain[0],z-fountain[1])<.5

type Rect=[u0:number,u1:number,v0:number,v1:number]
const rect=([u0,u1,v0,v1]:Rect):Point[]=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)]
// Concrete tile: the forecourt around the fountain, the avenue apron, the
// cross path behind the pavilion and the walk from the avenue to 169.
export const walks:Rect[]=[
  [0,pavilion.depth,-.6,pavilion.from],
  [pavilion.depth,10.6,-.6,19],
  [10.6,27.5,-.6,1],
  [0,27.5,16,19],
  [22.2,24.8,1,29.5]
]
export const walkPolygons=walks.map(rect)
// Lawn beds with low hoop railings; the big surveyed crown stands in the first.
// The cross path is 3 m wide so its benches leave a 1.8 m clear walk.
export const beds:Rect[]=[[10.6,22.2,1,16],[24.8,27.5,1,16],[2,22.2,19,29],[24.8,27.5,19,29]]
export const railed=[0,2]
export const pintaPaved=(x:number,z:number)=>walkPolygons.some(p=>inside(x,z,p))

// Lindens and chestnuts filling the garden crown mass on the imagery,
// besides survey crown 348.8,-204.8 (15 m) which the tree layer keeps.
// [u, v, height, species] with species as in street.ts tree().
export const gardenTrees:[number,number,number,number][]=[
  [13.2,4.6,12,1],[20.4,5.4,11,4],[12.6,11.8,10,1],[26,9.5,9,1],
  [8.5,23.5,13,4],[15,25.6,12,1],[20.6,21.6,11,1],[26,24.5,10,4]
]
// Benches: [u, v, facing u, facing v]. Two face the fountain, the rest the paths.
export const gardenSeats:[number,number,number,number][]=[
  [10.05,4,-1,0],[10.05,10.6,-1,0],
  [13.6,16.35,0,1],[19.6,16.35,0,1],
  [10.4,18.65,0,-1],[16.8,18.65,0,-1],
  [22.5,8.8,1,0]
]
// Iron park standards with an opal globe on the paths.
export const gardenLamps:[number,number][]=[[10.25,.4],[10.25,15.6],[22.4,16.25],[24.55,.4],[24.55,28.6]]
// Concrete urns at the walk corners; the benches add their own bins.
export const gardenUrns:[number,number][]=[[6.5,15.9],[8,.3]]

// Collision runs in world coordinates: pavilion balustrade minus its
// openings and the railed bed edges minus their gaps on the paths.
export function pintaBarriers(line:(a:Point,b:Point,r:number)=>void){
  const {depth,from,to}=pavilion
  const run=(u0:number,v0:number,u1:number,v1:number,r=.12)=>line(at(u0,v0),at(u1,v1),r)
  run(depth,from,depth,gardenDoor.from)
  run(depth,gardenDoor.to,depth,to)
  run(0,from,avenueDoor.from,from)
  run(avenueDoor.to,from,depth,from)
  run(0,to,depth,to)
  for(const i of railed){
    const [u0,u1,v0,v1]=beds[i]
    for(const [a,b,c,d] of [[u0,v0,u1,v0],[u1,v0,u1,v1],[u1,v1,u0,v1],[u0,v1,u0,v0]])run(a,b,c,d,.08)
  }
  for(const [u,v] of pintaTables)line(at(u,v-1.05),at(u,v+1.05),.95)
  line(fountain,fountain,fountainRadius+.12)
}
