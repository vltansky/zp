import {markDoor} from '../../../doorways.ts'
import {Face,type Batches} from '../../../masonry.ts'
import {domeProfile,halfDisc,tangent,turned} from '../../../turnedForms.ts'
import type {Elevation,Point} from '../../../types.ts'
import type {Place} from '../../place.ts'
import {archedWindow,bays,dentils,framedWindow,type Lod} from './parts/openings.ts'
import {hippedRoof} from './parts/roofs.ts'

// Forms from the written survey at zabytki.in.ua/uk/2933. It names no colours: the cream
// wall follows the map tag. The lengths of the two annexes are estimated.
const wall=0xe2d4a9,trim=0xf1ecdf,stone=0xcabb92,roof=0x6f6f6c,iron=0x2f3132,leaf=0x5b4033
const annex=0xd6cfba
const westLength=30,storeys=[5.1,9.3] as const,eave=13.4

/** Arched window under a keystone, between blocks of the mixed rustication. */
function groundBay(f:Face,x:number,y:number,lod:Lod){
  archedWindow(f,x,y+1,1.5,3,.07,lod,{frame:trim,band:.24,pane:2})
  if(lod===2)return
  f.box(x,y+3.9,.34,.55,.24,.24,trim)
  if(!lod)for(let j=0;j<5;j++)for(const s of [-1,1])f.box(x+s*(j%2?1.32:1.4),y+.7+j*.72,j%2?.5:.66,.5,.12,.12,j%2?trim:stone)
}

/** One niche holds the windows of both upper floors, with a patterned panel between them. */
function niche(f:Face,x:number,y:number,w:number,lod:Lod,idx:number){
  const low=y+storeys[0],top=y+storeys[1]+2.75
  f.panel(x,low-.25,w+.75,top-low+.25,.04,stone)
  for(const h of storeys)f.pane(x,y+h,w,2.35,.07,idx)
  if(lod===2)return
  for(const s of [-1,1])f.box(x+s*(w/2+.45),low-.3,.2,top-low+.35,.16,.16,trim)
  f.box(x,top,w+1.1,.18,.2,.2,trim)
  f.box(x,low-.42,w+1.2,.16,.26,.26,trim)
  const m=y+8.4
  f.panel(x,m-.55,w+.3,1.1,.08,trim)
  if(lod)return
  f.poly([x-w*.4,m,.1],[x,m-.42,.1],[x+w*.4,m,.1],[x,m+.42,.1],wall)
  f.poly([x-w*.2,m,.12],[x,m-.2,.12],[x+w*.2,m,.12],[x,m+.2,.12],stone)
}

/** Belt, a frieze of sunk panels and the profiled cornice. */
function bands(f:Face,y:number,lod:Lod,from=0,to=f.length,d=0){
  const m=(from+to)/2,w=to-from
  f.box(m,y+4.55,w,.24,d+.22,.22,trim)
  f.box(m,y+12.1,w,.12,d+.1,.1,trim)
  if(!lod)for(const x of bays(from,to,Math.max(1,Math.round(w/1.5))))f.panel(x,y+12.32,1.1,.42,d+.03,stone)
  f.box(m,y+12.86,w+.2,.2,d+.26,.3,trim)
  f.box(m,y+13.06,w+.5,.34,d+.55,.65,trim)
  if(lod<2)dentils(f,from,to,y+12.66,.2,d,.2,trim)
}

function portal(f:Face,x:number,y:number,ground:number,lod:Lod){
  const sill=ground+.14,h=y+3.9-sill
  f.box(x,ground-1,3.3,1.14,1,1,0x9b978e)
  for(const s of [-1,1])f.box(x+s*1.35,sill,.55,h+.5,.42,.42,trim)
  f.box(x,y+4.1,3.9,.34,.6,.6,trim)
  f.panel(x,sill,1.9,h,.1,leaf)
  f.pane(x,sill,1.7,2.3,.14,12,0xb98a76)
  halfDisc(f,x,sill+2.6,.85,.14,0x2b3338,[12,8,4][lod])
  if(!lod)markDoor(f,'door',x,sill)
}

/** The stepped pediment around its arched attic opening. */
function steppedGable(f:Face,x:number,y:number,lod:Lod){
  const steps=[[7.4,.9],[5.8,.9],[4.1,1],[2.2,.7]] as const
  let base=y+eave
  for(const [w,h] of steps){
    f.box(x,base,w,h,.3,.7,wall,true)
    f.box(x,base+h-.02,w+.3,.2,.45,1,trim,true)
    base+=h+.14
  }
  archedWindow(f,x,y+eave+.45,1.7,2.5,.34,lod,{frame:trim,band:.26,pane:3})
}

function westFront(f:Face,y:number,lod:Lod,elevation:Elevation){
  const l=f.length-.6,xs=bays(0,l,9),centre=xs[4]
  for(const [i,x] of xs.entries()){
    if(i===4)portal(f,x,y,elevation(f.x+x*f.u,f.z+x*f.v),lod)
    else groundBay(f,x,y,lod)
    niche(f,x,y,1.35,lod,i%3)
  }
  bands(f,y,lod)
  for(const s of [-1,1])f.box(centre+s*l/6,y+4.8,.5,8.1,.24,.24,trim)
  steppedGable(f,centre,y,lod)
}

function southFront(f:Face,y:number,lod:Lod){
  for(const [i,x] of bays(.8,f.length,7).entries()){
    groundBay(f,x,y,lod)
    niche(f,x,y,1.35,lod,i%3)
  }
  bands(f,y,lod)
}

function railing(f:Face,w:number,y:number,d:number,lod:Lod){
  f.box(0,y-.2,w,.2,d+.95,.95,trim)
  const side=(s:number)=>new Face([f.x+s*w/2*f.u-.9*f.v,f.z+s*w/2*f.v+.9*f.u],[f.x+s*w/2*f.u,f.z+s*w/2*f.v],f.batches)
  if(lod===2){f.panel(0,y,w,.9,d+.9,iron);return}
  f.box(0,y+.95,w,.06,d+.92,.06,iron,true)
  f.box(0,y+.06,w,.05,d+.92,.05,iron,true)
  const n=lod?6:16
  for(const x of bays(-w/2,w/2,n))f.box(x,y,.035,.98,d+.91,.035,iron,true)
  if(!lod)for(const x of bays(-w/2,w/2,5))for(const inner of [.14])halfDisc(f,x,y+.3,.22,d+.92,iron,8,inner)
  for(const s of [-1,1]){
    const e=side(s)
    e.box(.45,y+.95,.9,.06,.03,.06,iron,true)
    for(const x of bays(0,.9,lod?2:5))e.box(x,y,.035,.98,.02,.035,iron,true)
  }
}

/** The rounded corner: three bays on the curve, a balcony on each floor, a dome on a low drum. */
function roundCorner(f:Face,y:number,bottom:number,lod:Lod){
  const axis=[f.length/2,-2.6] as const,r=Math.hypot(f.length/2,2.6)+.12,seg=[32,20,16][lod]
  turned(f,axis,[[r,bottom],[r,y+13.3]],seg,wall)
  turned(f,axis,[[r+.05,bottom],[r+.05,y+.6]],seg,0x9b978e)
  for(const [a,b,out] of [[4.55,4.79,.22],[12.1,12.22,.1],[12.86,13.06,.26],[13.06,13.4,.55]])
    turned(f,axis,[[r,y+a],[r+out,y+a],[r+out,y+b],[r-1,y+b+.02]],seg,trim)
  turned(f,axis,[[r+.5,y+13.38],[r-.55,y+13.75]],seg,roof)
  turned(f,axis,[[r-.55,y+13.4],[r-.55,y+15]],seg,wall)
  turned(f,axis,[[r-.55,y+14.9],[r-.25,y+15],[r-.25,y+15.22],[r-.6,y+15.3]],seg,trim)
  turned(f,axis,domeProfile(r-.4,y+15.25,3.1,[8,5,3][lod],.3),seg,roof)
  turned(f,axis,[[.32,y+18.2],[.42,y+18.5],[.16,y+18.9],[.07,y+19.1],[.05,y+20],[0,y+20.1]],[10,6,4][lod],roof)
  for(const k of [-1,0,1]){
    const s=tangent(f,axis,r,Math.PI/2-k*.56)
    groundBay(s,0,y,lod?lod:1)
    niche(s,0,y,1.15,lod,k+1)
    if(lod<2)framedWindow(tangent(f,axis,r-.55,Math.PI/2-k*.56),0,y+13.95,.9,.7,.04,1,trim,1)
  }
  const front=tangent(f,axis,r,Math.PI/2)
  for(const h of storeys)railing(front,2.7,y+h-.1,0,lod)
}

/** Unornamented wall: the survey calls both annexes plain, and no source shows the yards. */
function plainWall(f:Face,y:number,base:number,levels:readonly number[],top:number,tint:number,lod:Lod){
  f.panel(f.length/2,base,f.length,top-base,0,tint)
  if(f.length>3)for(const [i,x] of bays(0,f.length,Math.max(1,Math.round(f.length/3))).entries())
    for(const h of levels)if(y+h>base+.2&&y+h+1.6<top)framedWindow(f,x,y+h,1.3,1.55,.03,lod?2:1,trim,(i+h|0)%3)
  f.box(f.length/2,top-.05,f.length+.2,.24,.14,.4,trim)
}

const along=(a:Point,b:Point,d:number):Point=>{
  const l=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l]
}
/** Where the line through a and b meets the one through c and d. */
function crossing(a:Point,b:Point,c:Point,d:Point):Point{
  const u=b[0]-a[0],v=b[1]-a[1],p=d[0]-c[0],q=d[1]-c[1]
  const t=((c[0]-a[0])*q-(c[1]-a[1])*p)/(u*q-v*p)
  return [a[0]+u*t,a[1]+v*t]
}

function block(b:Batches,ring:readonly Point[],draw:(f:Face,i:number)=>void){
  for(const [i,a] of ring.entries())draw(new Face(a,ring[(i+1)%ring.length],b),i)
}

export const place:Place={name:'mariupolHotelSpartak',buildings:[[253307734,{
  shell({building,b,bottom,cap,lod,elevation}){
    const p=building.p
    if(p.length!==9)return false
    const cut=along(p[8],p[0],westLength),yard=crossing(cut,[cut[0]+p[1][0]-p[0][0],cut[1]+p[1][1]-p[0][1]],p[1],p[2])
    const split=crossing(p[4],p[3],p[7],p[6])
    const mean=(...q:Point[])=>q.reduce((s,[x,z])=>s+elevation(x,z),0)/q.length
    // Харлампіївська climbs four metres along the front, so every part has its own floor line.
    const north=mean(p[0],cut)+.4,y=mean(cut,p[8])+.3,east=mean(split,p[6])+.4
    const northTop=north+15.6,eastTop=east+7.2

    block(b,[p[0],cut,yard,p[1]],(f,i)=>plainWall(f,north,i===1?y+eave-.3:bottom,[1.1,4.1,7.1,10.1,13],northTop,annex,lod))
    cap(b,[p[0],cut,yard,p[1]],northTop,roof)
    block(b,[split,p[6],p[5],p[4],p[3]],(f,i)=>{if(i!==4)plainWall(f,east,bottom,[1.1,4.5],eastTop,annex,lod)})
    cap(b,[split,p[6],p[5],p[4],p[3]],eastTop,roof)

    const ring=[cut,p[8],p[7],split,p[3],p[2],yard]
    hippedRoof(b,ring,y+eave,1.5,4,roof,cap)
    block(b,ring,(f,i)=>{
      if(i===6)return
      if(i===1){
        f.panel(f.length/2,bottom,f.length,y+eave-bottom,0,wall)
        roundCorner(f,y,bottom,lod)
        return
      }
      if(i>2){plainWall(f,y,i===3?eastTop-.3:bottom,[1.1,5.4,9.5],y+eave,wall,lod);return}
      f.panel(f.length/2,bottom,f.length,y+eave-bottom,0,wall)
      f.panel(f.length/2,bottom,f.length,y+.6-bottom,.05,0x9b978e)
      if(i)southFront(f,y,lod)
      else westFront(f,y,lod,elevation)
    })
    return true
  },
}]]}
