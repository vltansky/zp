import {markDoor} from '../doorways.ts'
import {condenser} from '../fittings.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {name,office,wing} from './scenery/metaBank.ts'

const wall=0xddd9cc,silver=0xbac2ca,trim=0x868d94,blue=0x284f7c,glass=0x596979

function windowBay(f:Face,x:number,y:number,width:number,h:number,lod:number){
  f.panel(x,y,width,h,.043,trim)
  f.pane(x,y+.06,width-.13,h-.12,.064,4,glass)
  if(!lod){
    for(const t of [-1,1])f.panel(x+t*width/6,y,.05,h,.08,silver)
    f.box(x,y-.07,width+.08,.075,.15,.16,trim)
  }
}

const bank:BuildingHooks={facade({building,ring,b,bottom,top,elevation,lod}){
  if(building.levels!==2||ring.length!==4||ring[0]!==building.p[3])return false
  const side=building.id===wing
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,side?silver:wall)
    f.panel(w/2,bottom,w,top-7.58-bottom,.015,trim)
    f.box(w/2,top-.23,w,.23,.14,.16,trim,true)
    // The end of the short wing is clad in metal panels.
    if(side&&i===3){
      if(lod<2){
        for(let j=1;j<8;j++)f.panel(j*w/8,top-6.73,.025,6.5,.04,trim)
        for(let j=1;j<6;j++)f.panel(w/2,top-6.73+j*1.08,w,.025,.04,trim)
      }
      continue
    }
    if(side&&i===1)continue // party wall
    const front=i===0,start=front&&!side?3.65:0
    const n=front?(side?5:14):Math.round(w/3.4),step=(w-start)/n
    for(let j=0;j<n;j++){
      const x=start+(j+.5)*step
      windowBay(f,x,top-2.71,step*.68,1.8,lod)
      windowBay(f,x,top-7.09,step*(front&&side?.87:.68),front&&side?2.75:2.12,lod)
      if(!side&&front&&lod<2)f.box(x-step/2,top-7.58,.22,7.35,.26,.28,wall)
    }
    if(!front||side)continue
    const x=start/2,g=elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(x,g,start,top-g-.26,.076,silver)
    windowBay(f,x,top-2.71,3.35,1.8,lod)
    f.panel(x,g,3.25,2.97,.11,trim)
    for(let j=0;j<4;j++)f.pane(x+(j-1.5)*.78,g+.07,.71,2.24,.13,4,glass)
    f.pane(x,g+2.4,3.06,.46,.13,4,glass)
    f.box(x,g+2.97,3.6,.18,.91,.94,silver,true)
    if(!lod)markDoor(f,'shop',x,g,{name})
    if(!lod)for(const j of [1,3,4,5])condenser(f,start+(j+.2)*step,top-4.38)
    // Stand-off roof letters above the main window row.
    const centre=w*.59
    for(const t of [-3.6,0,3.6])f.box(centre+t,top-.03,.08,1.36,-.4,.08,trim,true)
    f.box(centre,top+.24,8.5,.08,-.33,.1,trim,true)
    f.text(name,centre,top+.19,1.66,-.24,blue)
  }
  return true
}}

export const place:Place={name:'meta-bank',buildings:[[office,bank],[wing,bank]]}
