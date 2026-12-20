import {alefWing,alefStair,school71,stair71} from '../edu/threeSchoolPlans.ts'
import {floorAboveStairToe,riser,tread,type Staircase} from '../entrances.ts'
import {Face,type Vertex} from '../masonry.ts'
import {curve} from '../april.ts'
import {strip} from '../fittings.ts'
import type {Elevation,Point} from '../types.ts'
import type {Lod} from '../streamPolicy.ts'
import type {BuildingHooks,Place} from './place.ts'

const ivory=0xe2d6bd,stone=0xafa38e,wood=0x86563a,green=0x21563e

function flight(f:Face,s:Staircase,grade:Elevation,tint:number){
  const x=f.length*s.center,h=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,grade,s)
  for(let i=0;i<=s.count;i++){
    const d=s.landing+i*tread,w=s.width+i*(s.flare??.14),y=h-i*riser
    f.box(x,y-.34,w,.34,d,d+.02,tint,true)
    f.box(x,y-.042,w+.035,.047,d+.019,.06,0xc7ada0)
  }
  return {x,h}
}

function greenPorch(f:Face,grade:Elevation,lod:Lod){
  const {x,h}=flight(f,alefStair,grade,0xa85e51)
  f.box(x,h,1.84,2.45,.12,.16,0x163628)
  for(const side of [-1,1]){
    f.box(x+side*.432,h+.045,.844,2.33,.168,.08,green)
    f.box(x+side*1.23,h-1.18,.4,1.19,2.88,2.9,0xb6796c,true)
    f.box(x+side*1.23,h,.44,.065,2.9,2.94,0xd6a591,true)
    for(const d of [.38,2.49])f.box(x+side*1.23,h,.087,2.91,d,.088,green,true)
    if(!lod){
      f.box(x+side*.094,h+.93,.034,.34,.246,.081,0xc0ae83)
      strip(f,x+side*1.23,h+2.24,x+side*.57,h+2.87,2.49,.067,green)
    }
  }
  f.box(x,h+2.8,3.36,.125,2.78,2.86,0x3f5246,true)
  f.box(x,h+2.92,3.48,.089,2.86,2.91,0xc6c7c0,true)
  if(!lod)for(let j=-6;j<=6;j++)f.box(x+j*.25,h+3,.029,.023,2.86,2.87,0xa6a89e)
}

const alef:BuildingHooks={facade({building,ring,b,bottom,top,y,lod,elevation}){
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const court=a===building.p[0],blank=w<11
    f.panel(m,bottom,w,top-bottom,0,0xdfd0b6,b.brick,3.3)
    f.box(m,bottom,w,y+.52-bottom,.044,.06,0x8a8070)
    f.box(m,top-.21,w+.09,.23,.19,.25,0x8e8678,true)
    if(!blank){
      for(let j=0;j<3;j++)f.panel(m,top-.66-j*.19,w,.098,.012,0xbd8463,b.brick)
      const bay=w/11
      for(let k=0;k<11;k++)for(let row=0;row<2;row++){
        const x=(k+.5)*bay
        if(court&&!row&&Math.abs(x-w*alefStair.center)<2)continue
        const sill=y+.93+row*(top-y-.66)/2,wide=row||k>4
        const width=wide?1.85:1.03
        f.pane(x,sill,width,1.73,.061,wide?4:5,0xd6d6cc)
        if(lod===2)continue
        f.box(x,sill-.07,width+.18,.08,.153,.18,0x938775)
        f.panel(x,sill+1.58,width+.08,.18,.077,row?0xe3e1d8:green)
        if(!lod&&row&&k<5)for(let t=-4;t<=4;t++)f.panel(x+t*.196,sill,.024,1.73,.102,0xcecfc6)
      }
    }
    if(court)greenPorch(f,elevation,lod)
  }
  return true
}}

// The ridge lantern is centred over the boulevard wing, behind the eaves.
// Build four sides so the courtyard sees the same roof and finial.
function lantern(f:Face,top:number,lod:Lod){
  const at=(s:number,d:number):Point=>[f.x+f.u*(f.length/2+s)+f.v*d,f.z+f.v*(f.length/2+s)-f.u*d]
  const p=[at(-1.85,5),at(1.85,5),at(1.85,8.7),at(-1.85,8.7)]
  for(let i=0;i<4;i++){
    const g=new Face(p[i],p[(i+1)%4],f.batches)
    g.box(1.85,top-.13,3.7,3.6,0,.09,0xc4b69c)
    for(const h of [.46,3.31])g.box(1.85,top+h,4.03,.2,.24,.31,ivory,true)
    g.panel(1.85,top+1.17,1.14,1.66,.026,0x5e5046)
    if(lod<2){
      g.pane(1.85,top+1.22,1.04,1.56,.046,4)
      curve(g,1.85,top+2.74,.59,.074,.12,ivory)
    }
    const peak:Vertex=[1.85,top+4.82,-1.85]
    g.poly([-.28,top+3.48,.28],[3.98,top+3.48,.28],peak,peak,0x68574a)
  }
  f.box(f.length/2,top+4.68,.074,2.85,-6.81,.074,0x49453e,true)
}

function schoolEntry(f:Face,grade:Elevation,lod:Lod){
  const {x,h}=flight(f,stair71,grade,0x826659)
  f.box(x,h,2.48,2.96,.13,.19,stone)
  f.box(x,h,2.08,2.75,.18,.14,ivory)
  for(const s of [-1,1]){
    f.pane(x+s*.49,h+.32,.85,1.83,.202,4)
    if(!lod)f.box(x+s*.1,h+.89,.035,.32,.274,.088,wood)
  }
  f.pane(x,h+2.28,1.87,.38,.21,7)
  f.box(x,h+2.89,2.83,.17,.46,.51,ivory,true)
}

const gymnasium:BuildingHooks={facade({building,b,ring,top,y,bottom,lod,elevation}){
  const rise=(top-y-.66)/4
  for(const [edge,a] of ring.entries()){
    const f=new Face(a,ring[(edge+1)%ring.length],b),w=f.length,m=w/2
    const front=a===building.p[7],n=front?21:Math.floor(w/3.2)
    const bay=(w-.94)/Math.max(1,n)
    f.panel(m,bottom,w,top-bottom,0,0xc9baa0,b.stucco,3.15)
    f.box(m,bottom,w,y+.58-bottom,.09,.12,0x864d3c)
    f.box(m,top-.39,w+.44,.26,.42,.56,ivory,true)
    f.box(m,y+3*rise+.22,w,.22,.36,.42,stone)
    f.box(m,y+3*rise+.42,w,.11,.42,.48,ivory)
    if(w<6)continue
    for(let i=0;i<n;i++){
      const x=.47+(i+.5)*bay
      if(front&&i%3===0)f.box(x-bay/2,y+.51,.46,3*rise-.26,.25,.29,0xb7aa93)
      for(let j=0;j<4;j++){
        if(front&&i===2&&!j)continue
        const h=y+j*rise,base=h+.91
        f.box(x,base-.09,2.05,2.28,.06,.08,stone)
        f.pane(x,base,1.81,2.05,.081,1+3*((i+j)%4),0xb3b2a4)
        if(lod===2)continue
        f.box(x,base-.084,2.01,.094,.22,.23,0x928674)
        for(const t of [-.89,.09,.89])f.panel(x+t,base,.072,2.06,.106,wood)
        f.panel(x,base+1.54,1.82,.099,.112,wood)
        if(!front)continue
        if(j===1||j===2){
          if(i%3===1){
            for(const s of [-1,1])for(const k of [-1,1])
              strip(f,x+s*.61,h+.25,x,h+.25+k*.54,.098,.071,0x9b8c73)
          }else curve(f,x,h+.25,.55,.1,.077,0x9b8c73,0,2*Math.PI)
        }
        if(!j&&!lod)for(let k=-4;k<=4;k++)f.panel(x+k*.195,base,.032,2.07,.14,0x514d47)
      }
    }
    if(front){
      schoolEntry(f,elevation,lod)
      lantern(f,top,lod)
    }
  }
  return true
}}

export const place:Place={name:'schoolCourts',buildings:[[alefWing,alef],[school71,gymnasium]]}
