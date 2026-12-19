import {size} from './grid.ts'
import type {Staircase} from './entrances.ts'
import type {Face} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

export const medvedieva7=111976385
const bays=13,entryBay=2
export const damYards13Bay={offset:-entryBay/bays,width:2.75,depth:.63}
export const damYards13Stair:Staircase={
  edge:2,center:(entryBay+.5)/bays,width:1.68,landing:.84,count:1,rise:.28,flare:0
}

// The 061 gallery shows a concrete hood and a glazed bay above pale
// brick. Window and threshold offsets are fitted to the mapped wall.
export function damYards13Wall(f:Face,y:number,bottom:number,top:number,rise:number,levels:number,
  elevation:Elevation,lod:number,tread:number,riser:number){
  const {length:w}=f
  const grade=(x:number)=>elevation(f.x+f.u*x,f.z+f.v*x)
  const stair=damYards13Stair,plinth=y+.49
  f.panel(w/2,bottom,w,plinth-bottom,0,0x756e66,f.batches.basement)
  f.panel(w/2,plinth,w,top-plinth,0,0xaaa299,f.batches.stucco)
  if(lod<2)f.patina(w/2,plinth-.34,w-.12,.92,.027,1)
  f.box(w/2,top-.14,w+.02,.14,.20,.24,0x9a9487)
  for(let i=0;i<bays;i++){
    const x=(i+.5)*w/bays
    if(i===entryBay){
      const sill=grade(x)+stair.rise
      f.box(x,bottom,stair.width,sill-bottom,stair.landing,stair.landing,0x878278)
      f.box(x,bottom,stair.width,sill-riser-bottom,stair.landing+tread,tread,0x878278)
      f.panel(x,sill,1.43,2.12,.024,0x6c6155)
      f.panel(x,sill+.036,1.23,1.98,.034,0x493932)
      f.box(x,sill+2.22,1.77,.17,.75,.77,0x91897b)
      if(lod<2)f.box(x+.42,sill+.94,.061,.11,.089,.041,0x938575)
    }
    for(let floor=0;floor<levels;floor++){
      if(i===entryBay&&floor===0)continue
      const base=y+floor*rise
      const glazed=i===0&&floor===1
      const masonry=i===0&&floor===0
      const depth=glazed?.73:masonry?damYards13Bay.depth:0
      if(masonry){
        const {width}=damYards13Bay,base=grade(x)+.45
        f.box(x,base-.45,width,rise+.09,depth,depth,0xc0b9a5)
        f.panel(x,base,width,rise-.36,depth+.004,0xc0b9a5,f.batches.brick,.9)
      }
      if(glazed){
        f.box(x,base+.08,2.84,2.28,depth,depth,0xc9c6b7)
        f.box(x,base+2.36,2.96,.12,.84,.86,0x675a51)
        if(lod===0)for(let slat=0;slat<8;slat++)f.panel(x,base+.2+slat*.082,2.82,.014,.736,0xabaaa0)
      }
      const width=glazed?2.53:i===entryBay?.84:i%3===1?1.48:1.86
      const sill=base+(glazed?.91:.92)
      f.panel(x,sill-.065,width+.14,1.49,depth+.025,0xb8b2a6)
      f.pane(x,sill,width,1.35,depth+.038,(i+floor*3)%10,glazed?0xd4d1c8:0xb7b3a9)
      if(lod===0&&width>1.5)f.box(x,sill,.048,1.35,depth+.055,.025,0xc2bbab)
    }
  }
}

// Clearings between the crowns in both archive frames stay open. Heights
// and canopy forms approximate the tree masses, whose species are unknown.
const crowns=[
  [-219,-818,9,8,1],[-205,-805,11,9,0],[-186,-787,11,9,0],
  [-331,-891,10,8,0],[-314,-871,10,9,2],[-304,-874,10,8,0],
] as const

export function damYards13Trees(i:number,j:number){
  return crowns.filter(([x,z])=>Math.floor(x/size)===i&&Math.floor(z/size)===j)
}

const end:Point=[-85.39,-875.16],join:Point=[-117.12,-836.54]
const length=Math.hypot(join[0]-end[0],join[1]-end[1])
const ux=(join[0]-end[0])/length,uz=(join[1]-end[1])/length
export const damYards13Point=(u:number,d:number):Point=>[end[0]+ux*u-uz*d,end[1]+uz*u+ux*d]
export const damYards13Walk=[damYards13Point(1,.1),damYards13Point(22,.1),damYards13Point(22,3.55),damYards13Point(1,3.55)]
