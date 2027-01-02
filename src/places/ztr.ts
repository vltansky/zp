import {Face} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import type {Place} from './place.ts'
import {palace} from './scenery/ztrPlan.ts'

const pale=0xe6e5dd,stone=0xbdafa1,metal=0x585c56,spandrel=0x7f9b9e

function foyer(f:Face,y:number,lod:number){
  const span=f.length/16,entry=span*5
  f.panel(entry,y,span*2,11.61,.015,metal)
  for(let i=0;i<16;i++){
    const x=(i+.5)*span,w=span-.78
    const portal=i===4||i===5
    f.panel(x,y+.06,w,11.55,.022,portal?metal:spandrel)
    for(let j=0;j<3;j++){
      if(portal&&!j)continue
      const h=j===0?2.64:2.51,sill=y+.56+j*3.95
      f.panel(x,sill,w,h,.045,metal)
      if(lod===2)continue
      f.pane(x,sill+.08,w-.16,h-.16,.06,j+2,0x81969b)
      if(lod)continue
      for(let k=1;k<5;k++)f.panel(x+(k/5-.5)*w,sill,.085,h,.09,metal)
      f.panel(x,sill+h*.72,w,.09,.1,metal)
    }
  }
  for(let i=0;i<=16;i++){
    if(i===5)continue
    const edge=i===0||i===16
    f.box(i*span+(i===0?.2:i===16?-.2:0),y-.28,edge?.39:.78,12.1,.21,.23,pale)
  }
  f.box(entry,y-.16,2*span-.78,4.38,.13,.14,0x566361)
  for(let i=-2;i<=2;i++){
    const x=entry+i*1.84
    f.panel(x,y,1.84,2.82,.15,0xc1c4bd)
    f.panel(x,y+.25,1.61,2.37,.17,0x303938)
    if(!lod){
      markDoor(f,'door',x,y,{name:'ZTR'})
      f.panel(x,y,.08,2.64,.19,pale)
      f.box(x,y+.91,.34,.07,.26,.1,pale)
    }
  }
  f.box(entry,y+3.04,span*2.13,.71,2.72,2.82,0xc3b389,true)
  f.box(entry,y+3.75,span*2.15,.13,2.8,2.9,pale)
  f.panel(entry,y+3.88,span*2-.78,2.62,.14,0x374446)
  f.text('ZTR',entry,y+4.1,2.24,.17,0xffffff)
}

export const place:Place={name:'ztr',buildings:[[palace,{shell({b,building:{p},bottom,y,top,cap,ring,lod}){
  if(p.length!==4||Math.abs(p[3][0]+4612.31)>.2)return false
  cap(b,ring,top,metal)
  for(let i=0;i<4;i++){
    const f=new Face(p[(i+1)%4],p[i],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,pale,b.stucco)
    f.box(w/2,top-.21,w+.61,.21,.4,.5,metal)
    if(i!==2)continue
    foyer(f,y,lod)
    // Raised stage house behind the eastern end of the glazed wing.
    f.box(78,top-.1,32,y+20-top+.1,-8,25,stone,true)
    f.box(78,y+19.76,32.4,.24,-7.8,25.4,metal,true)
    if(lod<2)for(let j=1;j<=2;j++)f.panel(78,top+j*2.25,32,.06,-7.98,0x928779)
  }
  return true
}}]]}
