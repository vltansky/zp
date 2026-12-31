import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'

const blue=0x243572,red=0xcc4029,white=0xeaeae3,steel=0x989da5
// The 2010 parking face predates the 2021 extension. Only the long wall
// between vertices 8 and 7 carries the entrance and the rooftop letters.
export const place:Place={name:'epicentr',buildings:[[199519505,{facade({building,ring,b,bottom,top,elevation,lod}){
  const start=building.p[8],shop=visibleFronts(building)?.get(start)?.[0]
  if(!shop||building.p.length!==24)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,a===start?blue:0xb5bbc2)
    f.panel(w/2,bottom,w,Math.min(2,top-bottom),.02,0x6f7681)
    if(a!==start)continue
    const x=shop.center,door=shopDoor(shop)
    const g=elevation(f.x+door*f.u-.5*f.v,f.z+door*f.v+.5*f.u)
    const canopy=g+3.65
    for(const side of [-1,1]){
      for(let j=0;j<6;j++)f.panel(x+side*(7.5+3*j),canopy,1.5,top-canopy,.04,white)
      const pier=x+side*26
      f.box(pier,bottom,5.3,top-bottom+1.78,1.1,1.16,blue,true)
      f.panel(pier,top-.22,1,1,1.11,white)
      f.pane(pier,top-.12,.8,.8,1.13,5,0x657687)
      const end=x+side*48
      if(side<0){
        f.pane(end,canopy+.86,37,3.76,.06,4,0x74828f)
        if(lod<2)for(let j=-12;j<=12;j++)f.panel(end+j*1.49,canopy+.86,.09,3.76,.09,white)
      }else for(let j=-3;j<=3;j++)f.pane(end+j*4,canopy+1.3,1.5,1.55,.05,5,0x88979c)
    }
    // Stepped red gable above the doors and a continuous shallow canopy.
    for(let j=-4;j<=4;j++)f.panel(x+1.16*j,top-2.01-Math.abs(j)*1.07,1.18,1.19,.09,red)
    for(const side of [-1,1])f.panel(x+side*1.16,top-3.08,1.18,1.19,.09,red)
    for(const [c,width] of [[x,46.7],[x-50,42],[x+50,42]]){
      f.box(c,canopy,width,.77,3.2,3.24,red,true)
      f.poly([c-width/2,canopy+.77,3.2],[c+width/2,canopy+.77,3.2],[c+width/2,canopy+1.67,0],[c-width/2,canopy+1.67,0],steel)
    }
    f.text('ЕПІЦЕНТР',x,top+.45,4.28,.17,blue)
    if(lod<2)for(let i=-5;i<=5;i++)f.box(x+i*2.07,top,.09,3.65,-.04,.09,steel)
    for(let j=-9;j<=9;j++){
      const c=x+j*2.28
      if(Math.abs(c-x)<shop.width/2+1)continue
      f.pane(c,g+.16,2.2,3.38,.12,5,0x4b606c)
    }
    const {row,hours}=dressing(shop,building.id,true)
    displayGlass(f,x,g+.06,shop.width,3.4,retailStyle(shop.source,building.id).index,undefined,false,undefined,hours)
    for(const u of [x-shop.width/2,door-.68,door+.68,x+shop.width/2])f.box(u,g,.1,3.52,.36,.15,steel)
    if(!lod)markDoor(f,'shop',door,g,{name:shop.name,row,span:[x-shop.width/2-door,x+shop.width/2-door]})
  }
  return true
}}]]}
