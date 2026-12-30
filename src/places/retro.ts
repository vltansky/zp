import {Face,type Batches} from '../masonry.ts'
import {column,inward} from '../classicalParts.ts'
import {canopy,length,parasols,posts,rail,retroId,street} from '../retroPlan.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'

const iron=0x24211f,maroon=0x5c2631,cream=0xf3ece0,shingle=0x3f2a2b,green=0x1f8a55
type Tri=[number,number,number]

function sign(f:Face,y:number,lod:number){
  const [a,b]=posts,c=(a+b)/2,half=(b-a)/2,d=.95
  // The arched board: flat ends and a bow between them.
  const lift=(k:number)=>.55*(1-k*k)
  const strip=(lo:number,hi:number,at:number,tint:number,w:number)=>{
    const n=lod===2?4:10
    for(let i=0;i<n;i++){
      const p=-1+2*i/n,q=-1+2*(i+1)/n
      const pt=(k:number,h:number):Tri=>[c+k*w,y+2.85+h+lift(k),at]
      f.poly(pt(p,lo),pt(q,lo),pt(q,hi),pt(p,hi),tint)
      if(at===d)f.poly([pt(q,lo)[0],pt(q,lo)[1],d-.05],[pt(p,lo)[0],pt(p,lo)[1],d-.05],[pt(p,hi)[0],pt(p,hi)[1],d-.05],[pt(q,hi)[0],pt(q,hi)[1],d-.05],0x6d5a55)
    }
  }
  strip(0,.8,d,cream,half-.05)
  strip(.09,.71,d+.012,maroon,half-.16)
  f.box(c,y+2.72,1.05,.42,d+.05,.05,cream,true)
  f.text('КАФЕ',c,y+2.79,.27,d+.065,maroon)
  // Each letter rides the arch.
  for(const [i,letter] of [...'РЕТРО'].entries()){
    const x=c+(i-2)*.5,k=(x-c)/half
    f.text(letter,x,y+2.98+lift(k),.56,d+.03,cream,true)
  }
  for(const x of posts){
    f.box(x,y-.4,.09,4.1,d+.02,.09,iron,true)
    if(lod===2)continue
    const n=6
    column(f.batches,inward(f,x,d),y+3.72,y+3.98,.14,n,0xf4f1e6)
    column(f.batches,inward(f,x+(x<c?.24:-.24),d),y+3.42,y+3.6,.1,n,0xf4f1e6)
  }
}

// Shingled hood over the stair that goes down along the end wall of 98.
function hood(f:Face,y:number,low:number,lod:number){
  const {from,to,back}=canopy,w=to-from,c=(from+to)/2,front=-.6,eave=y+2.45,top=y+3.15,o=.3,run=1
  f.panel(c,low,w,eave-low,front-1.6,0x14110f)
  for(const s of [-1,1])f.box(c+s*(w/2-.08),low,.16,eave-low,front,front-back,s<0?0x3a322c:0x6b2f33,true)
  f.box(c,low,w,eave-low,back+.12,.12,0x6b2f33,true)
  // Open ironwork leaves and the first treads going down.
  if(lod<2)for(let i=0;i<5;i++)f.box(c,y-.02-.02*i,w-.35,.03,front-.3*i,.28,i%2?0x7f766b:0x958b7e)
  if(!lod)for(const s of [-1,1])for(let i=0;i<4;i++)f.box(c+s*(w/2-.22-i*.13),y,.03,2.3,front+.04,.03,iron)
  const l=from-o,r=to+.1,n=front+o,b=back-o
  f.poly([l,eave,n],[r,eave,n],[r,top,n-run],[l+run*.7,top,n-run],shingle)
  f.poly([l,eave,b],[l,eave,n],[l+run*.7,top,n-run],[l+run*.7,top,b],shingle,.85)
  f.poly([l+run*.7,top,n-run],[r,top,n-run],[r,top,b],[l+run*.7,top,b],shingle,.95)
  f.box((l+r)/2,eave-.1,r-l,.12,n,.1,iron)
  f.box((l+r)/2,eave-.02,r-l-.05,.02,n-.05,n-b-.1,0x2b2523)
}

function parasol(f:Face,x:number,d:number,elevation:Elevation,lod:number){
  const g=elevation(...inward(f,x,d)),r=1.5,eave=g+2.15,top=g+2.95
  const ring:[number,number][]=[[-r,r],[r,r],[r,-r],[-r,-r]]
  for(const [i,[u,e]] of ring.entries()){
    const [s,t]=ring[(i+1)%4]
    f.poly([x+u,eave,d+e],[x+s,eave,d+t],[x,top,d],[x,top,d],green,i%2?.86:1)
    f.poly([x+s,eave,d+t],[x+u,eave,d+e],[x,top-.02,d],[x,top-.02,d],green,.6)
    // The valance, seen from both sides.
    f.poly([x+u,eave-.26,d+e],[x+s,eave-.26,d+t],[x+s,eave,d+t],[x+u,eave,d+e],0x24995f,i%2?.86:1)
    f.poly([x+s,eave-.26,d+t],[x+u,eave-.26,d+e],[x+u,eave,d+e],[x+s,eave,d+t],0x24995f,.6)
    if(lod<2)f.box(x+u*.98,g,.06,2.2,d+e*.98+.03,.06,0x2a7d52,true)
  }
  if(lod)return
  f.box(x,g+.7,.85,.05,d+.85,1.7,0xb98a55,true)
  f.box(x,g,.09,.7,d+.05,.1,iron,true)
  for(const s of [-1,1])for(const e of [-.45,.45]){
    f.box(x+s*.78,g+.42,.42,.05,d+e+.21,.42,0x9a6d3f,true)
    f.box(x+s*.97,g+.42,.05,.45,d+e+.2,.4,0x9a6d3f,true)
    f.box(x+s*.78,g,.34,.42,d+e+.03,.06,iron,true)
  }
}

function terrace(b:Batches,elevation:Elevation,lod:number){
  const f=new Face(...street,b)
  const y=elevation(...inward(f,length-2,0)),low=y-.6
  sign(f,y,lod)
  hood(f,y,low,lod)
  for(const [x,d] of parasols)parasol(f,x,d,elevation,lod)
  // Iron rail towards the pavement; the gap beside the sign is the way in.
  const n=5,step=(rail.to-rail.from)/n
  for(let i=0;i<n;i++){
    const x=rail.from+(i+.5)*step,g=elevation(...inward(f,x,rail.d))
    f.box(x,g+.98,step,.05,rail.d+.025,.05,iron,true)
    if(lod===2)continue
    f.box(x,g+.12,step,.04,rail.d+.02,.04,iron,true)
    f.box(x-step/2,g-.2,.06,1.2,rail.d+.03,.06,iron,true)
    if(!lod)for(let k=1;k<9;k++)f.box(x-step/2+k*step/9,g+.12,.02,.86,rail.d+.01,.02,iron,true)
  }
  if(lod===2)return
  const g=elevation(...inward(f,rail.from,-3))
  const s=new Face(inward(f,rail.from,-7.4),inward(f,rail.from,rail.d),b)
  for(const h of [.98,.12])s.box(s.length/2,g+h,s.length,.05,.025,.05,iron,true)
  // The old trunk left standing by the way in.
  column(b,inward(f,10.35,-.9),g-.3,g+2.35,.2,7,0x8a7a66)
}

export const place:Place={name:'retro',buildings:[
  [retroId,{replace:({b,elevation,lod})=>{terrace(b,elevation,lod);return true}}]
]}
