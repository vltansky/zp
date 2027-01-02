import {chainFront} from '../../chainFront.ts'
import {displayGlass} from '../../shopGlass.ts'
import {markDoor} from '../../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../../entrances.ts'
import {roundPane} from '../../fanlight.ts'
import {strip} from '../../fittings.ts'
import {Face} from '../../masonry.ts'
import {ring} from '../../poliakStone.ts'
import {retailStyle} from '../../retail.ts'
import {ridgedRoof} from '../../roofline.ts'
import {dressing} from '../../shopTrim.ts'
import {shopDoor,shopfronts} from '../../storefronts.ts'
import type {Elevation} from '../../types.ts'
import {booth,pharmacySteps} from '../entrances/kosmos.ts'
import type {BuildingHooks} from '../place.ts'

const chalk=0xe9e3d5,iron=0x434544,alloy=0x929aa2,brick=0xb6a88e

function kiosk(f:Face,height:Elevation,lod:number){
  const [offset,d,w,h]=booth,x=f.length/2+offset,front=d+h/2
  const y=height(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)
  f.box(x,y-.24,w,3.12,front,h,alloy,true)
  f.box(x,y-.25,w+.05,.57,front+.03,h+.06,0x62656d,true)
  f.box(x,y+2.72,w+.29,.49,front+.15,h+.3,0xabb1b6,true)
  f.box(x,y+3.21,w+.34,.07,front+.17,h+.34,iron,true)
  f.panel(x,y+.86,2.79,1.67,front+.03,iron)
  f.pane(x-.68,y+.92,1.23,1.53,front+.05,4,0x637576)
  f.panel(x+.66,y+.92,1.3,1.53,front+.05,0xc39265)
  if(lod===2)return
  f.panel(x,y+2.37,2.76,.21,front+.07,0xefc446)
  for(let i=-2;i<=2;i++)f.panel(x+i*.79,y+.33,.028,2.37,front+.015,0x656b72)
  for(let j=1;j<4;j++)f.panel(x,y+.33+j*.59,w,.022,front+.012,0x656b72)
}

function pediment(f:Face,top:number,lod:number){
  const x=f.length/2,y=top+.01,half=5.45,height=2.53
  f.poly([x-half,y,.11],[x+half,y,.11],[x,y+height,.11],[x,y+height,.11],brick)
  for(const s of [-1,1]){
    const end=x+s*half
    f.poly([end,y,.11],[x,y+height,.11],[x,y+height,-7.6],[end,y,-7.6],0xa5a091)
    strip(f,end,y,x,y+height,.18,.24,iron)
    strip(f,end,y-.18,x,y+height-.18,.19,.13,chalk)
  }
  ring(f,x,y+.84,.38,.21,.13,chalk)
  ring(f,x,y+.84,.16,.2,.32,iron)
  if(lod===2)return
  for(let u=.4;u<f.length;u+=.64)f.box(u,y-.46,.25,.24,.32,.35,brick)
}

export const arcade98:BuildingHooks={
  facade({b,building,top,lod,elevation}){
    const {p}=building
    // Look out towards Kosmichna. Negative depth puts the ridge over the flats.
    const f=new Face(p[2],p[1],b)
    ridgedRoof(f,top+.03,15.25,top+2.6,7.4,0xd4d3c8,0xc0c1b8)
    if(lod<2)for(const x of [12,25,37])f.box(x,top,.84,2.94,-6,.75,0x8b8479,true)
    pediment(f,top,lod)
    kiosk(f,elevation,lod)
    // Photo from opposite the stop, August 2016. The trees hide the spacing
    // between the two runs of arches. Retain the surveyed door positions.
    const stairs=pharmacySteps,doorX=f.length*stairs.center
    const floor=floorAboveStairToe(f.x+doorX*f.u,f.z+doorX*f.v,f.u,f.v,elevation,stairs)
    for(let i=0;i<stairs.count;i++){
      const d=stairs.landing+i*tread,h=floor-i*riser
      f.box(doorX,h-1,stairs.width,1,d,i?tread:d,0x76716a)
      if(lod<2)f.box(doorX,h-.05,stairs.width+.06,.05,d+.04,.14,0xaaa598)
    }
    const shops=shopfronts.get(building)?.get(p[2])
    const seed=shops?.find(s=>'node' in s.source&&s.source.node===3047119089)
    const pharmacy=shops?.find(s=>'node' in s.source&&s.source.node===3047119090)
    const bays=[2.1,seed?shopDoor(seed):5.47,seed?.center??8.13,12.6,doorX,pharmacy?.center??18.56,23.1,26.6,30.1,33.6,37.1,40.6,44.1,47.4]
    for(const [i,x] of bays.entries()){
      const y=elevation(f.x+f.u*x,f.z+f.v*x),door=i===1||i===4
      const sill=i===4?floor:y+(door?.09:.62),spring=y+(i===4?2.44:2.18),r=door||i===2||i===5?.99:1.14,n=lod===2?6:12
      roundPane(f,x,sill,r,spring-sill,.11,5,n,0x798481)
      ring(f,x,spring,r+.09,.21,.28,chalk,Math.PI,n)
      for(const s of [-1,1])f.box(x+s*(r+.09),sill-.12,.28,spring-sill+.12,.21,.25,chalk)
      f.panel(x,spring-.07,2*r,.08,.15,chalk)
      if(lod===2)continue
      f.panel(x,sill,.063,spring-sill,.15,chalk)
      f.box(x,sill-.13,2*r+.45,.12,.29,.31,0x938a7d)
      if(door)f.pane(x,sill,1.59,spring-sill-.07,.17,12)
      else if(i===3||i===6)for(let k=0;k<6;k++)f.panel(x,sill+.11+.19*k,2.19,.15,.16,0xb6b4a8)
    }
    // Coloured boards on the western bays, with unreadable lettering omitted.
    for(const [x,w,tint] of [[28.4,6.45,0xf1e9dc],[39,7.84,0x913e45],[46.75,4.38,0xc2aca0]]){
      const y=elevation(f.x+x*f.u,f.z+x*f.v)
      f.box(x,y+3.4,w,.58,.35,.38,tint,true)
      if(lod<2)f.panel(x,y+3.42,w-.16,.07,.37,0x553d44)
    }
    return false
  },
  // Keep the courtyard, corner shop and upper flats on their usual plans.
  covered(x,z,_w,y,_h,elevation){
    return Math.abs((x-7808.56)*.596-(z-6681.97)*.803)<.12&&y<elevation(x,z)+3.2
  },
  storefront(f,front,y,seed,lod,near){
    if(f.u>-.75||f.v>-.55)return false
    const x=front.center,w=front.width,u=shopDoor(front)
    const pharmacy='retail' in front.source&&front.source.retail==='pharmacy'
    const {chain,index}=retailStyle(front.source,seed),dress=dressing(front,seed,!!chain)
    if(lod<2){
      displayGlass(f,x,y+.65,1.92,1.43,index,undefined,false,.268,dress.hours)
      f.panel(x,y+.65,.06,1.45,.28,chalk)
    }
    if(near)markDoor(f,'shop',u,y+(pharmacy?pharmacySteps.count*riser:0),{name:front.name,span:[x-w/2-u,x+w/2-u],row:dress.row})
    f.box(x,y+3.43,w,.61,.34,.38,chain?.tone??chalk,true)
    if(chain)chainFront(f,chain,x,y+3.43,w,.61,.34,near,front.name)
    else if(lod<2)f.text(front.name.toUpperCase(),x,y+3.5,.4,.36,0x3d673f)
    return true
  }
}
