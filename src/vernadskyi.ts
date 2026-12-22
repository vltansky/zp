import {interiors} from './retail.ts'
import type {Face} from './masonry.ts'
import type {Mouth} from './courtyardArch.ts'
import type {Elevation} from './types.ts'
import {displayGlass} from './shopGlass.ts'

type Span={center:number;width:number}

// Allocate whole window bays between surveyed tenants. Merge overlapping
// exclusions in wall order so neither jambs nor sign bands cross an opening.
export function freeBays(length:number,reserved:Span[]){
  const bays:Span[]=[]
  let left=.16
  function fill(right:number){
    const gap=right-left
    if(gap<1.7)return
    const count=Math.max(1,Math.round(gap/4.35)),width=gap/count
    for(let i=0;i<count;i++)bays.push({center:left+(i+.5)*width,width:width-.04})
  }
  for(const s of [...reserved].sort((a,b)=>a.center-a.width/2-b.center+b.width/2)){
    fill(Math.min(length-.16,s.center-s.width/2-.15))
    left=Math.max(left,s.center+s.width/2+.15)
  }
  fill(length-.16)
  return bays
}

const pier=0x6a574a,tile=0xd6cfc2,metal=0x403e3c

export function universFront(f:Face,y:number,rise:number,top:number,lod:number,grade:Elevation,shops:Span[],mouth?:Mouth){
  const reserve=mouth?[...shops,{center:mouth.x,width:mouth.half*2+1.4}]:shops
  // The short end of the press building has four bays, with the
  // stationery store at the right (September 2015, frames 88–89).
  const rooms=f.length<25&&!reserve.length?[0,8,11,interiors.indexOf('books')]:[0,8,11,3,8,0,0,11]
  const floor=y+rise+.26
  for(const [i,{center:x,width:w}] of freeBays(f.length,reserve).entries()){
    const base=grade(f.x+x*f.u,f.z+x*f.v)
    const lintel=Math.min(base+(f.length<25?3.6:2.74),floor-.52)
    const h=lintel-base
    if(h<1.65)continue
    f.panel(x,base-.68,w,h+.68,.15,metal)
    if(i%8===5||i%8===6){
      f.panel(x,base+.19,w-.16,h-.23,.21,tile)
      if(lod===0)for(let j=0;j<4;j++)for(let k=0;k<8;k++)
        f.panel(x+(k-3.5)*w/8,base+.3+j*(h-.4)/4,w*.065,(h-.4)*.115,.22,0x756b62)
    }else{
      displayGlass(f,x,base+.22,w-.28,h-.31,rooms[i%rooms.length])
      f.panel(x,base+.19,.087,h-.22,.3,tile)
      if(lod<2)f.panel(x,lintel-.49,w-.18,.074,.31,tile)
    }
    if(floor-lintel>.66)f.panel(x,lintel+.48,w,floor-lintel-.48,.11,0x958b82)
    f.box(x,lintel,w+.036,.49,.39,.28,0x873433)
    if(lod===0)f.box(x,base+.08,w,.12,.34,.25,0x625c54)
  }
  const count=Math.round(f.length/3.05),pitch=f.length/count
  // Keep the upper register level despite the slope. A passage lintel
  // rises into the second storey, so skip only the affected openings.
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch
    const above=mouth&&Math.abs(x-mouth.x)<mouth.half+.62+pitch/2
    const start=mouth&&above?Math.max(floor,mouth.ceiling+.37):floor
    f.panel(x,start,pitch-.02,top-start-.14,.095,tile)
    for(let j=0;j<4;j++){
      const sill=floor+j*rise+.61
      if(sill<start+.07)continue
      const h=rise-.99
      f.pane(x,sill,pitch-.42,h,.122,(i*7+j*3)%12,0x99a8ad)
      if(lod<2){
        f.panel(x+.22,sill,.081,h,.145,metal)
        f.panel(x,sill+h*.72,pitch-.43,.075,.151,metal)
        f.box(x,sill-.09,pitch-.29,.09,.31,.22,0xaca396)
      }
      if(!lod&&(i*19+j*7)%17===3){
        f.box(x+.5,sill-.54,.76,.43,.52,.42,0xc4c1b5,true)
        f.panel(x+.48,sill-.48,.52,.29,.532,0x767970)
      }
    }
    f.box(x-pitch/2+.12,start,.24,top-start+.29,.46,.39,pier,true)
  }
}
