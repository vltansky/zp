import {size} from './grid.ts'
import type {Face} from './masonry.ts'
import type {LowCover} from './treeSurvey.ts'

export const parkovyi11=163552846

// The 2012 entrance photo and the 2011 opposite-side panorama both show
// a continuous dark plinth with two projecting bands. Leave the modeled
// door bays clear because the close photo does not locate its doorway.
export function parkovyiPlinth(f:Face,height:number,top:number,rise:number,openings:number[]){
  let start=0
  const bands=(end:number)=>{
    const width=end-start
    if(width<.08)return
    const centre=(start+end)/2
    f.box(centre,height-.02,width,.085,.09,.105,0x565452)
    f.box(centre,height-.155,width,.068,.055,.07,0x484745)
  }
  for(const door of openings.slice().sort((a,b)=>a-b)){
    bands(Math.max(start,door-1))
    start=Math.min(f.length,door+1)
  }
  bands(f.length)
  if(f.u<-.55&&f.v>.65){
    const upperBand=top-rise-.46
    f.box(f.length/2,upperBand,f.length,.16,.1,.115,0xa19581)
  }
}

// Crown positions follow recurring canopy masses in 2013 and 2017.
// The close ground picture establishes the low leafy growth by the wall.
const crowns=[
  [-1058,-1231,11,9,0],[-1084,-1204,10,9,2],[-1099,-1163,10,8,2],
] as const
const understorey:LowCover[]=[
  [-1081,-1244,20,20],[-1079.9,-1245.8,22,22],[-1088,-1234,18,22],
  [-1088.4,-1232.4,21,21],[-1073.8,-1249,16,16],
]

export function damYards02Planting(i:number,j:number){
  if(i< -9||i> -8||j< -11||j> -10)return undefined
  const owns=([x,z]:readonly [number,number,...number[]])=>Math.floor(x/size)===i&&Math.floor(z/size)===j
  return {crowns:crowns.filter(owns),understorey:understorey.filter(owns)}
}
