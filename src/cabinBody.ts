import * as T from 'three'
import type {Finish} from './cabinFinish.ts'
import type {Openings} from './cabinLight.ts'
import {box,frame,Kit,knob,pad,pipe,plate,ring,run,sheetOf,type P3,type Placed,type Point} from './cabinKit.ts'

// Parts that every cabin has: floor, doors, roof lining, seats, pedals,
// levers and the steering wheel. Sizes and colours come from each car.
export const black:Finish=[0x3a3937,.52,0,.8]
export const satin:Finish=[0x2c2b2a,.42,0,.25]
export const rubber:Finish=[0x29292a,.8,0,.35]
export const chrome:Finish=[0xb9babc,.22,.95,0]
export const steel:Finish=[0x77787a,.42,.8,0]
export const dark:Finish=[0x070707,.95,0,0]

export type Tub={
  openings:Openings
  floor:number;tunnel:number;firewall:number;rear:number
  // Inner face of a door at the belt and near the floor.
  belt:number;doorTop:number;doorLow:number;outer:number
  door:Finish;insert:Finish;sill:Finish;carpet:Finish;ceiling:Finish;pillar?:Finish;pillarSpan?:number;pillarLines?:readonly [readonly P3[],readonly P3[]];pillarIn?:number;rail?:Finish
  roof:(x:number,z:number)=>number
  seat:{x:number;z:number;y:number;width:number;back:number;head:boolean;cloth:Finish;side:Finish;rear:number}
}
const mix=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep

function doorX(t:Tub,y:number){return mix(t.doorLow,t.doorTop,T.MathUtils.clamp((y-t.floor)/(t.belt-t.floor),0,1))}
// A spot on the right-hand door, its front turned into the cabin.
const onDoor=(t:Tub,y:number,z:number,out=0,roll=0):Placed=>[doorX(t,y)-out,y,z,0,-Math.PI/2,roll]

export function tub(k:Kit,t:Tub,roofed=true){
  const {floor,firewall:zf,openings:o}=t,zr=Math.max(t.rear,t.seat.rear+.36),w=t.doorLow+.05
  // Floor with a tunnel, risen towards the pedals and the rear bench.
  k.add(t.carpet,sheetOf((u,v)=>{
    const x=(u*2-1)*w,z=mix(zf,zr,v),wide=t.tunnel>.15?.12:0,hump=t.tunnel*(1-smooth(Math.abs(x),.07+wide,.15+wide))
    return [x,floor+hump+.10*(1-smooth(z,zf,zf+.22)),z]
  },30,34))
  // Rubber mats with a rim and ribs.
  for(const s of [-1,1]){
    const cx=s*(w*.53),mw=w*.62
    k.add(rubber,pad(mw,.012,.46,.005),[cx,floor+.008,zf+.46])
    for(let i=0;i<13;i++)k.add(rubber,box(mw-.05,.005,.009),[cx,floor+.0155,zf+.27+i*.031])
  }
  k.add(t.carpet,sheetOf((u,v)=>[(u*2-1)*(w+.03),mix(floor+.10,o.screen[0]-.05,v),zf+.0-.05*v],18,10))
  // Doors: a padded card that rolls over the sill of the window.
  const card:Point[]=[[t.outer,t.belt+.004],[t.doorTop+.012,t.belt+.006],[t.doorTop,t.belt-.03],[doorX(t,t.belt-.10)-.006,t.belt-.10],[doorX(t,floor+.1),floor+.1],[t.doorLow+.01,floor-.02],[t.outer+.05,floor-.02]]
  k.pair(t.door,run(card,zf-.02,zr,{radius:.018,edge:.002,step:.11}))
  // The welt where the padded top meets the card.
  k.pair(satin,pipe([zf+.05,zf*.4,0,zr*.5,zr-.02].map(z=>[doorX(t,t.belt-.095)-.0065,t.belt-.095,z] as P3),.0032,6))
  k.pair(t.sill,run([[t.outer+.004,t.belt+.012],[t.doorTop+.02,t.belt+.012],[t.doorTop+.02,t.belt-.004],[t.outer+.004,t.belt-.004]],zf-.02,zr,{radius:.004,edge:.001,step:.16}))
  // Roof lining, two sheets with a seam down the middle of the car.
  const front=o.screen[3]+.015,back=o.rear[3]-.01
  if(roofed)k.add(t.ceiling,sheetOf((u,v)=>{
    const z=mix(front,back,v),half=o.side[2]+.03,x=(u*2-1)*half
    return [x,t.roof(x,z),z]
  },22,22))
  if(t.rail){
    // Trim over the side glass, from the pillar to the rear seat. It meets the
    // lining above, so that no edge of either hangs in the air.
    k.pair(t.rail,sheetOf((u,v)=>{
      const z=mix(o.sideZ[1]-.13,Math.min(1.05,o.sideZ[3]+.1),u),x=mix(o.side[2]-.004,o.side[2]-.10,v)
      return [x-.010*Math.sin(v*Math.PI),mix(o.side[3]-.012,Math.max(o.side[3]+.01,t.roof(x,z)+.004),Math.sin(v*Math.PI/2)),z]
    },18,7))
  }
  if(t.pillar){
    // Pillar covers: from the edge of the windscreen to the side glass.
    const [y0,z0,y1,z1]=o.screen,span=t.pillarSpan??.62,inset=t.pillarIn??.012
    // Curved glass: the cover follows the two edges that were measured.
    const lines=t.pillarLines?.map(l=>new T.CatmullRomCurve3(l.map(p=>new T.Vector3(...p)),false,'centripetal'))
    if(lines)k.pair(t.pillar,sheetOf((u,v)=>{
      const a=lines[0].getPoint(v),b=lines[1].getPoint(v),bulge=Math.sin(u*Math.PI)*.012
      return [mix(a.x,b.x,u)-inset-bulge,mix(a.y,b.y,u),mix(a.z,b.z,u)+inset*.5+bulge*.8]
    },8,24))
    else k.pair(t.pillar,sheetOf((u,v)=>{
      const y=mix(y0-.06,y1+(t.pillarSpan?.05:.02),v),q=(y-y0)/(y1-y0),a=[mix(o.screenHalf[0],o.screenHalf[1],q)-inset,mix(z0,z1,q)+inset] as const
      const s=(y-o.side[1])/(o.side[3]-o.side[1]),b=[mix(a[0],mix(o.side[0],o.side[2],s)-inset,span),mix(a[1],mix(o.sideZ[0],o.sideZ[1],s)+inset,span)] as const
      const bulge=Math.sin(u*Math.PI)*.022
      return [mix(a[0],b[0],u)-bulge,y,mix(a[1],b[1],u)+bulge*.8]
    },8,14))
    const px=(y:number)=>mix(o.side[0],o.side[2],(y-o.side[1])/(o.side[3]-o.side[1]))
    k.pair(t.pillar,sheetOf((u,v)=>{
      const y=mix(t.belt-.02,o.side[3]+.03,v)
      return [px(y)-.014-Math.sin(u*Math.PI)*.012,y,mix(o.post[0]-.01,o.post[1]+.01,u)]
    },4,10))
  }
}

// Front seats with headrests and the rear bench. Cloth in the middle, vinyl on
// the bolsters: the block is cut in two along them.
export function seats(k:Kit,t:Tub){
  const {x:sx,z,y,width:w,back:h,cloth,side,rear}=t.seat
  const split=(g:T.BufferGeometry,middle:(x:number,y:number,z:number)=>boolean,at:Placed)=>{
    const p=g.attributes.position,n=g.attributes.normal,sets:[number[],number[]][]=[[[],[]],[[],[]]]
    // Whole squares of the grid, six corners each, so the seam runs straight.
    for(let i=0;i<p.count;i+=6){
      const mean=(at:(c:number)=>number)=>[0,1,2,3,4,5].reduce((sum,c)=>sum+at(i+c),0)/6
      const [a,b]=sets[middle(mean(c=>p.getX(c)),mean(c=>p.getY(c)),mean(c=>p.getZ(c)))?0:1]
      for(let c=i;c<i+6;c++){a.push(p.getX(c),p.getY(c),p.getZ(c));b.push(n.getX(c),n.getY(c),n.getZ(c))}
    }
    for(const [i,[a,b]] of sets.entries()){
      if(!a.length)continue
      const part=new T.BufferGeometry()
      part.setAttribute('position',new T.Float32BufferAttribute(a,3));part.setAttribute('normal',new T.Float32BufferAttribute(b,3))
      k.add(i?side:cloth,part,at)
    }
  }
  const centre=w*.31
  for(const s of [-1,1]){
    const cx=sx*s,d=.5
    // Cushion: higher at the knees, hollow in the middle.
    split(pad(w,.17,d,.055,.036,p=>{
      if(p.y>0)p.y+=.026*smooth(Math.abs(p.x),centre-.03,centre+.05)-.018*Math.cos(Math.min(1,Math.abs(p.x)/centre)*Math.PI/2)-.02*smooth(p.z,-.15,.22)
    }),(x,yy)=>Math.abs(x)<centre&&yy>.02,[cx,y-.07,z-.06])
    // Welts along the seams between cloth and bolster.
    for(const q of [-1,1]){
      k.add(side,pipe([-.235,-.19,-.10,0,.10,.20].map(zz=>[q*centre,.085+.013-.012-.02*smooth(zz,-.15,.22)-(zz<-.2?.026:0),zz] as P3),.0042,6),[cx,y-.07,z-.06])
      k.add(side,pipe([-.42,-.3,-.1,.1,.3,.42].map(v=>[q*centre*(1-.17*smooth(v*h,h*.18,h*.5)),v*h,-.065-.014*(1-smooth(v*h,h*.3,h*.48))] as P3),.0042,6),[cx,y+h/2-.01,z+.27,.2])
    }
    // Backrest, narrower at the shoulders.
    split(pad(w,h,.13,.05,.036,p=>{
      p.x*=1-.17*smooth(p.y,h*.18,h*.5)
      if(p.z<0)p.z-=.032*smooth(Math.abs(p.x),centre-.03,centre+.05)*(1-smooth(p.y,h*.3,h*.48))-.014*Math.cos(Math.min(1,Math.abs(p.x)/centre)*Math.PI/2)
    }),(x,yy,zz)=>Math.abs(x)<centre&&zz<-.02&&yy<h*.42,[cx,y+h/2-.01,z+.27,.2])
    if(t.seat.head){
      split(pad(.27,.17,.10,.045,.03),(x,_,zz)=>Math.abs(x)<.1&&zz<0,[cx,y+h+.10,z+.375,.14])
      for(const q of [-.06,.06])k.add(steel,new T.CylinderGeometry(.0055,.0055,.09,8),[cx+q,y+h+.01,z+.35,.17])
    }
    k.add(satin,box(w-.1,Math.max(.03,y-.17-t.floor),.36),[cx,(y-.15+t.floor)/2,z-.02])
  }
  const bench=t.doorTop*2-.06
  split(pad(bench,.18,.48,.06,.06),(x,yy)=>Math.abs(Math.abs(x)-.32)<.21&&yy>.02,[0,y-.02,rear])
  split(pad(bench,h*.94,.14,.06,.06),(x,yy,zz)=>Math.abs(Math.abs(x)-.32)<.21&&zz<-.02&&yy<h*.36,[0,y+h*.46,rear+.27,.26])
  // Parcel shelf and what is left of the way to the rear window.
  k.add(t.carpet,sheetOf((u,v)=>[(u*2-1)*(t.doorTop+.02),mix(y+h*.9,t.openings.rear[0]-.015,Math.min(1,v*3)),mix(rear+.36,t.openings.rear[1],v)],12,8))
  k.add(t.carpet,sheetOf((u,v)=>[(u*2-1)*(t.doorTop+.04),mix(t.floor,y+h*.9,v),rear+.38],10,8))
  // Belts on the posts between the doors.
  const o=t.openings,px=o.side[2]+.012,pz=(o.post[0]+o.post[1])/2
  k.pair(satin,sheetOf((u,v)=>[mix(px,doorX(t,t.floor+.2)-.012,v)-.012,mix(o.side[3]-.10,t.floor+.18,v),pz-.022+u*.044],2,12))
  k.pair(satin,plate(.05,.07,.02,.01).rotateY(-Math.PI/2).translate(px-.01,o.side[3]-.09,pz))
}

export function pedals(k:Kit,t:Tub,cx:number){
  const z=t.firewall+.17,y=t.floor+.15
  for(const [i,x] of [-.115,-.005,.10].entries()){
    k.add(steel,pipe([[cx+x,y+.24,z-.10],[cx+x,y+.10,z-.045],[cx+x,y,z-.012]],.007,6))
    const w=i===2?.045:.06,h=i===2?.12:.055
    k.add(rubber,plate(w,h,.014,.008),[cx+x,y-(i===2?.03:0),z,-.5])
    for(let r=0;r<5;r++)k.add(rubber,box(w-.012,.004,.004),[cx+x,y-(i===2?.03:0)+(r-2)*h*.17,z+.015+(r-2)*h*.17*.54,-.5])
  }
}
export function levers(k:Kit,t:Tub,{x=0,z=-.24,top=.62,lean=.1,ball=satin,brake=true}:{x?:number;z?:number;top?:number;lean?:number;ball?:Finish;brake?:boolean}={}){
  const base=t.floor+t.tunnel
  // Folded boot, bent stick, a knob with the pattern of the gears.
  for(let i=0;i<5;i++)k.add(rubber,new T.CylinderGeometry(.052-i*.009,.062-i*.009,.022,18),[x,base+.012+i*.018,z-i*.004])
  const kit=new Kit(),rise=top-base
  kit.add(steel,pipe([[0,.05,-.012],[.004,rise/2+.02,-.01+lean*.3],[0,rise-.02,lean]],.0058,8))
  kit.add(ball,pad(.047,.062,.047,.021,.012),[0,rise+.004,lean+.004,.2])
  // The pattern of the gears in white on a bright collar.
  const ink:Finish=[0xe6e2d6,.5,0,0],lid=(g:T.BufferGeometry,px:number,pz:number)=>kit.add(ink,g,[px,rise+.0352-pz*.2,lean+.010+pz])
  for(const q of [-.0085,0,.0085])lid(box(.0016,.0012,.018),q,0)
  lid(box(.0186,.0012,.0016),0,0)
  kit.add(chrome,ring(.0155,.0022,8,24),[0,rise-.026,lean-.002,-Math.PI/2+.2])
  k.stick={kit,at:[x,base,z],knob:[0,rise+.004,lean+.004]}
  if(!brake)return
  k.add(satin,pipe([[x,base+.02,z+.44],[x,base+.10,z+.34],[x,base+.165,z+.21]],.0125,10))
  k.add(rubber,pipe([[x,base+.115,z+.312],[x,base+.142,z+.258],[x,base+.168,z+.205]],.0165,12))
  k.add(rubber,pad(.033,.033,.016,.013,.01),[x,base+.169,z+.204,.62]);k.add(satin,knob(.0065,.014,14),[x,base+.172,z+.198,.62+Math.PI])
  k.add(satin,pad(.05,.035,.12,.014),[x,base+.016,z+.42])
}

// What hangs on a door. `z` is where the hinge side ends.
export function doorFittings(k:Kit,t:Tub,{pull:grip,handle,winder,z,pocket=false,speaker=false,metal=satin}:{pull:P3;handle:Point;winder?:Point;z?:number;pocket?:boolean;speaker?:boolean;metal?:Finish}){
  const face=(finish:Finish,g:T.BufferGeometry,y:number,at:number,out=0,roll=0)=>{
    const [x,,,,turn]=onDoor(t,y,at,out)
    k.pair(finish,g.applyMatrix4(new T.Matrix4().makeRotationZ(roll)).applyMatrix4(new T.Matrix4().makeRotationY(turn!)).translate(x,y,at))
  }
  {
    // Armrest that swells out of the card, its hand hold behind.
    const [y,at,l]=grip
    face(satin,pad(l,.055,.052,.02,.02),y,at,.022)
    face(dark,pad(l*.55,.02,.02,.008,.01),y+.034,at,.018)
  }
  face(satin,frame(.12,.052,.007,.01,.012),handle[0],handle[1])
  face(dark,box(.107,.04,.002),handle[0],handle[1],.0015)
  face(metal,pad(.062,.017,.013,.006,.008),handle[0],handle[1]-.01,.009)
  if(winder){
    const [y,at]=winder
    face(satin,knob(.024,.016),y,at)
    face(metal,pipe([[0,0,.018],[.05,.018,.026],[.10,.04,.028]],.0068,8),y,at)
    face(satin,knob(.0125,.028,14),y+.04,at-.10,.024)
  }
  if(pocket)face(t.insert,pad(.46,.11,.05,.018,.04),t.floor+.14,z??-.1,.02)
  if(speaker){
    face(satin,ring(.066,.006,8,32),t.floor+.19,(z??-.1)-.3,.004)
    for(let i=-4;i<=4;i++)face(dark,box(2*Math.sqrt(.06**2-(i*.013)**2),.006,.003),t.floor+.19+i*.013,(z??-.1)-.3,.003)
  }
}

export function rimOf(k:Kit,{rim,tube,grip}:{rim:number;tube:number;grip:Finish}){
  // Finger dimples on the far side of the rim.
  const g=new T.TorusGeometry(rim,tube,16,112),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getY(i),p.getX(i)),z=p.getZ(i)
    if(z<0)p.setZ(i,z*(1+.16*Math.cos(a*56)))
  }
  k.add(grip,g.toNonIndexed())
}

// Column shroud, stalks and the key.
export function column(k:Kit,[x,y,z]:P3,tilt:number,shroud:Finish,stalks:readonly (readonly [side:number,rise:number])[]=[[-1,.02],[1,.02]]){
  const at=(dx:number,dy:number,dz:number):Placed=>[x+dx,y+dy*Math.cos(tilt)-dz*Math.sin(tilt),z+dy*Math.sin(tilt)+dz*Math.cos(tilt),tilt]
  k.add(shroud,pad(.105,.095,.20,.024,.03),at(0,-.012,-.145))
  k.add(shroud,new T.CylinderGeometry(.034,.044,.045,24).rotateX(Math.PI/2),at(0,0,-.045))
  for(const [side,rise] of stalks){
    k.add(satin,pipe([[side*.045,0,0],[side*.10,rise*.5,.006],[side*.165,rise,.022]],.0052,8),at(0,.004,-.10))
    k.add(satin,pad(.048,.017,.010,.0045,.012),[...at(side*.172,rise+.004,-.077).slice(0,3) as unknown as [number,number,number],tilt,0,side*.12])
  }
  k.add(chrome,knob(.013,.012,18),[x+.062,y-.045,z-.115,tilt*.4,.9])
  k.add(steel,plate(.022,.028,.003,.008),[x+.076,y-.049,z-.098,0,1.3])
}
