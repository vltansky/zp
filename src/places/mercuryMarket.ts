import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {flights} from './entrances/mercuryMarket.ts'
import {inside,kiosk} from './scenery/mercuryMarket.ts'
import type {BuildingHooks,Place} from './place.ts'

const paper=0xe7e4d8,green=0x29443a,steel=0x838988,yellow=0xf4c228,red=0xa62923
const stone=0x969999,silver=0xbfc0ba

function shutter(f:Face,x:number,width:number,y:number,tint:number,lod:number){
  f.panel(x,y,width,2.32,.075,tint)
  f.box(x,y+2.32,width+.09,.19,.17,.2,tint,true)
  if(!lod)for(let i=1;i<=18;i++)f.panel(x,y+i*.122,width,.013,.086,steel)
}

// From the east end of each raised platform towards the lane. One dark
// shutter, two silver ones, then the small yellow booth by the walkway.
function gate(f:Face,y:number,lod:number){
  f.panel(6.3,y,12.6,2.69,.04,green)
  shutter(f,1.55,2.78,y,green,lod)
  shutter(f,4.59,2.63,y,silver,lod)
  shutter(f,8.01,2.72,y,paper,lod)
  f.box(3.04,y+2.6,6.08,.63,.16,.18,yellow,true)
  f.box(8.04,y+2.6,3.92,.63,.16,.18,paper,true)
  f.text('ХАРВЕСТ',8.04,y+2.79,.365,.19,0x34233b)
  f.panel(8.04,y+2.73,1.58,.05,.19,red)
  f.box(11.3,y,2.6,2.69,.19,.2,green,true)
  f.panel(11.3,y+.04,2.4,2.12,.21,yellow)
  f.pane(11.3,y+.98,.58,.65,.24,4,0x333d45)
  f.box(11.3,y+.96,.77,.055,.37,.21,paper,true)
}

function shops(f:Face,y:number,corner:boolean,lod:number){
  const n=corner?5:4
  for(let j=0;j<n;j++){
    const x=j*3+1.5
    const color=corner?(j<2?silver:j===2?red:paper):[yellow,paper,red,red][j]
    f.panel(x,y,2.98,2.64,.03,color)
    if(corner&&j<2||!corner&&j===3)shutter(f,x,2.68,y,silver,lod)
    else{
      f.box(x,y,2.86,2.45,.08,.07,paper,true)
      f.pane(x-.9,y+.07,.92,2.29,.1,4,0x526364)
      f.pane(x+.51,y+.38,1.68,1.98,.1,4,0x3c4c51)
      if(!lod){
        f.panel(x,y+1.88,2.83,.06,.12,paper)
        f.box(x-.55,y+.86,.04,.48,.18,.075,steel,true)
      }
    }
    f.box(x,y+2.48,2.99,.59,.18,.2,color,true)
  }
}

const rows=flights.map(([id,steps],index)=>{
  const hooks:BuildingHooks={facade({building:{p},ring,b,top,bottom,lod,elevation}){
    if(p.length!==4||ring[0]!==p[3])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,silver)
      f.box(w/2,top-.12,w,.12,.09,.12,steel,true)
      if(a!==p[1]){
        if(!lod)for(let u=1;u<w;u++)f.panel(u,bottom,.023,top-bottom,.014,steel)
        continue
      }
      const x=w/2,y=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,steps)
      if(index===0)gate(f,y,lod)
      else shops(f,y,index===2,lod)
      for(let j=0;j<steps.count;j++){
        const d=steps.landing+j*tread,h=y-j*riser
        f.box(x,h-1.1,w,1.1,d,j?tread:d,stone,true)
        if(lod<2)f.box(x,h-.036,w,.036,d+.015,.08,silver,true)
      }
    }
    return true
  }}
  return [id,hooks] as const
})
const booths:BuildingHooks={facade({building:{id,p},ring,b,top,bottom,lod,elevation}){
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
    f.panel(x,bottom,w,top-bottom,0,silver)
    f.box(x,top-.11,w,.11,.12,.14,steel,true)
    if(id===kiosk.id){
      if(a!==p[1])continue
      const y=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,y+.36,w-.24,top-y-.55,.03,paper)
      f.pane(x,y+1.04,w-.46,1.08,.05,4,0x516065)
      f.box(x,y+.97,w-.36,.07,.26,.28,silver,true)
      f.panel(x,top-.55,w,.45,.07,0x95322b)
      f.panel(x,top-.41,w-.16,.075,.085,yellow)
    }else if(w>6&&lod<2){
      // The inner roofs are visible from above. Leave each bay unsigned.
      const n=Math.round(w/3)
      for(let j=0;j<n;j++){
        const u=w*(j+.5)/n,y=elevation(f.x+u*f.u,f.z+u*f.v)
        f.panel(u,y,w/n-.14,top-.46-y,.02,0x8e9493)
        if(!lod){
          f.box(u,top-.48,w/n-.1,.18,.14,.16,steel,true)
          for(let k=1;k<7;k++)f.panel(u,y+(top-.46-y)*k/7,w/n-.14,.017,.035,steel)
          f.panel(u,y+.07,w/n-.14,.12,.04,steel)
        }
      }
    }
  }
  return true
}}

export const place:Place={name:'mercury-market',buildings:[...rows,
  ...[kiosk,...inside].map(({id})=>[id,booths] as const)]}
