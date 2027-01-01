import {floorAboveStairToe} from '../entrances.ts'
import type {Elevation} from '../types.ts'
import {doorDepth,vestibules} from './entrances/serhiienkaMarket.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {pavilions} from './scenery/serhiienkaMarket.ts'

const steel=0x566b60,sheet=0xd5d2bc,frame=0xdeddd4,plinth=0x8e8c81

// The four short pavilions show pale panel ends and dark glazing between
// uprights. No occupants or signs can be identified for the 2016 market.
function panes(f:Face,base:number,top:number,lod:number){
  const n=Math.round(f.length/2.8),step=f.length/n,h=top-base-.67
  f.panel(f.length/2,base+.34,f.length-.16,h,.022,0xb6b9b4)
  for(let j=0;j<n;j++){
    const x=step*(j+.5)
    f.pane(x,base+.42,step-.18,h-.19,.045,4,0x8a9d9e)
    f.panel(x-step/2+.035,base+.31,.09,h+.1,.064,frame)
    if(lod<2){
      f.panel(x,base+.34,.09,h,.061,frame)
      f.panel(x,top-.95,step,.055,.063,frame)
    }
  }
}

// Clerestory glazing on the street side, deeper stepped windows at the
// loading side. The later survey fixes the frames, not the shop signs.
function hallWindows(f:Face,top:number,street:boolean){
  const count=street?16:14,pitch=f.length/count
  for(let j=0;j<count;j++){
    const x=(j+.5)*pitch
    if(!street&&(j<2||j>11||j===6||j===7))continue
    const h=street?.88:j===2||j===11?1.15:2.06
    f.panel(x,top-.48-h,pitch,h,.03,frame)
    f.pane(x,top-.42-h,pitch-.09,h-.13,.048,4,0x899d9f)
    if(h>2)f.panel(x,top-1.55,pitch,.065,.066,frame)
  }
}

function entry(f:Face,height:Elevation,lod:number){
  for(const stair of vestibules){
    const x=f.length*stair.center,w=stair.width,d=doorDepth,l=x-w/2,r=x+w/2
    const y=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,height,stair),eave=y+2.41,peak=eave+.48
    f.box(x,y-.58,w,.58,stair.landing,stair.landing,plinth,true)
    f.box(x,y,w,2.41,d,d,frame,true)
    f.poly([l,eave,d],[r,eave,d],[x,peak,d],[x,peak,d],frame)
    f.poly([l,eave,d+.14],[x,peak,d+.14],[x,peak,0],[l,eave,0],steel)
    f.poly([x,peak,d+.14],[r,eave,d+.14],[r,eave,0],[x,peak,0],steel)
    for(const side of [-1,1]){
      f.pane(x+.37*side,y+.81,.65,1.4,d+.018,4,0x809197)
      f.pane(x+1.14*side,y+.72,.64,1.49,d+.018,4,0x809197)
      if(!lod)f.box(x+.09*side,y+.98,.035,.28,d+.08,.08,steel)
    }
    f.panel(x,y,.03,2.28,d+.025,plinth)
  }
}

function pavilion(i:number):BuildingHooks{
  return {shell({building,b,ring,top,bottom,lod,elevation}){
    const hall=i>=4,upper=i===5
    const rise=hall?1.24:.49
    const half=(hall?13.7:6)/2
    for(const [j,a] of ring.entries()){
      const f=new Face(a,ring[(j+1)%4],b),w=f.length,x=w/2
      const e=building.p.indexOf(a),side=hall?e===1||e===3:e===0||e===2
      const base=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,bottom,w,top-bottom,0,sheet)
      f.panel(x,bottom,w,base+.29-bottom,.014,plinth)
      if(side){
        f.poly([0,top,.14],[w,top,.14],[w,top+rise,-half],[0,top+rise,-half],steel)
        f.box(x,top-.16,w+.04,.17,.15,.19,0x43594e,true)
      }else{
        f.poly([0,top,0],[w,top,0],[x,top+rise,0],[x,top+rise,0],sheet)
        f.panel(x,top-.12,w,.12,.025,steel)
      }
      if(hall&&!upper&&side){
        hallWindows(f,top,e===3)
        if(e===3)entry(f,elevation,lod)
      }else if(hall?e===3||e===2:side){
        if(upper){
          panes(f,base,top-3,lod)
          panes(f,top-3,top,lod)
        }else panes(f,base,top,lod)
      }else if(!lod){
        for(let u=.25;u<w;u+=.44)f.panel(u,base+.32,.02,top-base-.52,.022,0xb4b4a6)
      }
    }
    return true
  }}
}

export const place:Place={name:'serhiienka-market',buildings:pavilions.map(({id},i)=>[id,pavilion(i)] as const)}
