import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts,type Frontage} from '../storefronts.ts'
import type {Elevation} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {fort} from './scenery/dudykinaFort.ts'

const stone=0xe1deda,blue=0x234495,frame=0xa9aaae,trim=0xf0f0eb,base=0x959397

function windowBay(f:Face,x:number,y:number,w:number,h:number,lod:number,d=.06){
  f.panel(x,y,w,h,d,frame)
  f.pane(x,y+.06,w-.14,h-.13,d+.02,4,0x8697a1)
  if(lod<2){
    f.panel(x,y+.05,.058,h-.1,d+.06,trim)
    f.panel(x,y+h*.71,w,.062,d+.06,trim)
  }
}

// Alternating pale piers and inset glazed bays with blue roof cowls.
// Both wings step back from the glass corner in opposite directions.
function wing(f:Face,y:number,top:number,lod:number,west:boolean){
  const w=f.length,step=w/3.4
  const at=(a:number)=>west?a:w-a
  for(let j=0;j<3;j++){
    const x=at(step*(j+.21)),s=step*.41
    f.box(x,top-1.42,s,1.95,.21,.28,blue,true)
    if(j===2){
      windowBay(f,x,top-4.08,s,2.66,lod,.09)
      f.box(x,top-4.19,s,.14,.35,.36,frame)
      const h=top-4.19
      f.poly([x-s/2,h,.35],[x,h-1.02,.03],[x+s/2,h,.35],[x,h,.35],base)
    }else{
      for(let k=0;k<3;k++)windowBay(f,x,y+.65+3.71*k,s,3.68,lod)
      for(let k=1;k<3;k++)f.panel(x,y+.65+3.71*k-.17,s,.39,.14,0x9eb4bc)
    }
    const centre=at(step*(j+(j===2?.9:.71)))
    if(!lod)for(let h=y+.8;h<top;h+=.81)f.panel(centre,h,.56*step,.013,.022,0xc6c6c5)
    if(j===2){
      for(let k=0;k<2;k++)windowBay(f,centre,y+4.68+2.72*k,3.18,2.7,lod)
    }else for(let k=j===1?1:0;k<3;k++)windowBay(f,centre,y+1.13+k*3.65,2.34,1.76,lod)
  }
}

function silpo(f:Face,shop:Frontage,grade:Elevation,lod:number,y:number){
  const x=shopDoor(shop),g=grade(f.x+f.u*x,f.z+f.v*x)
  const {row,hours}=dressing(shop,fort,true)
  f.panel(15.55,y-.64,16.7,4.03,.17,stone)
  for(let i=0;i<3;i++){
    const s=9.5+i*4.09
    f.panel(s,y+.22,4.02,3.12,.19,blue)
    f.panel(s,y+.28,3.78,2.66,.21,0x506584)
    f.panel(s,y+.38,3.78,.95,.23,0x6896ae)
    if(!lod)f.panel(s,y+.28,.062,2.68,.24,trim)
  }
  f.panel(x,g-.14,3.09,3.15,.218,frame)
  displayGlass(f,x,g+.04,2.96,2.89,retailStyle(shop.source,fort).index,undefined,false,.268,hours)
  for(const d of [-1.49,-.75,0,.75,1.49])f.panel(x+d,g,.065,2.93,.31,trim)
  f.panel(x,g+2.2,3.06,.07,.325,trim)
  f.panel(x,y+2.97,3.56,.43,.24,0xb45138)
  if(!lod)markDoor(f,'shop',x,g,{name:shop.name,row,span:[-1.52,1.52]})
  f.box(15.48,y+3.35,16.94,1.02,1.64,1.66,blue,true)
  shopMark(f,'silpo',f.length*.55,y+4.36,5.82,1.95,1.62)
}

function fortEntrance(f:Face,grade:Elevation,lod:number,y:number){
  const x=5.34,g=grade(f.x+f.u*x,f.z+f.v*x)
  f.panel(5.92,g-.2,10.54,y+3.51-g,.18,stone)
  for(let j=0;j<4;j++)windowBay(f,x+1.03*(j-1.5),g+.02,1.03,2.85,lod,.23)
  if(!lod)markDoor(f,'door',x,g,{name:'ФОРТ'})
  f.box(5.75,y+3.23,11.36,.88,1.8,1.84,blue,true)
  f.text('ФОРТ',5.79,y+3.55,1.46,1.84,0x252f47)
  f.text('ФОРТ',5.75,y+3.61,1.46,1.86,trim,true)
}

const model:BuildingHooks={facade({building,b,ring,y,bottom,top,lod,elevation}){
  const shop=visibleFronts(building)?.get(building.p[0])?.find(s=>'node' in s.source&&s.source.node===1321410809)
  if(!shop||ring[0]!==building.p[10]||ring.length!==11)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,stone)
    f.panel(w/2,bottom,w,y+.48-bottom,.012,base)
    if(i<4){
      for(let k=0;k<3;k++){
        const h=y+3.81+k*2.9
        windowBay(f,w/2,h,w,2.9,lod)
        f.panel(w/2,h+1.14,w,.38,.14,k===1?0x546e91:0x93a9b3)
      }
      f.box(w/2,top-.14,w+.06,1.09,.12,.21,blue,true)
      if(i===0||i===3)f.text('ФОРТ',w/2,top-.056,.96,.15,trim,true)
      if(i===0||i===3)windowBay(f,w/2,y+.28,w-.19,2.98,lod)
      if(i===1||i===2){
        f.panel(w/2,y+3.36,w,.41,.09,frame)
        // The white rhombus sits across the seam between the two signs.
        const x=i===1?w:0,side=i===1?-1:1,h=top+.41
        for(const s of [-1,1]){
          if(s*side<0)f.poly([x,h+s*.53,.16],[x+side*.57,h,.16],[x+side*.44,h,.16],[x,h+s*.4,.16],trim)
          else f.poly([x,h+s*.4,.16],[x+side*.44,h,.16],[x+side*.57,h,.16],[x,h+s*.53,.16],trim)
        }
        f.panel(x+side*.11,h-.13,.22,.26,.165,trim)
      }
    }
    if(i===4||i===10){
      wing(f,y,top,lod,i===10)
      if(i===10)silpo(f,shop,elevation,lod,y)
      else fortEntrance(f,elevation,lod,y)
    }
  }
  return true
}}

export const place:Place={name:'dudykina-fort',buildings:[[fort,model]]}
