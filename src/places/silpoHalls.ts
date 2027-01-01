import {centres} from '../centrePlan.ts'
import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {visibleFronts,type Frontage} from '../storefronts.ts'
import type {Elevation} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {fortechna,serhiienka} from './scenery/silpoHalls.ts'

const metal=0xb4b7ba,light=0xe4e3dd,blue=0x2c5183,slate=0x818f9c,ink=0x303745

function entrance(f:Face,x:number,grade:Elevation,shop:Frontage,id:number,lod:number){
  const h=grade(f.x+x*f.u,f.z+x*f.v),wide=id===fortechna
  const {row,hours}=dressing(shop,id,true)
  f.panel(x,h-.2,4.52,3.1,.12,light)
  displayGlass(f,x,h+.04,4.4,2.78,retailStyle(shop.source,id).index,undefined,false,.24,hours)
  for(const s of [-2.2,-1.1,0,1.1,2.2])f.box(x+s,h,.075,2.85,.29,.1,light)
  f.panel(x,h+2.25,4.4,.08,.3,light)
  f.box(x,h+2.86,wide?5.2:5.86,.21,wide?.61:1.63,wide?.63:1.65,wide?0xe4a129:metal,true)
  if(!lod)markDoor(f,'shop',x,h,{name:shop.name,row,span:[-2.2,2.2]})
}

function windowBay(f:Face,x:number,y:number,w:number,h:number,lod:number){
  f.panel(x,y,w,h,.062,light)
  f.pane(x,y+.08,w-.16,h-.16,.082,4,0x889ba5)
  if(!lod){
    f.panel(x,y+h*.7,w,.06,.11,light)
    f.panel(x,y,.055,h,.11,light)
  }
}

function silver(f:Face,y:number,top:number,x:number,lod:number){
  const w=f.length
  f.box(w*.56,top-2.54,w*.78,.94,.13,.16,0xc5994c,true)
  for(let i=0;i<13;i++)windowBay(f,w*(.2+.06*i),top-4.98,w*.06,2.44,lod)
  for(let i=0;i<2;i++)windowBay(f,1.85,y+.76+i*4.51,1.26,3.78,lod)
  f.box(x,y+4.09,5.78,2.04,.21,.23,light,true)
  shopMark(f,'silpo',x,y+4.11,5.64,2,.24)
  f.panel(x-6.14,y+4.31,6.36,1.35,.17,0x276741)
  f.text('ЛОТОС',x-6.14,y+4.53,.83,.19)
  f.panel(x-10.74,y+4.31,2.68,1.35,.17,0x973756)
  for(let i=0;i<11;i++){
    const at=6.63+i*2.36
    if(Math.abs(at-x)<3.45)continue
    windowBay(f,at,y+.54,2.36,3.02,lod)
    // The printed lower panes are coloured bands. No legible ad copy.
    if(at<x){
      f.panel(at,y+1.18,2.24,1.96,.14,i<2?0x70a59a:0xd1c6bc)
      f.panel(at,y+.68,2.24,.52,.14,0xa03356)
      f.panel(at,y+3.12,2.24,.31,.14,0x40795b)
    }
  }
}

function blueHall(f:Face,bottom:number,y:number,top:number,lod:number){
  const w=f.length,x=w/2
  for(const side of [-1,1])f.panel(x+side*(x-1.93),bottom,3.86,top-bottom,.024,blue)
  f.panel(x,top-3,w,3,.032,blue)
  f.box(x,top-5.37,w,2.37,.15,.17,light,true)
  shopMark(f,'silpo',x,top-5.23,4.28,1.82,.18)
  for(let i=0;i<10;i++){
    const at=w*(.14+i*.08)
    windowBay(f,at,top-3,1.25,1.27,lod)
    windowBay(f,at,top-7.74,1.27,2.08,lod)
    if(i>=2&&i<=7)windowBay(f,at,y+.83,1.28,1.94,lod)
  }
  // Individual steel letters on a low support rail above the parapet.
  f.box(x,top+.14,20.78,.075,.03,.13,ink,true)
  for(const [i,c] of [...'ТОРГОВЫЙ ЦЕНТР'].entries()){
    if(c===' ')continue
    const at=x+(i-6.5)*1.51
    f.box(at,top-.14,.075,.46,.02,.1,ink)
    f.text(c,at,top+.21,1.57,.065,ink)
  }
}

const model:BuildingHooks={facade({building,b,ring,bottom,top,lod,elevation,y}){
  const {p,id}=building,[edge]=centres.get(id)!,front=p[edge],grey=id===fortechna
  const shop=visibleFronts(building)?.get(front)?.[0]
  if(ring.length!==4||shop?.name!=='Сільпо')return false
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],f=new Face(a,end,b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,grey?metal:slate)
    f.panel(w/2,bottom,w,y+.42-bottom,.014,0x626466)
    f.box(w/2,top-.14,w,.14,.09,.22,ink,true)
    if(!lod){
      for(let j=1.3;j<w;j+=1.3)f.panel(j,bottom,.024,top-bottom,.008,0x737981)
      for(let h=top-1.26;h>bottom;h-=1.26)f.panel(w/2,h,w,.026,.009,0x727a85)
    }
    if(a===front){
      if(grey)silver(f,y,top,shop.center,lod)
      else blueHall(f,bottom,y,top,lod)
      for(const x of grey?[shop.center]:[w*.19,w*.81])entrance(f,x,elevation,shop,id,lod)
    }else if(a===p[edge-1]||end===front){
      const at=(d:number)=>end===front?w-d:d
      if(grey){
        for(const d of [2.1,5.5,9])windowBay(f,at(d),top-4.98,2.74,2.42,lod)
      }else{
        f.panel(at(8.1),top-3,16.2,3,.025,blue)
        f.panel(at(w/2),top-5.37,w,2.37,.04,light)
        f.panel(at(2.4),bottom,4.8,top-5.37-bottom,.036,blue)
        if(a===p[edge-1])for(const d of [11,18,29])f.panel(at(d),bottom,1.9,top-5.37-bottom,.05,blue)
      }
    }
  }
  return true
}}

export const place:Place={name:'silpo-halls',buildings:[[fortechna,model],[serhiienka,model]]}
