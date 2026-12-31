import {Face,type Vertex} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import {awningPosts,counters,hall,tent,tentLegs} from './scenery/borodynskyiMarket.ts'
import type {BuildingHooks,Place} from './place.ts'

const white=0xeeeae0,steel=0x575655,stone=0xada79b,glass=0x344148,tin=0x8b9193

function door(f:Face,x:number,y:number){
  f.box(x,y,1.94,2.51,.112,.13,white)
  for(const side of [-1,1]){
    f.panel(x+side*.45,y+.05,.84,2.33,.13,0x242526)
    f.box(x+side*.13,y+.93,.045,.51,.21,.09,white,true)
  }
}

function canopy(f:Face,y:number){
  const legs=tentLegs(f.length),x=f.length-tent.along
  const point=([a,d]:number[],r:number,h:number):Vertex=>[x+(a-x)*r,y+h,tent.depth+(d-tent.depth)*r]
  for(const [i,a] of legs.entries()){
    const b=legs[(i+1)%4]
    f.box(a[0],y-.63,.075,2.96,a[1]+.0375,.075,0x833531,true)
    f.poly(point(a,1.05,2.14),point(b,1.05,2.14),point(b,1.05,2.38),point(a,1.05,2.38),0xb65751)
    f.poly(point(a,1.05,2.38),point(b,1.05,2.38),point(b,.4,3.08),point(a,.4,3.08),0xf4c5ac)
    f.poly(point(a,.4,3.08),point(b,.4,3.08),point(b,0,3.93),point(a,0,3.93),0xd98577)
  }
}

function frontage(f:Face,y:number,lod:number){
  const x=f.length-31
  canopy(f,y)
  // The central glazed section rises above both wings. Continue its
  // monitor back over the roof so it has a silhouette from the turnaround.
  f.box(x,y+6.83,12.6,1.93,.05,17,steel,true)
  f.box(x,y+8.66,12.88,.16,.22,17.4,tin,true)
  f.box(x,y+7.56,12.28,1.12,.23,.19,0xf3d378,true)
  f.text('БОРОДИНСЬКИЙ РИНОК',x,y+7.62,.99,.25,0x923627)
  f.panel(x,y+.12,32.7,.71,.045,0x99654d)
  f.panel(x,y+.78,32.7,4.78,.055,white)
  for(let i=-13;i<=13;i++){
    const u=x+i*1.2
    if(i===0)door(f,x,y)
    else if(lod===2)f.panel(u,y+.86,1.1,2.48,.08,glass)
    else displayGlass(f,u,y+.86,1.1,2.48,0,[(i+13)%9,9,10.8],false,.08)
    f.panel(u,y+3.46,1.1,.89,.08,glass)
    f.panel(u,y+4.46,1.1,1,.08,0x434e56)
    if(i===0)f.panel(x,y+2.56,1.12,.76,.125,glass)
    if(!lod&&i)f.panel(u,y+1.59,1.15,.06,.106,white)
  }
  for(const side of [-1,1])f.box(x+side*6.28,y+.17,.44,7.38,.19,.16,white)
  for(let i=-14;i<=24;i++){
    const u=x+i*1.2
    if(u<.56||u>f.length-.56)continue
    const h=Math.abs(i)<5?1.94:1.33
    f.panel(u,y+5.61,1.15,h,.079,i%3===0?0x848b8e:0x95999a)
    if(!lod)f.box(u-.58,y+5.56,.057,h+.07,.14,.1,steel)
  }
  if(lod===2)return
  for(const [u,colour] of [[x-8.9,0x325968],[x+9.9,0xbacabb]] as const){
    f.box(u,y+4.47,5.2,.96,.2,.17,colour,true)
    f.panel(u,y+4.58,4.78,.064,.22,white)
  }
  for(let i=0;i<=16;i++){
    const u=.28+i*2.94
    f.box(u,y+6.94,.049,.6,.08,.05,steel,true)
  }
  f.box(f.length/2,y+7.48,f.length,.055,.08,.06,steel,true)
  f.box(x,y+2.49,2.72,.11,.76,.75,steel,true)
}

function wing(f:Face,y:number,lod:number){
  const x=f.length/2
  f.box(x,y+3.17,f.length+.14,1.12,.22,.23,0xa19888,true)
  for(let i=0;i<7;i++){
    const u=1.18+i*2.74
    if(i===5){door(f,u,y);continue}
    f.panel(u,y+.92,1.45,2.14,.044,white)
    f.panel(u,y+.99,1.28,1.96,.06,glass)
    f.panel(u,y+2.29,1.36,.065,.074,white)
    f.box(u,y+.85,1.59,.08,.18,.2,stone)
  }
  if(!lod)for(let i=.28;i<f.length;i+=.32)f.panel(i,y+.1,.018,.72,.028,steel)
}

const market:BuildingHooks={replace({building,b,elevation,lod,cap}){
  const p=building.p
  if(p.length!==8)return false
  const grade=p.map(a=>elevation(...a)),bottom=Math.min(...grade)-.45
  const y=grade[3]+.14,top=y+7.02,low=y+4.28
  cap(b,[p[0],p[1],p[2],p[3],p[7]],top,tin)
  cap(b,p.slice(3),low,tin)
  const seam=new Face(p[7],p[3],b)
  seam.panel(seam.length/2,low,seam.length,top-low,0,stone)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w/2
    const annex=i>=3&&i<=6,h=annex?low:top
    f.panel(x,bottom,w,h-bottom,0,annex?0xabb0b2:stone,annex?b.plain:b.brick)
    f.box(x,h-.12,w+.07,.15,.16,.19,steel,true)
    if(i===2)frontage(f,y,lod)
    if(i===4)wing(f,grade[4]+.04,lod)
    if(i===3){
      for(const [u,d] of awningPosts)f.box(u,y-.65,.075,3.36,d+.0375,.075,steel,true)
      f.box(x,y+2.69,w,.12,4.2,4.23,0xd2bd8f,true)
      f.box(x,y+2.51,w,.19,4.2,.07,0xbfa477,true)
      for(let j=0;j<4;j++)f.pane(2+j*2.9,y+.85,1.9,1.61,.048,4,white)
    }
    if(!annex&&i!==2&&lod!==2)for(let s=.4;s<w;s+=6)f.box(s,bottom,.25,h-bottom,.17,.19,stone)
  }
  return true
}}

const booth:BuildingHooks={replace({building,b,elevation,lod,cap}){
  const p=building.p,y=elevation(...p[0]),top=y+2.6
  cap(b,p,top,tin)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w/2
    f.panel(x,y-.4,w,3,0,white)
    f.box(x,top-.12,w+.2,.15,.18,.21,0xbab5a6,true)
    if(i===0){
      f.panel(x,y+.88,w-.4,1.27,.05,glass)
      f.box(x,y+.81,w-.29,.1,.39,.4,0x527580,true)
      f.box(x,y+2.17,w+.05,.09,.82,.86,0xe3d3ac,true)
      f.panel(x,y-.2,w,1,.03,building.id===counters[0]?0x5385a4:stone)
    }else if(!lod)for(let t=.09;t<w;t+=.17)f.panel(t,y,.02,2.45,.013,0xbcbab6)
  }
  return true
}}

export const place:Place={name:'borodynskyi-market',buildings:[[hall,market],...counters.map(id=>[id,booth] as const)]}
