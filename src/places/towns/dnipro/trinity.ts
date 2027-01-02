import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {domeCross,domeProfile,halfDisc,tangent,turned,type Axis} from '../../../turnedForms.ts'
import type {Point} from '../../../types.ts'
import type {Place} from '../../place.ts'
import {keel} from './parts/keel.ts'
import {arch,archivolt,band,bays,gable,loop,mass,wall,type Span} from './parts/massing.ts'

// Trinity Cathedral from a street photo of the 2010s. The bell tower stands on the
// short south-west arm of the mapped plan. Heights are estimated from the photo.
const cream=0xeadfa6,white=0xf7f5ee,green=0x2c8052,roof=0x3c7d57,gold=0xd4af37,dark=0x39424a,louvre=0x7b6450,stone=0xa9a69e
const middle=7.3

type Lod=0|1|2

/** Two storeys of arched openings between white pilasters. Each listed side stays blank. */
function storeys(f:Face,span:Span,front:number,back:number,y:number,lod:Lod,blind:readonly number[]){
  const walls=mass(f,span,front,back,y-2.5,y+11,cream,roof)
  band(f,span,front,back,y-2.5,3.3,.2,white)
  band(f,span,front,back,y+6.2,.45,.3,white)
  band(f,span,front,back,y+10.3,.7,.45,white)
  for(const [side,g] of walls.entries()){
    if(blind.includes(side)||g.length<5)continue
    for(const x of [.55,g.length-.55])g.box(x,y+.8,1,9.5,.16,.16,white)
    for(const [i,x] of bays(1.2,g.length-1.2,Math.max(1,Math.round((g.length-2.4)/3))).entries()){
      arch(g,x,y+1.9,1.25,3.1,.06,dark,lod===2?3:8)
      arch(g,x,y+7.3,1.15,2.2,.06,i%2?dark:white,lod===2?3:8)
      if(lod===2)continue
      archivolt(g,x,y+4.38,.64,.88,.16,.16,white,8)
      archivolt(g,x,y+8.93,.6,.8,.16,.16,white,8)
      if(lod===0){
        for(const q of [-.76,.76])g.box(x+q,y+1.9,.22,2.5,.12,.12,white)
        if(i%2===0)arch(g,x,y+7.4,.9,2,.07,cream)
        for(const h of [2.7,3.5,4.3])g.panel(x,y+h,1.15,.05,.08,white)
        g.panel(x,y+1.95,.05,2.95,.08,white)
      }
    }
  }
  return walls
}

/** A round drum with arched windows, a cornice and a dome that ends in a point. */
function drum(f:Face,at:Axis,r:number,y0:number,y1:number,rise:number,n:number,col:number,lod:Lod,cross=3.2){
  const seg=lod===2?12:lod===1?24:40,h=y1-y0
  turned(f,at,[[r,y0],[r,y1]],seg,cream)
  turned(f,at,[[r+.25,y0],[r+.25,y0+h*.12],[r,y0+h*.14]],seg,white)
  turned(f,at,[[r,y1-.7],[r+.35,y1-.5],[r+.35,y1-.25],[r+.6,y1],[r,y1+.1]],seg,white)
  for(let i=0;i<n;i++){
    const g=tangent(f,at,r,2*Math.PI*(i+.5)/n),w=Math.min(1.5,r*.38)
    arch(g,0,y0+h*.22,w,h*.56,.1,i%2&&n===8&&r>4?cream:dark,lod===2?3:8)
    if(lod===2)continue
    archivolt(g,0,y0+h*.78-w/2,w/2,w/2+.26,.2,.3,white,8)
    for(const s of [-1,1])g.box(s*(w/2+.13),y0+h*.2,.26,h*.58-w/2,.2,.3,white)
  }
  // The shell swells past the drum before it closes.
  const shell=([[1.02,0],[1.1,.1],[1.13,.22],[1.07,.35],[.91,.48],[.68,.6],[.45,.71],[.26,.82],[.12,.93],[.05,1.05]] as const)
    .filter((_,i)=>lod<2||i%3===0).map(([q,h])=>[q*r,y1+.05+h*rise] as const)
  turned(f,at,shell,seg,col,col===gold?.08:.04)
  turned(f,at,domeProfile(.42,y1+rise+.2,.5,3,.05),8,gold)
  domeCross(f,at,y1+rise+.5,y1+rise+.5+cross,8,gold)
}

/** A square with cut corners, in the frame of the front. */
const chamfered=(x:number,d:number,half:number,cut:number):Point[]=>[
  [x-half+cut,d+half],[x+half-cut,d+half],[x+half,d+half-cut],[x+half,d-half+cut],
  [x+half-cut,d-half],[x-half+cut,d-half],[x-half,d-half+cut],[x-half,d+half-cut]]

function belfry(f:Face,y:number,lod:Lod){
  const at:Axis=[middle-.1,-7.2],[x,d]=at
  const tier=(half:number,cut:number,low:number,high:number,out:number)=>{
    const ring=chamfered(x,d,half,cut)
    for(const g of loop(f,ring))g.panel(g.length/2,low,g.length,high-low,0,cream)
    for(const [q,h,o] of [[low,.7,.2],[high-.8,.35,.25],[high-.35,.35,out]] as const){
      const moulding=chamfered(x,d,half+o,cut+o*.4)
      for(const g of loop(f,moulding))g.panel(g.length/2,q,g.length,h,0,white)
      const [a,b,c,e,i,j,k,l]=moulding.map(([s,t]):[number,number,number]=>[s,q+h,t])
      f.poly(a,b,c,l,white);f.poly(l,c,e,k,white);f.poly(k,e,i,j,white)
      if(o===out){const under=moulding.map(([s,t]):[number,number,number]=>[s,q,t]);f.poly(under[7],under[2],under[1],under[0],white,.7);f.poly(under[6],under[3],under[2],under[7],white,.7);f.poly(under[5],under[4],under[3],under[6],white,.7)}
    }
    return loop(f,ring).filter(g=>g.length>half)
  }
  for(const g of tier(5.7,1.5,y+11,y+22,.55)){
    const c=g.length/2
    arch(g,c,y+13.3,2.7,6.3,.05,louvre,lod===2?4:12)
    for(const q of [.35,g.length-.35])g.box(q,y+11.7,.6,9.5,.18,.18,white)
    if(lod===2)continue
    archivolt(g,c,y+18.25,1.36,1.8,.25,.25,white)
    for(const s of [-1.58,1.58])g.box(c+s,y+13.1,.44,5.2,.25,.25,white)
    if(lod===0)for(let q=13.6;q<18.4;q+=.34)g.box(c,y+q,2.6,.07,.12,.07,0x5d4a3b)
  }
  // Round oculi under semicircular gables.
  for(const g of tier(5.3,1.5,y+22,y+25.2,.15)){
    const c=g.length/2,r=Math.min(3,c)
    halfDisc(g,c,y+25.1,r,.3,cream,lod===2?8:20)
    archivolt(g,c,y+25.1,r-.5,r+.1,.5,1.6,white,lod===2?8:20)
    for(const [q,z,col] of [[1.05,.42,white],[.78,.46,dark]] as const){
      halfDisc(g,c,y+25,q,z,col,lod===2?6:14)
      for(let k=0,n=lod===2?6:14;k<n;k++){
        const a=Math.PI+Math.PI*k/n,b=Math.PI+Math.PI*(k+1)/n
        g.poly([c,y+25,z],[c+q*Math.cos(a),y+25+q*Math.sin(a),z],[c+q*Math.cos(b),y+25+q*Math.sin(b),z],[c,y+25,z],col)
      }
    }
    for(const q of [.3,g.length-.3])g.box(q,y+22.6,.5,2.6,.16,.16,white)
  }
  turned(f,at,[[5.2,y+25],[4.4,y+27.6],[4.4,y+28]],lod===2?12:40,cream)
  drum(f,at,4.3,y+27.6,y+34.4,6.6,8,gold,lod,2.6)
}

function house(f:Face,deep:number,y:number,lod:Lod){
  const w=f.length,span:Span=[0,w]
  const walls=mass(f,span,0,-deep,y-1.5,y+4.5,white)
  band(f,span,0,-deep,y-1.5,2,.12,0x6d7076)
  band(f,span,0,-deep,y+3.9,.6,.35,white)
  for(const g of walls)for(const x of bays(.5,w-.5,3)){
    if(x>g.length-.6)continue
    arch(g,x,y+1,1,1.9,.04,dark,lod===2?3:8)
    if(lod===2)continue
    for(const s of [-.68,.68])g.box(x+s,y+.9,.22,1.7,.2,.2,white)
    keel(g,x,y+2.65,1.75,1.15,.2,.2,white,white)
    keel(g,x,y+2.8,1,.7,.22,.02,0xd5d1c4,white)
  }
  const e=.5,t=y+6.5,l=-e,r=w+e,a=e,b=-deep-e,m:[number,number,number]=[w/2-.6,t,-deep/2],n:[number,number,number]=[w/2+.6,t,-deep/2],h=y+4.45
  f.poly([l,h,a],[r,h,a],n,m,green);f.poly([r,h,a],[r,h,b],n,n,green)
  f.poly([r,h,b],[l,h,b],m,n,green);f.poly([l,h,b],[l,h,a],m,m,green)
}

export const place:Place={name:'dnipro-trinity',buildings:[[81127799,{replace({b,building:{p},elevation,lod}){
  const f=new Face(p[2],p[1],b),w=f.length,nave:Span=[0,w],body:Span=[-6.8,21.7]
  const y=Math.max(elevation(...p[1]),elevation(...p[2]),elevation(...inward(f,middle,-58)))+.9
  storeys(f,nave,0,-21.2,y,lod,[0,2])
  storeys(f,body,-21,-58.6,y,lod,[])
  // The square foot of the tower, a little proud of the nave behind it.
  const foot:Span=[-.25,w+.25]
  band(f,foot,.25,-14.6,y+11,.5,.2,white)
  for(const g of mass(f,foot,.25,-14.6,y-2.5,y+11,cream)){
    for(const x of [.7,g.length-.7])g.box(x,y-1,1.3,11.4,.3,.3,white)
    g.box(g.length/2,y+6.2,g.length,.5,.35,.35,white);g.box(g.length/2,y+10.2,g.length,.8,.45,.45,white)
  }
  const portal=wall(f,[foot[0],.25],[foot[1],.25]),c=portal.length/2
  arch(portal,c,y,4.4,5.9,.08,white,14);arch(portal,c,y,3,4.9,.12,dark,14)
  if(lod<2)archivolt(portal,c,y+3.4,1.52,2.2,.4,.4,white,14)
  for(const x of [c-3.6,c,c+3.6]){
    arch(portal,x,y+7.2,1.7,2.6,.08,white,8);arch(portal,x,y+7.35,1.15,2.15,.12,x===c?0x6f88a0:dark,8)
  }
  for(const g of [wall(f,[foot[1],.25],[foot[1],-14.6]),wall(f,[foot[0],-14.6],[foot[0],.25])])for(const x of bays(1.6,g.length-1.6,3)){
    arch(g,x,y+1.9,1.25,3.1,.06,dark,lod===2?3:8);arch(g,x,y+7.3,1.15,2.2,.06,x===g.length/2?dark:white,lod===2?3:8)
    if(lod<2){archivolt(g,x,y+4.38,.64,.88,.16,.16,white,8);archivolt(g,x,y+8.93,.6,.8,.16,.16,white,8)}
  }
  if(lod===0)markDoor(portal,'door',c,y,{name:'Троїцький собор'})
  for(let i=0;i<5;i++)portal.box(c,y-2.5,6+i*.7,2.4-i*.18,.5+i*.38,.5+i*.38,stone,true)
  belfry(f,y,lod)
  // Green roofs over the body, a gable on each face and the five domes.
  const back=-58.6,deep=-39.8
  gable(f,[2,12.8],-20.9,back,y+11,3,cream,roof,.4)
  const right=wall(f,[21.7,-21],[21.7,back])
  gable(right,[13.4,24.2],.1,-28.6,y+11,3,cream,roof,.4)
  drum(f,[middle+.15,deep],5.5,y+12,y+20.4,9,12,gold,lod,3.2)
  for(const x of [-1.6,16.5])for(const d of [-26.6,-53])drum(f,[x,d],3.1,y+11,y+17,4.3,8,green,lod,2.6)
  return true
}}],
// The mapped ring is the roof of the central drum, drawn with the church.
[81127810,{replace:()=>true}],
[81127812,{replace({b,building:{p},elevation,lod}){
  house(new Face(p[0],p[3],b),Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),Math.max(...p.map(q=>elevation(...q)))+.4,lod)
  return true
}}]]}
