import {floorAboveStairToe,riser,tread} from './entrances.ts'
import type {Face,Vertex} from './masonry.ts'
import {fanatska14a,fanatska14aRail,fanatska14aStair as officeStair,glinkaServiceFlight as flight,
  glinkaServiceLanding as landing,glinkaServiceRoom} from './quarter07.ts'
import type {Elevation,Point} from './types.ts'

export function fanatska14aPorch(f:Face,{id,p,a,end}:{id:number;p:readonly Point[];a:Point;end:Point},y:number,bottom:number,rise:number,grade:Elevation,lod:number){
  if(id!==fanatska14a||a!==p[officeStair.edge+1]||end!==p[officeStair.edge])return
  const x=f.length*officeStair.center
  const floor=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,grade,officeStair)
  f.panel(f.length/2,bottom,f.length,y+rise+.02-bottom,.021,0x99938b)
  f.box(f.length/2,y+.72,f.length,.13,.091,.16,0xa9a398)
  for(let i=0;i<officeStair.count;i++){
    const depth=officeStair.landing+i*tread,height=floor-i*riser
    f.box(x,height-.21,officeStair.width,.21,depth,depth,0x736a60,true)
    f.box(x,height-.05,officeStair.width+.04,.05,depth+.02,.105,0xb1a698,true)
  }
  // The photograph shows timber between two glazed bays beneath a flat fascia.
  f.panel(x-.39,floor,5.16,2.56,.062,0x776454)
  f.box(x-.13,floor+.06,1.34,2.34,.133,.14,0x744633)
  if(lod<2)for(const side of [-1,1])
    f.pane(x+side*1.42,floor+.25,1.05,1.88,.135,4)
  f.box(x-.49,floor+2.58,5.82,.235,1.31,1.38,0xb2aea2,true)
  f.box(x-.49,floor+2.63,5.86,.076,1.335,.105,0xd1cbbc,true)
  const {offset,length}=fanatska14aRail
  for(const d of [.14,length]){
    f.box(x+offset,floor-.13,.053,.92,d,.053,0x775649,true)
  }
  f.box(x+offset,floor+.72,.046,.049,length+.025,length,0x775649,true)
  return {x,floor}
}

export function glinkaRearService(f:Face,grade:Elevation,lod:number){
  const room=glinkaServiceRoom(f.length)
  const at=(x:number,d:number)=>grade(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)
  const ground=at(room.x,room.d),foot=at(flight.low,flight.d)
  const sill=foot+flight.rise*flight.count
  const cream=0xd3bfa2,trim=0xe4d4ba,iron=0x777a77
  const wingRoof=ground+3.4
  f.box(room.x,ground-.22,room.w,3.64,room.d,room.d+.05,cream,true)
  f.box(room.x,wingRoof,room.w+.3,.2,room.d+.17,room.d+.28,trim,true)
  const half=(room.w+.41)/2,near=room.d+.2
  const eave=wingRoof+.2,ridge=eave+1.02
  f.poly([room.x-half,eave,near],[room.x+half,eave,near],
    [room.x,ridge,near],[room.x,ridge,near],trim)
  f.poly([room.x-half,eave,near],[room.x,ridge,near],[room.x,ridge,-.09],[room.x-half,eave,-.09],0x84786d)
  f.poly([room.x,ridge,near],[room.x+half,eave,near],[room.x+half,eave,-.09],[room.x,ridge,-.09],0x9d8d7e)
  const door=room.x-.85
  for(const k of [-1,1]){
    const x=door+k*.8
    f.box(x,ground+.075,1.46,2.52,room.d+.07,.11,0xcdd0c8,true)
    f.panel(x,ground+1.97,1.2,.42,room.d+.078,0x8f9187)
    if(!lod)for(let i=0;i<5;i++){
      f.box(x,ground+2+i*.071,1.21,.026,room.d+.099,.030,0xa0a69e,true)
    }
  }
  const span=flight.low-flight.high,d=flight.d+flight.width/2
  f.box(landing.x,foot-.19,landing.w,sill-foot+.36,landing.d,landing.d,cream,true)
  f.box(landing.x,sill-.068,landing.w+.08,.12,landing.d+.06,landing.d+.06,trim,true)
  // Passport photo 5 shows a framed double door beneath the landing.
  f.box(landing.x,foot+.045,1.62,2.22,landing.d+.065,.084,0x79654d,true)
  f.box(landing.x,foot+2.23,1.95,.165,landing.d+.125,.158,trim,true)
  if(lod<2)for(const side of [-1,1]){
    const x=landing.x+side*.361
    f.panel(x,foot+.23,.621,1.86,landing.d+.078,0x8d755b)
    for(let i=0;i<3;i++)f.panel(x,foot+.37+i*.51,.44,.355,landing.d+.091,0x685645)
  }
  f.panel(landing.x,sill+.1,1.36,2.34,.058,0x6d6051)
  const count=lod===2?6:flight.count,pitch=span/count
  for(let i=0;i<count;i++){
    const x=flight.low-(i+.5)*pitch,y=foot+(i+1)*(sill-foot)/count
    f.box(x,y-.123,pitch+.026,.149,d,flight.width,0xa28f7c,true)
    if(!lod)f.box(x+pitch*.47,y-.014,.032,.036,d+.02,flight.width+.04,0xc4b29c,true)
  }
  const band=(d:number,low:number,high:number,h:number,colour:number)=>{
    const a:Vertex=[flight.high,high,d],b:Vertex=[flight.low,low,d]
    const c:Vertex=[flight.low,low+h,d],e:Vertex=[flight.high,high+h,d]
    f.poly(a,b,c,e,colour)
    f.poly(b,a,e,c,colour)
  }
  const railY=foot+.88
  for(const side of [-1,1]){
    const edge=flight.d+side*(flight.width/2-.05)
    // The stair is visible both along and across the service lane.
    band(edge,foot-.09,sill-.22,.155,0x766b61)
    band(edge,railY,sill+.88,.054,iron)
    const posts=lod===2?3:lod===1?9:15
    for(let i=0;i<posts;i++){
      const t=i/(posts-1)
      f.box(flight.low-t*span,foot+t*(sill-foot),.048,.94,edge,.053,iron,true)
    }
  }
  f.box(landing.x,sill+.87,landing.w,.052,landing.d,.052,iron,true)
  for(const position of [-.47,0,.47])
    f.box(landing.x+position*landing.w,sill,.051,.92,landing.d,.051,iron,true)
}
