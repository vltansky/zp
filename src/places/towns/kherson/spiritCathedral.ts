import {domeCross,domeProfile,halfDisc,prism,turned} from '../../../turnedForms.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {leafColumn} from './parts/archway.ts'
import {band,block,gable,hip,pediment,sides,type Lod,type Rect} from './parts/masses.ts'
import {dark,sash} from './parts/openings.ts'

// Photographs of 2008-2016 show the east front: ochre walls, white trim, a gilded dome on an
// eight-sided drum. The long west arm is not in them, so it repeats the same bay.
const wall=0xcba46c,white=0xf1eee6,tin=0xaab4a8,green=0x5f8a68,gold=0xd4af37,bars=0xe9e7e0
const frieze=10.3,eave=12,trim={trim:white}
const body:Rect=[-6.5,21.8,-32.2,-3.4],porch:Rect=[0,15.3,-4,0],west:Rect=[.4,15,-55.5,-32]
const arms:readonly Rect[]=[[-11,-6.4,-25.2,-11.6],[21.6,25,-25.2,-11.6]]
const axis=[7.65,-18] as const

function column(f:Face,x:number,d:number,y:number,top:number,lod:Lod){
  if(lod===2)return leafColumn(f,x,d,y,top,.5,lod,white)
  turned(f,[x,d],[[.6,y],[.57,y+(top-y)*.35],[.46,top-.55],[.52,top-.48],[.68,top-.25]],lod?10:20,white)
  f.box(x,top-.26,1.4,.26,d+.7,1.4,white,true)
}

/** Half-round window with its spokes. */
function lunette(f:Face,x:number,y:number,r:number,lod:Lod){
  const n=lod===2?6:14
  halfDisc(f,x,y,r+.18,.04,white,n)
  halfDisc(f,x,y,r,.08,dark,n)
  if(lod)return
  halfDisc(f,x,y,r*.4,.11,white,8,r*.4-.08)
  for(const a of [.25,.5,.75]){
    const c=Math.cos(a*Math.PI),s=Math.sin(a*Math.PI),t=.04
    f.poly([x+r*.4*c+t*s,y+r*.4*s-t*c,.11],[x+r*c+t*s,y+r*s-t*c,.11],[x+r*c-t*s,y+r*s+t*c,.11],[x+r*.4*c-t*s,y+r*.4*s+t*c,.11],white)
  }
}

function barred(f:Face,x:number,y:number,lod:Lod){
  sash(f,x,y+2,1.5,3,.06,lod,{trim:bars,band:.1})
  if(lod)return
  for(let k=-2;k<3;k++)f.box(x+k*.3,y+2,.04,3,.2,.04,bars)
  for(let k=1;k<5;k++)f.box(x,y+2+k*.6,1.5,.04,.2,.04,bars)
}

function bay(f:Face,x:number,y:number,lod:Lod){
  f.box(x,y+1.9,3.1,4.6,.05,.1,white)
  barred(f,x,y,lod)
  lunette(f,x,y+6.75,1.45,lod)
}

function course(f:Face,y:number,lod:Lod){
  if(lod===2)return
  f.box(f.length/2,y+6.5,f.length,.16,.07,.1,white)
}

/** Groups of white strips stand for the triglyphs of the painted frieze. */
function strips(f:Face,x0:number,x1:number,y:number,lod:Lod){
  if(lod===2)return
  const n=Math.round((x1-x0)/1.3)
  for(let i=0;i<=n;i++){
    const x=x0+(x1-x0)*i/n
    if(lod)f.panel(x,y+10.75,.5,.75,.04,white)
    else for(const k of [-.18,0,.18])f.box(x+k,y+10.75,.11,.75,.06,.08,white)
  }
}

function entablature(f:Face,r:Rect,y:number){
  block(f,r,y+frieze-.4,y+eave-.35,wall)
  band(f,r,y+frieze-.45,.4,.08,white)
  band(f,r,y+frieze+1.3,.45,.35,white)
}

/** A short lantern under a small gilt cross, over a pediment. */
function finial(f:Face,x:number,d:number,y:number,top:number){
  block(f,[x-.55,x+.55,d-.55,d+.55],y-.8,y+1,white)
  prism(f,[x,d],[[1.05,y+1],[.25,y+1.5]],4,Math.PI/4,tin)
  domeCross(f,[x,d],y+1.4,top,8,gold)
}

function portico(f:Face,y:number,lod:Lod){
  const m=(porch[0]+porch[1])/2,inner=sides(f,[-6.5,21.8,-32.2,-3.4])[0]
  block(f,[porch[0]-.2,porch[1]+.2,-3.5,.1],y-.8,y+.55,0xb9b4a8)
  for(const q of [-6.65,-2.25,2.25,6.65])column(f,m+q,-.75,y+.55,y+frieze-.4,lod)
  entablature(f,porch,y)
  strips(f,.5,14.8,y,lod)
  // The painted icon of the middle niche is left as a plain field.
  const at=m+6.5
  inner.box(at,y+1.9,3.3,4.9,.06,.1,white)
  inner.panel(at,y+2.1,2.9,4.6,.1,0x6c6a4c)
  lunette(inner,at,y+7,1.45,lod)
  for(const q of [-4.45,4.45])barred(inner,at+q,y,lod)
  pediment(f,porch[0]-.5,porch[1]+.5,y+eave-.1,2.9,.5,.7,wall,white)
  gable(f,[porch[0]-.5,porch[1]+.5,-14,-.1],y+eave+.15,2.8,tin,wall)
  finial(f,m,-.9,y+15,y+18.6)
}

function arm(f:Face,r:Rect,end:Face,ring:readonly Face[],y:number,lod:Lod){
  block(f,r,y-.8,y+.5,0xb9b4a8)
  const l=end.length,m=l/2
  for(let k=0;k<4;k++)column(end,.8+(l-1.6)*k/3,-.75,y+.5,y+frieze-.4,lod)
  entablature(f,r,y)
  for(const s of ring)strips(s,.5,s.length-.5,y,lod)
  // The roof slopes off all sides of the porch and ends in a lantern.
  hip(f,[r[0]-.35,r[1]+.35,r[2]-.35,r[3]+.35],y+eave+.1,1.3,tin)
  finial(end,m,-1,y+eave+.9,y+eave+3.9)
}

function drum(f:Face,y:number,lod:Lod){
  const r=6.6,k=1/Math.cos(Math.PI/8),turn=Math.PI/8,seg=lod===2?12:lod?24:40
  prism(f,axis,[[(r+.5)*k,y+eave],[(r+.5)*k,y+13.9],[r*k,y+14]],8,turn,white)
  prism(f,axis,[[r*k,y+14],[r*k,y+19.6]],8,turn,white)
  prism(f,axis,[[r*k,y+19.3],[(r+.55)*k,y+19.9],[(r+.55)*k,y+20.3],[(r-.4)*k,y+20.6]],8,turn,white)
  const half=r*Math.tan(Math.PI/8)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a),x=axis[0]+r*c,d=axis[1]+r*s
    const to=(t:number):[number,number]=>{const q=x+t*s,e=d-t*c;return [f.x+q*f.u-e*f.v,f.z+q*f.v+e*f.u]}
    const g=new Face(to(-half),to(half),f.batches),l=g.length,n=lod===2?6:12
    if(!lod)for(const q of [.3,l-.3])g.box(q,y+14,.4,5.2,.08,.1,white)
    g.panel(l/2,y+14.7,1.7,2.3,.04,0xdcdad2)
    halfDisc(g,l/2,y+17,.85,.04,0xdcdad2,n)
    g.panel(l/2,y+14.9,1.1,2.1,.08,dark)
    halfDisc(g,l/2,y+17,.55,.08,dark,n)
    if(lod)continue
    for(const h of [.7,1.4,2.1])g.panel(l/2,y+14.9+h,1.1,.06,.11,white)
    g.panel(l/2,y+14.9,.06,2.6,.11,white)
  }
  const shell=domeProfile(r+.05,y+20.5,5,lod===2?5:lod?8:14,.7)
  turned(f,axis,shell,seg,gold,lod?0:.14)
  // Seams of the gilded sheets, laid in rings.
  if(!lod)for(const [i,[q,h]] of shell.entries())if(i&&i<shell.length-1)turned(f,axis,[[q+.02,h-.025],[q+.02,h+.025]],seg,0xbf9a30)
  turned(f,axis,[[.75,y+25.4],[.7,y+27],[.85,y+27.1],[.2,y+27.6]],lod?8:14,gold)
  const top=y+31.6
  domeCross(f,axis,y+27.5,top,12,gold)
}

export const place:Place={name:'kherson-holy-spirit',buildings:[[203250299,{
  shell({building:{p},b,y,bottom,lod}){
    if(p.length!==20)return false
    const f=new Face(p[10],p[9],b)
    for(const r of [body,west]){
      block(f,r,bottom,y+eave-.1,wall)
      band(f,r,bottom,y+1-bottom,.1,green)
      band(f,r,y+frieze-.45,.4,.1,white)
      band(f,r,y+frieze+1.3,.45,.45,white)
      for(const s of sides(f,r)){course(s,y,lod);strips(s,.6,s.length-.6,y,lod)}
    }
    const [front,right,back,left]=sides(f,body)
    for(const x of [2.9,front.length-2.9])bay(front,x,y,lod)
    for(const s of [right,left])for(const x of [4,s.length/2,s.length-3.6])bay(s,x,y,lod)
    for(const x of [3.4,back.length-3.4])bay(back,x,y,lod)
    const aisle=sides(f,west)
    for(const s of [aisle[1],aisle[3]])for(let k=0;k<4;k++)bay(s,s.length*(k+.5)/4,y,lod)
    hip(f,[body[0]-.5,body[1]+.5,body[2]-.5,body[3]+.5],y+eave,2.2,tin)
    hip(f,[west[0]-.5,west[1]+.5,west[2]-.5,west[3]+6],y+eave,1.9,tin)
    for(const [i,r] of arms.entries()){const ring=sides(f,r);arm(f,r,ring[i?1:3],[ring[0],ring[i?1:3],ring[2]],y,lod)}
    portico(f,y,lod)
    drum(f,y,lod)
    return true
  }
}]]}
