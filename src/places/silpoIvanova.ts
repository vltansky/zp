import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {Face,type Vertex} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'

const white=0xe6e6df,green=0x247b4c,red=0xc03f34,ink=0x233653,orange=0xd96321

function disc(f:Face,x:number,y:number,r:number,d:number,tint:number){
  const at=(i:number):Vertex=>[x+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8),d]
  for(let i=1;i<15;i+=2)f.poly(at(0),at(i),at(i+1),at(Math.min(16,i+2)),tint)
}

// June 2016. A single food print behind the window grid, split by the doors.
function print(f:Face,x:number,h:number,lod:number){
  f.panel(x,h,32,4.8,.082,0x9bb6cb)
  if(lod===2)return
  for(let j=0;j<32;j++){
    const edge=(k:number,b:number):Vertex=>[x-16+k,h+2.2+1.23*Math.sin(k*.62)+b,.096]
    f.poly(edge(j,0),edge(j+1,0),edge(j+1,.42),edge(j,.42),j<16?0x354076:red)
  }
  disc(f,x-12,h+2.6,1.53,.11,0xb8753b)
  f.poly([x-9,h+1.1,.11],[x-6,h+1.78,.11],[x-6,h+3.9,.11],[x-9,h+3.2,.11],0xf3d269)
  for(const side of [-1,1]){
    const u=x+side*1.1
    disc(f,u,h+3.58,.7,.11,0x809846)
    f.poly([u,h+4,.12],[u+.1,h+4.47,.12],[u+1.13,h+4.72,.12],[u+.61,h+4.21,.12],green)
  }
  for(const [u,tint] of [[5.1,0x9b3041],[13,0x602942]]){
    for(let j=0;j<3;j++)for(let k=0;k<3-j;k++)
      disc(f,x+u+(k-1+j*.5)*.89,h+3.43-j*.78,.57,.11+.006*(k+3*j),tint+(k+j)%2*0x1c1008)
  }
  disc(f,x+9,h+2.5,1.64,.11,orange)
  disc(f,x+9.9,h+2.11,1.15,.12,0xffebaf)
  disc(f,x+9.9,h+2.11,1,.13,0xf29721)
  for(let j=-9;j<=9;j++)f.panel(x+j*1.6,h,.056,4.8,.17,white)
  f.panel(x,h+2.52,32,.064,.18,white)
}

export const place:Place={name:'silpo-ivanova',buildings:[[353906841,{facade({building,b,ring,bottom,top,lod,elevation}){
  const a=building.p[6],shop=visibleFronts(building)?.get(a)?.[0]
  if(!shop||shop.name!=='Сільпо'||ring.length!==7)return false
  for(const [i,p] of ring.entries()){
    const f=new Face(p,ring[(i+1)%ring.length],b),w=f.length
    const grade=(s:number)=>elevation(f.x+s*f.u,f.z+s*f.v)
    f.panel(w/2,bottom,w,top-bottom,0,white)
    f.panel(w/2,bottom,w,grade(w/2)+.25-bottom,.036,0x81807a)
    if(!lod)for(let s=.42;s<w;s+=.42)f.panel(s,bottom,.024,top-bottom,.018,0xb4b6b2)
    const stripe=(x:number,width:number)=>{
      f.box(x,top-1.27,width,1.27,.21,.23,green,true)
      f.box(x,top-4.57,width,2.17,.21,.23,red,true)
    }
    if(p!==a){
      if(p===building.p[5]||p===building.p[0])stripe(w/2,w)
      if(p===building.p[5]&&lod<2)for(let j=0;j<18;j++)f.pane(9+j*1.54,top-6,1.47,1.31,.054,4,0x78878e)
      continue
    }
    const x=shopDoor(shop),h=grade(x)
    stripe(4.5,9)
    stripe(w-4.5,9)
    print(f,x,h,lod)
    f.box(x,h+4.8,32.3,2.02,.21,.23,white,true)
    for(const [k,c] of [...'СУПЕРМАРКЕТ'].entries())f.text(c,x+(k-5)*2.24,h+5.05,1.48,.24,ink)
    shopMark(f,'silpo',x,top-3.22,8.1,3.21,.32)
    disc(f,x+5.44,top-1.42,1,.24,orange)
    disc(f,x+5.44,top-1.42,.85,.26,ink)
    f.text('24',x+5.44,top-1.36,.6,.28)
    f.panel(x+5.44,top-1.47,.74,.045,.28,white)
    f.text('7',x+5.44,top-1.99,.5,.28)
    if(lod===2)continue
    for(const side of [-1,1]){
      const u=x+side*13.6,g=grade(u)
      f.panel(u,g,1.86,2.44,.19,white)
      for(const leaf of [-1,1])f.pane(u+leaf*.44,g+.09,.79,2.25,.22,4,0x6f818b)
    }
    const {row,hours}=dressing(shop,building.id,true)
    displayGlass(f,x,h+.06,7.2,2.46,retailStyle(shop.source,building.id).index,undefined,false,.27,hours)
    for(const t of [-3.6,-2.4,-1.2,0,1.2,2.4,3.6])f.box(x+t,h,.082,2.54,.34,.13,white)
    f.box(x,h+2.52,7.34,.62,.47,.49,orange,true)
    f.text('ЛАСКАВО ПРОСИМО!',x,h+2.63,.38,.49)
    if(!lod)markDoor(f,'shop',x,h,{name:shop.name,row,span:[-3.6,3.6]})
  }
  return true
}}]]}
