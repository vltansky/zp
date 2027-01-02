import {rake} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {tangent,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {archedWindow,bays,dentils,framedWindow,type Lod} from './parts/openings.ts'
import {pedimentGroup} from './parts/pedimentGroup.ts'
import {gable,gableRoof,recess} from './parts/roofs.ts'
import {theatreMasks} from './parts/theatreMasks.ts'

// West front from a 2000s photograph, drawn intact as it stood in 2016. The
// garden front is known from descriptions, the long sides are plain.
const wall=0xe9e6de,trim=0xf5f3ee,roof=0x8a8d8c,doors=0x4a3326,plinth=0x56524d,line=0x57534f
const frieze=12.7,cornice=14.9,eave=15.9,rise=5.6

function pillar(f:Face,x:number,base:number,top:number,lod:Lod){
  const w=1.5,d=.3,t=1.5,cap=1.75
  f.box(x,base,w+.3,.55,d+.15,t+.3,trim,true)
  f.box(x,base+.55,w,top-base-.55-cap,d,t,trim,true)
  if(!lod)for(let i=0;i<5;i++)f.panel(x-.5+i*.25,base+1,.1,top-base-cap-1.3,d+.012,0xcfcac0)
  // Corinthian bell: three flaring courses of leaves under a square abacus.
  const y=top-cap
  f.box(x,y,w+.12,.12,d+.06,t+.12,trim,true)
  if(lod===2){f.box(x,y,w+.4,cap,d+.2,t+.4,trim,true);return}
  for(let k=0;k<3;k++){
    const g=.05+k*.14,h=.42
    f.box(x,y+.14+k*.44,w+g,h,d+g/2,t+g,trim,true)
    if(!lod)for(let i=0;i<4-k%2;i++){
      const u=x+(i-(3-k%2)/2)*.4
      f.poly([u-.16,y+.16+k*.44,d+g/2+.02],[u+.16,y+.16+k*.44,d+g/2+.02],[u+.1,y+.6+k*.44,d+g/2+.17],[u-.1,y+.6+k*.44,d+g/2+.17],0xe2ddd2)
    }
  }
  if(!lod)for(const s of [-1,1])turned(f,[x+s*.78,d+.16],[[.02,top-.5],[.2,top-.4],[.2,top-.24],[.02,top-.16]],8,trim)
  f.box(x,top-.26,w+.62,.26,d+.31,t+.62,trim,true)
}

function pediment(f:Face,y:number,lod:Lod,peak:number){
  const w=f.length,m=w/2,low=y+eave
  const slope=(peak-low)/(m+.9)
  gable(f,0,w,low-.05,peak-.5,0,wall)
  for(const [x0,x1,s] of [[-.9,m,1],[m,w+.9,-1]] as const){
    const a=s>0?low:peak,z=s>0?peak:low
    rake(f,x0,a-.1,x1,z-.1,.42,.95,1,trim)
    rake(f,x0,a-.62,x1,z-.62,.52,.42,.45,trim)
    if(!lod)dentils(f,x0+1.2,x1-.3*(s>0?1:4),a-.42+s*slope*1.2,.3,.42,.28,trim,s*slope)
  }
}

function entablature(f:Face,y:number,lod:Lod,from=0,to=f.length){
  const m=(from+to)/2,w=to-from
  f.box(m,y+frieze,w,.22,.12,.12,trim)
  f.box(m,y+cornice,w+.6,.35,.35,.4,trim)
  f.box(m,y+cornice+.68,w+1.8,.34,.95,1,trim)
  f.panel(m,y+cornice+.3,w+.5,.4,.3,trim)
  if(!lod)dentils(f,from,to,y+cornice+.3,.3,.3,.3,trim)
}

function squareFront(f:Face,y:number,bottom:number,lod:Lod){
  const w=f.length,l=w*.2,r=w*.8,b=f.batches,floor=y+.85
  for(const [a,z] of [[0,l],[r,w]]){
    f.panel((a+z)/2,bottom,z-a,y+frieze-bottom,0,wall)
    f.box((a+z)/2,bottom,z-a+.1,floor-bottom,.12,.12,plinth)
  }
  f.panel(w/2,y+frieze,w,eave-frieze,0,wall)
  recess(f,l,r,floor,y+frieze,3.5,wall,0x8b8680)
  f.panel(w/2,bottom,r-l,floor-bottom,0,plinth)
  // Three low steps between the pillars, down to the paving.
  for(let k=0;k<3;k++)f.box(w/2,bottom,r-l+.2,floor-.2*(k+1)-bottom,.45*(k+1)+.35,.45*(k+1)+.35,0x918c85,true)
  const posts=[0,1,2,3].map(k=>l+.75+k*(r-l-1.5)/3)
  for(const x of posts)pillar(f,x,floor,y+frieze,lod)
  for(let k=0;k<3;k++){
    const x=(posts[k]+posts[k+1])/2
    archedWindow(f,x,floor+5,2.7,5.9,-3.47,lod,{frame:doors,band:0,pane:3})
    if(lod<2){
      f.box(x,floor+3.9,3.9,.9,-3.38,.1,trim)
      f.box(x,floor,2.7,3.25,-3.4,.08,doors)
      for(const s of [-1,1])for(const [h,v] of [[.5,.9],[1.65,1.3]])f.pane(x+s*.66,floor+h,.9,v,-3.37,2,0xb09a86)
      if(!lod){f.panel(x,floor,.05,3.2,-3.37,0x2b1d15);markDoor(f,'door',x,floor)}
    }else f.panel(x,floor,2.7,3.25,-3.46,doors)
  }
  entablature(f,y,lod)
  const peak=y+eave+rise
  pediment(f,y,lod,peak)
  // The open middle of the tympanum reads as a dark triangle behind the group.
  const low=y+eave+.05
  f.poly([w*.2,low,.02],[w*.8,low,.02],[w/2,peak-1.35,.02],[w/2,peak-1.35,.02],0x3a3733)
  pedimentGroup(f,w/2,low,w*.25,3.6,.1,lod,trim)
  if(lod===2)return
  theatreMasks(f,w*.895,y+9.3,2.3,.03,line)
  const papers=[0xb9a27a,0x8f9f9c,0xd8cfb8,0x7f8794]
  for(const [s,a] of [0,r].entries())for(const [k,x] of bays(a+.35,a+l-.35,4).entries()){
    f.box(x,floor+.45,1.25,2.25,.09,.09,0x5d5a55)
    f.panel(x,floor+.53,1.1,2.09,.1,papers[(k+s)%4])
  }
}

// Three-quarter columns, a plain pediment on consoles and paired stairs.
function gardenFront(f:Face,y:number,bottom:number,lod:Lod){
  const w=f.length,b=f.batches,l=w*.19,r=w*.81,n=6,base=y+4.9
  f.panel(w/2,bottom,w,y+eave-bottom,0,wall)
  f.box(w/2,bottom,w+.1,y+4.5-bottom,.35,.35,0xd9d5cb)
  f.box(w/2,y+4.5,w+.3,.3,.5,.5,trim)
  const gap=(r-l)/(n-1)
  for(let k=0;k<n;k++){
    const x=l+k*gap,seg=[14,8,6][lod]
    f.box(x,y+4.8,1.5,.45,.95,.95,trim)
    turned(f,[x,.25],[[.62,base+.3],[.6,y+8],[.51,y+frieze-1]],seg,trim)
    turned(f,[x,.25],[[.52,y+frieze-1],[.58,y+frieze-.6],[.78,y+frieze-.16]],seg,trim)
    f.box(x,y+frieze-.2,1.6,.22,1.05,1.05,trim)
    if(k===n-1)continue
    archedWindow(f,x+gap/2,y+5.4,2.1,5.6,.03,lod,{frame:trim,pane:3})
  }
  for(const s of [l*.5,w-l*.5]){
    framedWindow(f,s,y+6,1.6,3,.03,lod,trim,3)
    framedWindow(f,s,y+10.3,1.6,1.5,.03,lod,trim,1)
  }
  for(const x of bays(l,r,5)){
    f.pane(x,y+.25,1.9,3,.38,12,0xb09a86)
    if(!lod)f.box(x,y+3.3,2.4,.2,.5,.2,trim)
  }
  f.box(w/2,y+frieze,r-l+2.2,cornice-frieze,1.05,1.05,trim)
  entablature(f,y,lod)
  const peak=y+eave+rise+1
  pediment(f,y,lod,peak)
  archedWindow(f,w/2,y+eave+.9,2.6,3.1,.03,lod,{frame:trim})
  if(!lod)for(const x of bays(1,w-1,18))f.box(x,y+cornice-.5,.34,.85,.7,.6,trim)
  // Flights along the wall towards the middle landing, one on each side.
  for(const s of [-1,1])for(let k=0;k<(lod?4:12);k++){
    const steps=lod?4:12,x=w/2+s*(4.5+(k+.5)*7/steps),h=2.4*(1-(k+.5)/steps)
    f.box(x,bottom,7/steps,y+h-bottom,3.1,2.7,0xb9b4ac,true)
  }
}

function side(f:Face,y:number,bottom:number,lod:Lod){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+eave-bottom,0,wall)
  f.panel(w/2,bottom,w,y+.85-bottom,.03,plinth)
  entablature(f,y,lod)
  if(w<6)return
  const n=Math.round(w/4.6)
  for(const x of bays(0,w,n)){
    framedWindow(f,x,y+1.9,1.5,2,.03,lod,trim,1)
    framedWindow(f,x,y+5.6,1.5,4.4,.03,lod,trim,3)
  }
  if(lod<2)for(let k=0;k<=n;k++)f.box(Math.min(w-.35,Math.max(.35,k*w/n)),y+.85,.7,frieze-.85,.14,.14,trim)
}

export const place:Place={name:'mariupolDramaTheatre',buildings:[[404875052,{
  shell({building,b,y,bottom,lod}){
    const p=building.p
    if(p.length!==8)return false
    const front=new Face(p[1],p[0],b),garden=new Face(p[5],p[4],b)
    squareFront(front,y,bottom,lod)
    gardenFront(garden,y,bottom,lod)
    for(const [a,z] of [[0,7],[7,6],[6,5],[4,3],[3,2],[2,1]])side(new Face(p[a],p[z],b),y,bottom,lod)
    gableRoof(front,-.9,front.length+.9,y+eave+.3,y+eave+rise+.3,.95,33,roof)
    gableRoof(garden,-.9,garden.length+.9,y+eave+.3,y+eave+rise+1.3,.95,38.4,roof)
    const back=tangent(garden,[garden.length/2,-37.5],0,-Math.PI/2)
    gable(back,-garden.length/2,garden.length/2,y+eave,y+eave+rise+1,.01,wall)
    return true
  },
}]]}
