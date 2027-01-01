import {Face} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe} from '../entrances.ts'
import {steps} from '../facades.ts'
import {turned} from '../turnedForms.ts'
import {columns,fifthStair,row} from './entrances/znuFifth.ts'
import type {Place} from './place.ts'

const ivory=0xfff7e4,cream=0xefdcae,stone=0x966452
export const place:Place={name:'znu-fifth',buildings:[[60905932,{
  facade({building,b,top,bottom,elevation,lod}){
    const f=new Face(building.p[0],building.p[6],b),x=f.length*fifthStair.center
    const g=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,fifthStair)
    const beam=top-1.65
    steps(f,building.id,g,stone)
    f.box(x,bottom,14.4,beam-bottom,.42,.47,cream)
    f.panel(x,g,14.4,3.45,.44,stone)
    for(const offset of columns){
      const u=x+offset
      f.box(u,g,.93,beam-g,.64,.24,ivory)
      f.box(u,g,1.12,.45,row+.56,1.12,stone,true)
      turned(f,[u,row],[[.53,g+.45],[.48,g+.65],[.39,beam-.83],[.59,beam-.29]],lod?8:16,ivory)
      f.box(u,beam-.29,1.28,.29,row+.64,1.28,ivory,true)
      if(!lod)for(let i=-3;i<=3;i++)f.box(u+.155*i,beam-.74,.09,.48,row+.53,.16,ivory)
    }
    for(const u of [x-3.74,x,x+3.74]){
      for(const [y,h] of [[g+4,3.95],[beam-3.08,2.4]]){
        f.panel(u,y-.12,2.23,h+.24,.46,ivory)
        f.pane(u,y,1.96,h,.49,5,0xb4b3ab)
        if(!lod){
          for(const dx of [-.33,.33])f.panel(u+dx,y,.065,h,.51,ivory)
          f.panel(u,y+h*.7,1.96,.09,.51,ivory)
        }
      }
      if(u!==x)f.panel(u,g+1.36,1.21,.82,.5,0x373538)
    }
    f.panel(x,g,2.53,3.22,.46,ivory)
    f.panel(x,g,2.24,3.05,.49,0x332925)
    if(!lod){
      markDoor(f,'door',x,g)
      for(const dx of [-.52,.52])f.pane(x+dx,g+.66,.89,1.73,.52,2,0x61534b)
    }
    f.box(x,beam,14.55,1.65,2.67,2.74,cream,true)
    for(const h of [beam,top-.32,top-.12])f.box(x,h,14.88,.14,2.99,3.04,ivory,true)
    if(!lod){
      for(let i=-19;i<=19;i++)f.box(x+i*.37,top-.51,.17,.2,2.84,.19,ivory)
      f.text('ЗАПОРІЗЬКИЙ НАЦІОНАЛЬНИЙ УНІВЕРСИТЕТ',x,beam+.41,.55,2.7,0x4d4135)
    }
    // The regular walls still own the two gates on Chabanenka.
    return false
  }
}]]}
