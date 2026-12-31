import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import type {BuildingHooks,Place} from './place.ts'
import {row} from './scenery/zaitsevaRow.ts'

const cream=0xe9e2cf,ochre=0xc79a45,white=0xecebe4,steel=0x9a9c98,dark=0x2b2a28,edge=0x4a3a35
const green=0x5fae2e,mint=0xb9d2ae,blue=0x4d7fb4
const clothes=interiors.indexOf('clothes')

// Metal double leaf with its frame, a middle seam and a handle.
function doors(f:Face,x:number,h:number,w:number,tint:number,lod:number,tall=2.25){
  f.panel(x,h,w+.16,tall+.09,.03,steel)
  f.panel(x,h+.05,w,tall-.04,.045,tint)
  if(lod)return
  // Pressed ribs across the sheet.
  for(const rib of [.42,.83,1.24,1.65,2.02])for(const side of [-1,1])
    f.box(x+side*w/4,h+rib*tall/2.25,w/2-.16,.045,.075,.03,tint,true)
  f.panel(x,h+.05,.035,tall-.04,.055,dark)
  f.box(x+.14,h+1.02,.05,.24,.1,.05,dark,true)
}
// A leaf folded back beside an unlit opening.
function open(f:Face,x:number,h:number,w:number,frame:number,lod:number){
  f.panel(x,h,w+.2,2.4,.03,frame)
  f.panel(x,h+.03,w,2.27,.045,dark)
  if(!lod)f.panel(x+w/2+.46,h+.05,.82,2.2,.06,frame)
}
function glazing(f:Face,x:number,h:number,w:number,panes:number,lod:number){
  const span=w/panes
  f.panel(x,h-.06,w+.14,1.72,.035,white)
  for(let j=0;j<panes;j++)displayGlass(f,x+(j+.5)*span-w/2,h,span-.09,1.6,clothes,[j,panes,w],false,.05)
  if(!lod)f.box(x,h-.13,w+.2,.08,.2,.18,white,true)
}

const shops:BuildingHooks={facade({b,ring,bottom,top,elevation,lod}){
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    f.panel(x,bottom,w,top-bottom,0,cream,i?b.brick:b.plain)
    f.box(x,top-.12,w+.3,.14,.34,.4,edge,true)
    if(i)continue
    const y=(at:number)=>elevation(f.x+at*f.u,f.z+at*f.v)
    // The cornice band is white at both ends and striped green between.
    f.box(x,top-.66,w+.1,.54,.2,.22,white,true)
    if(!lod)for(let s=34;s<66;s+=.7)f.panel(s,top-.65,.34,.52,.21,mint)

    // Nine ochre garage leaves, one of them standing open.
    for(let j=0;j<9;j++){
      const at=1.95+j*3.62,h=y(at)
      f.panel(at,h,3.5,2.72,.025,ochre)
      if(j===5)open(f,at,h,1.5,ochre,lod)
      else doors(f,at,h,2.7,ochre,lod,2.5)
    }
    doors(f,35.6,y(35.6),1.7,white,lod)

    const poster=y(38.4)
    f.panel(38.4,poster+.7,.62,1.6,.04,0xb92d2a)
    open(f,40,y(40),1.35,0x54402f,lod)
    markDoor(f,'shop',40,y(40),{name:'Секонд-хенд'})
    f.box(40,y(40)+2.48,2.5,.42,.12,.1,white,true)
    if(lod<2)f.text('Секонд-хенд',40,y(40)+2.58,.23,.13,0x2e4d86)

    // massa: a green fascia over three windows and a white glazed door.
    const m=y(46)
    f.box(46.1,m+2.32,8.7,.86,.24,.2,green,true)
    if(lod<2){
      f.text('massa',44.4,m+2.43,.62,.255,0xffffff,true)
      f.text('одяг для всієї родини',48.3,m+2.62,.2,.255,0xffffff,true)
    }
    glazing(f,43.9,m+.62,3.6,3,lod)
    glazing(f,48.7,m+.62,2.6,2,lod)
    f.panel(46.55,m,1.36,2.26,.04,white)
    displayGlass(f,46.55,m+.28,1.08,1.85,clothes,undefined,false,.055)
    markDoor(f,'shop',46.55,m,{name:'massa'})

    doors(f,51.6,y(51.6),1,0xc9b48e,lod)
    doors(f,53.3,y(53.3),1.45,white,lod)
    doors(f,55.3,y(55.3),1.45,white,lod)

    const p=y(58.6)
    for(const side of [-1,1])f.panel(58.6+side*1.62,p+.1,1.35,2.2,.035,blue)
    doors(f,58.6,p,1.55,white,lod)
    markDoor(f,'shop',58.6,p,{name:'Парфюмерия'})
    f.box(58.6,p+2.4,3.9,.5,.12,.1,white,true)
    if(lod<2)f.text('Парфюмерия',58.6,p+2.52,.29,.13,0x3a4a86)

    const m2=y(63.6)
    doors(f,63.6,m2,1.7,white,lod)
    markDoor(f,'shop',63.6,m2,{name:'Будівельні матеріали'})
    f.box(63.6,m2+2.4,4.6,.56,.12,.1,0xa7aaa9,true)
    if(lod<2){
      f.text('Будівельні матеріали',63.6,m2+2.55,.27,.13,0x25282b)
      f.panel(61.7,m2+1.55,1.6,.34,.04,white)
      f.text('Ксерокопия',61.7,m2+1.62,.18,.055,0x25282b)
    }
    for(const at of [67.6,70.2,72.8])doors(f,at,y(at),1.75,white,lod)
  }
  return true
}}

export const place:Place={name:'zaitseva-row',buildings:[[row.id,shops]]}
