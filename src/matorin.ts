import type {Mouth} from './courtyardArch.ts'
import {displayGlass} from './shopGlass.ts'
import {interiors} from './retail.ts'
import {opening,condenser} from './fittings.ts'
import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'

const rose=0xb57160, light=0xe1ac91, shadow=0x784237, copper=0x64443c

// Street photos give the signs in sequence, not exact shop boundaries.
// These labels belong to the facade only and never create map destinations.
const signs=new Map<number,string>([[-10,'FABIANI'],[-8,'БАГІРА'],[-4,'SIVAK'],[2,'Ювелірна майстерня'],[4,'Mode Yes'],[6,'Perspective']])

function lantern(f:Face,x:number,y:number){
  f.box(x,y-.55,7.4,2.1,.09,7.4,0xe6c5a9,true)
  f.box(x,y+1.22,7.95,.34,.39,8,shadow,true)
  f.box(x,y+1.56,7.7,.17,.28,7.8,light,true)
  f.box(x,y+1.73,3.54,.48,-1.83,3.54,rose,true)
  for(const a of [-1,1])for(const b of [-1,1]){
    f.box(x+a*1.29,y+2.2,.45,2.48,-3.37+b*1.29,.45,0xe7bf90,true)
  }
  f.box(x,y+4.63,3.75,.32,-1.72,3.75,shadow,true)
  for(let i=0;i<4;i++){
    const w=3.94-i*.86
    f.box(x,y+4.95+i*.25,w,.26,w/2-3.6,w,copper,true)
  }
  f.box(x,y+5.9,.09,1.5,-3.55,.09,copper,true)
}

function bay(f:Face,x:number,y:number,r:number,near:boolean){
  // Keep the projection above head height. The shop entrances below
  // retain their mapped thresholds and collision footprints.
  for(let j=1;j<=2;j++){
    const h=y+j*r
    f.box(x,h,4.35,r,1.04,1.09,rose)
    f.box(x,h,4.63,.22,1.25,1.28,shadow)
    f.box(x,h+.2,4.49,.12,1.18,1.22,light)
    f.panel(x,h+.88,2.35,2.33,1.055,shadow)
    f.roomWindow(x,h+1,2.08,2.08,1.08,j+3)
    if(!near)continue
    f.box(x,h+.85,2.53,.14,1.23,.24,light)
    for(const s of [-1,1]){
      f.box(x+s*1.73,h+.31,.48,r-.31,1.16,.26,light)
      f.panel(x+s*1.73,h+.57,.24,r-.81,1.18,rose)
      for(let i=0;i<5;i++)f.box(x+s*1.73,h+.73+i*.49,.19,.19,1.23,.08,shadow)
      f.panel(x+s*.77,h+.41,.95,.32,1.06,light)
    }
  }
  f.box(x,y+3*r-.16,4.98,.27,1.41,1.44,shadow)
  f.box(x,y+3*r+.11,4.77,.12,1.33,1.36,light)
  f.panel(x,y+3*r+.22,2.87,2*r-.69,.026,rose)
  f.panel(x,y+4*r-.27,3.16,.79,.08,light)
  f.box(x,y+4*r+.5,3.42,.13,.39,.41,shadow)
}

export function matorinFront(f:Face,id:number,start:number,y:number,r:number,top:number,lod:number,shops:Frontage[],grade:Elevation,cuts:Mouth[]=[]){
  const w=f.length,m=w/2
  if(start===2&&(id===164367174||id===164367169)){
    lantern(f,id===164367174?4:w-4,top)
    f.box(m,top-.59,w,.37,.49,.52,shadow)
    return false
  }
  if(id!==164367202||start!==4)return false
  f.box(m,top-.61,w,.42,.54,.57,shadow)
  f.box(m,top-.26,w,.12,.71,.73,light)
  f.box(m,y+3*r-.12,w,.23,.29,.32,rose)
  if(lod===0)for(let x=.4;x<w;x+=.73)f.box(x,top-.78,.24,.22,.38,.41,light)
  for(const [width,h] of [[10,1.04],[7,1.92],[4.1,2.76],[2.8,3.43]]){
    f.box(m,top-.17,width,h,.14,.99,0xdba886,true)
    f.box(m,top+h-.18,width+.39,.19,.36,1.42,shadow,true)
  }
  f.pane(m,top+.03,1.39,1.56,.24,3)
  for(const s of [-1,1]){
    f.box(m+s*1.79,top-.59,.51,3.18,.47,.55,rose,true)
    const foot=grade(f.x+f.u*(m+s*1.79),f.z+f.v*(m+s*1.79))-.12
    f.box(m+s*1.79,foot,.57,y+2*r-foot,.55,.59,rose)
    f.box(m+s*1.79,foot,.73,.86,.63,.66,shadow)
    f.box(m+s*1.79,y+2*r-.31,.92,.31,.75,.79,light)
  }
  f.box(m,y+2*r,5.04,.26,.86,.9,shadow)
  // Four projections on each side of the central axis in the street photograph.
  const pitch=w/24
  for(let i=-11;i<=11;i++){
    const x=m+i*pitch,projected=[3,5,7,9].includes(Math.abs(i))
    // The end bays bridge two-storey drives. Keep both the display
    // windows and the low apartment windows out of the openings.
    const bridge=cuts.find(c=>Math.abs(c.x-x)<c.half+pitch/2)
    if(bridge){
      for(let j=2;j<5;j++)opening(f,x,y+j*r+.83,1.57,2.02,32+i+j*17,lod===0)
      continue
    }
    if(projected)bay(f,x,y,r,lod===0)
    for(let j=projected?3:1;j<5;j++){
      opening(f,x,y+j*r+.83,projected?1.94:1.57,2.02,32+i+j*17,lod===0)
      if(!projected&&lod===0&&(i*7+j*5)%13===0)condenser(f,x-1.26,y+j*r+1.26)
    }
    // The normal storefront pass owns named shops. Fill only clear gaps.
    if(shops.some(s=>Math.abs(s.center-x)<s.width/2+pitch/2+.32))continue
    const base=grade(f.x+f.u*x,f.z+f.v*x)
    const h=y+r-.44-base
    if(h<1.5)continue
    if(i===-6){
      // One green strip bridges the two projecting bays around the bank door.
      const width=3*pitch-.34
      f.box(x,base+h-.22,width,.62,.64,.19,0x257348)
      f.text('Банк Кредит Дніпро',x,base+h-.2,.56,.66,0xfff8e4,true)
    }
    if(i===0){
      f.panel(x,base-.17,3.35,h+.71,.09,0xd9ad87)
      f.box(x,base,2.36,2.84,.26,.28,shadow)
      for(const side of [-1,1]){
        const leaf=x+side*.51
        f.box(leaf,base+.09,.98,2.47,.299,.07,0x51362f)
        f.pane(leaf,base+.78,.81,1.59,.31,5,0xaca698)
        f.panel(leaf,base+.19,.77,.47,.312,0x765444)
        f.box(x+side*.14,base+.92,.051,.39,.39,.09,0xd1b694)
      }
      f.box(x,base+.08,.072,2.46,.33,.075,copper)
      f.box(x,base+2.74,2.76,.19,.49,.5,light)
      continue
    }
    const sign=signs.get(i)
    const width=projected?2.31:Math.abs(i)<=2?2.99:pitch-.38
    const tone=i===-6?0x257348:i===-8?0x952e29:i%3?0x38292a:0x283f45
    const room=interiors.indexOf(i===-6?'bank':i===1?'studio':i===-1?'office':i%2?'showroom':'clothes')
    f.panel(x,base-.44,pitch-.02,h+.8,.068,projected?rose:0xc99479)
    f.panel(x,base+.12,width+.08,h-.26,.12,0x29272a)
    displayGlass(f,x,base+.17,width,h-.39,room)
    for(const u of [-width/2,width/2,sign?1.18-width/2:0]){
      f.box(x+u,base+.13,.079,h-.32,.337,.104,0x534541)
    }
    f.box(x,base+h-.56,width,.069,.34,.13,0x604d45)
    // Frame 145, September 2015. Two adjacent white fascias, each
    // with a separate hanging strip below it, divided by a projecting bay.
    if(i===4||i===6){
      const sale=i===6
      f.box(x,base+h-.22,width+.22,.62,.48,.43,0xeee9de)
      f.text(sign!,x,base+h-.15,sale?.38:.48,.5,0x892229)
      f.box(x,base+h-.61,width-.16,.37,.45,.12,sale?0xf5c222:0x80211f,true)
      f.text(sale?'СКИДКИ!':'САЛОН-МАГАЗИН',x,base+h-.59,sale?.34:.24,.47,sale?0xb12524:0xffefe2)
    }else if(sign||!projected)f.box(x,base+h-.22,width+.22,.62,.48,.43,tone)
    else f.box(x,base+h-.21,width+.16,.18,.41,.38,light)
    if(sign&&i!==4&&i!==6)f.text(sign,x,base+h-.17,Math.min(.51,width/(sign.length*.56)),.5,0xffefda,true)
    if(lod===0){
      f.box(x,base+.08,width+.22,.1,.41,.37,light)
      if(sign)f.box(x+1.01-width/2,base+.94,.046,.46,.415,.1,0xc9bdb4)
      else f.box(x,base-.04,width,.42,.37,.18,shadow)
    }
  }
  return true
}
