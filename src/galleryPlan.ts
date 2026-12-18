import type {Building,Point} from './types.ts'

// M2000 marks this link with a diagonal cross. Register the four corners
// against the tower rather than projecting the outermost tips of both ways.
const left:Point=[187.92,-430.68],extreme:Point=[198.59,-439.10]
const right:Point=[192.31,-425.15],back:Point=[195.83,-429.51]
const mix=([x,z]:Point,[u,v]:Point,t:number):Point=>[x+t*(u-x),z+t*(v-z)]
const inner=mix(left,extreme,.44)
export const galleryFloor=[left,right,back,inner]
export const galleryPaving:Point[]=[
  [183.2,-431.1],left,inner,[198.62,-439.16],[202,-436.1],
  [200.1,-433.1],back,right,[185.7,-416.9],[181,-420.72]
]

// At the oblique back wall the clear opening narrows. Rendered faces and
// obstacles use the same interpolation, including the taper of each pier.
export function galleryPoint(across:number,depth:number):Point{
  return mix(mix(left,right,across),mix(inner,back,across),depth)
}
export const jambFraction=.177
export const galleryPiers=[0,1-jambFraction].map(u=>{
  const v=u+jambFraction
  return [galleryPoint(u,0),galleryPoint(v,0),galleryPoint(v,1),galleryPoint(u,1)]
})

const same=(a:Point,x:number,z:number)=>a[0]===x&&a[1]===z
export function alignGallery(wing:Building,tower:Building){
  // Correct only the reviewed tongue of 214. Leave a revised survey or a
  // split parcel for review, and never mutate coordinates shared with GIS.
  if(wing.p.length!==6||tower.p.length!==4||wing.levels!==5||tower.levels!==8||
    wing.number!=='214'||!same(wing.p[4],196.39,-440.6)||!same(wing.p[5],185.16,-429.39)||
    !same(tower.p[0],185.97,-417.3)||!same(tower.p[1],...back))return
  return {...wing,p:[...wing.p.slice(0,4),extreme,left]}
}
