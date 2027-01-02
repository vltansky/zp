import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {halfDisc,prism,tangent,type Axis} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched,pediment} from './parts/classical.ts'
import {corbels,disc,lights,rose} from './parts/romanesque.ts'
import {hipped} from './parts/roofs.ts'
import {belt,plot,walls} from './parts/walls.ts'

const brick=0x8f5a48,ochre=0x99755a,stone=0xa39a87,band=0x8d7757,corbel=0xcdbb98,roof=0x4a4c52,white=0xf1f0ea
const shade=0x563a31,glass=0x59636b,sash=0x7a3a2c,door=0x5d2420
const eighth=Math.PI/8,quarter=Math.PI/4
// Heights above the grade, scaled from the photo to the documented 49 m towers.
const aisle=16.2,eave=21.6,ridge=7

/** White cross with flared ends, turned across the frame when `side` is set. */
function cross(f:Face,[cx,cd]:Axis,y:number,h:number,side:boolean){
  f.box(cx,y,.2,h,cd+.1,.2,white,true)
  if(side)f.box(cx,y+h*.58,.2,.22,cd+h*.28,h*.56,white,true)
  else f.box(cx,y+h*.58,h*.56,.22,cd+.1,.2,white,true)
}

/** Stone plinth and the two string courses every part of the church shares. */
function courses(faces:readonly Face[],y:number,bottom:number){
  belt(faces,bottom,y+2-bottom,.14,stone)
  belt(faces,y+5.5,.35,.2,band)
}

function tower(f:Face,c:Axis,y:number,bottom:number,lod:number){
  const h=3.45,b=f.batches,n=[10,6,4][lod]
  const low=walls(b,plot(f,c[0]-h,c[0]+h,c[1]-h,c[1]+h),bottom,y+20.4,brick,b.brick)
  courses(low,y,bottom)
  belt(low,y+aisle-.5,.5,.25,band)
  belt(low,y+19.6,.8,.5,band)
  for(const g of low){
    const w=g.length
    for(const s of [-1,1])g.box(w/2+s*(w/2-.5),bottom,1,y+19.6-bottom,.2,.2,brick)
    arched(g,w/2,y+7.2,1.3,5,lod,ochre,4,glass)
    corbels(g,1.1,w-1.1,y+14.1,lod,corbel,shade)
    if(lod<2)for(const s of [-1,0,1])arched(g,w/2+s*.95,y+17,.5,1.9,2,ochre,4,glass)
  }
  // The square narrows, then turns into an octagon behind the round openings.
  const r=3.15*Math.SQRT2
  prism(f,c,[[h*Math.SQRT2,y+20.4],[r,y+20.9]],4,quarter,roof)
  prism(f,c,[[r,y+20.9],[r,y+24.2]],4,quarter,brick)
  prism(f,c,[[r+.35,y+24.2],[r+.35,y+24.6],[r-.2,y+25]],4,quarter,band)
  for(let i=0;i<4;i++){
    const g=tangent(f,c,3.15,i*Math.PI/2)
    disc(g,0,y+22.5,1.15,.08,corbel,[18,12,6][lod],.72)
    disc(g,0,y+22.5,.72,.04,0x2c2a2c,[18,12,6][lod])
  }
  const o=3.3,flat=o*Math.cos(eighth),side=2*o*Math.sin(eighth)
  prism(f,c,[[o+.15,y+24.6],[o+.15,y+25.8],[o,y+26]],8,eighth,brick)
  prism(f,c,[[o,y+26],[o,y+32.6]],8,eighth,brick)
  prism(f,c,[[o,y+32.3],[o+.45,y+32.9],[o+.45,y+33.3],[o-.1,y+33.5]],8,eighth,band)
  for(let i=0;i<8;i++){
    const g=tangent(f,c,flat,i*quarter)
    g.panel(0,y+26.6,1.35,3.5,.05,0x2c2a2c)
    halfDisc(g,0,y+30.1,.675,.05,0x2c2a2c,n)
    if(lod<2){
      halfDisc(g,0,y+30.1,.95,.08,ochre,n,.675)
      for(const s of [-1,1])g.box(s*(side/2-.14),y+26,.28,6.4,.1,.1,ochre)
      g.box(0,y+26.3,1.7,.25,.22,.22,corbel)
      corbels(g,-side/2+.3,side/2-.3,y+31.3,Math.max(1,lod),corbel,shade)
    }
    // Small gables stand round the foot of the spire.
    if(i%2===0||lod<2){
      const w=side*.86,t=y+33.3
      g.poly([-w/2,t,.2],[w/2,t,.2],[0,t+2.3,.2],[0,t+2.3,.2],brick)
      g.poly([-w/2-.15,t,.25],[0,t+2.5,.25],[0,t+2.5,-1.1],[-w/2-.15,t,-1.1],roof)
      g.poly([0,t+2.5,.25],[w/2+.15,t,.25],[w/2+.15,t,-1.1],[0,t+2.5,-1.1],roof)
      if(!lod)disc(g,0,t+.8,.32,.24,0x2c2a2c,8)
    }
  }
  prism(f,c,[[3.05,y+33.4],[.16,y+45.2]],8,eighth,roof)
  if(lod<2)for(let i=0;i<4;i++){
    const g=tangent(f,c,1.95,i*Math.PI/2+quarter),t=y+36.9
    g.box(0,t,.6,1,.15,.9,0x3b3d42)
    g.panel(0,t+.15,.38,.7,.17,0x17181a)
    g.poly([-.45,t+1,.22],[.45,t+1,.22],[0,t+1.9,-.3],[0,t+1.9,-.3],roof)
  }
  prism(f,c,[[.16,y+45],[.38,y+45.3],[.16,y+45.7]],6,0,white)
  cross(f,c,y+45.5,3.5,true)
}

/** Transept end: rose over three lights under a steep gable. */
function transept(g:Face,y:number,back:number,lod:number){
  const w=g.length,x=w/2,top=y+eave
  pediment(g,x,top,w+.5,ridge,.35,back,band,brick,roof)
  rose(g,x,y+18.6,1.75,lod,shade,corbel,glass)
  lights(g,x,y+6.4,3.2,9,3,lod,ochre,sash,glass)
  for(const s of [-1,1])corbels(g,x+s*(w/2-.9)-.8,x+s*(w/2-.9)+.8,y+eave-1.6,lod,corbel,shade)
  if(lod<2)for(const [u,h] of [[-1.9,1.4],[-.95,3],[0,4],[.95,3],[1.9,1.4]]){
    g.panel(x+u,top+h-1,.42,1.1,.02,shade)
    halfDisc(g,x+u,top+h+.1,.21,.02,shade,4)
    g.box(x+u,top+h-1.25,.42,.25,.1,.45,corbel)
  }
  cross(g,[x,-.15],top+ridge+.9,2.3,false)
}

function choir(f:Face,y:number,bottom:number,lod:number){
  const c=[17.7,-.3] as const,r=6.95,flat=r*Math.cos(eighth),side=2*r*Math.sin(eighth)
  const wall=(from:number,to:number,out:number,col:number)=>prism(f,c,[[r+out,from],[r+out,to]],8,eighth,col)
  wall(bottom,y+17.3,0,brick)
  prism(f,c,[[r+.15,bottom],[r+.15,y+2],[r,y+2.1]],8,eighth,stone)
  prism(f,c,[[r,y+5.4],[r+.22,y+5.5],[r+.22,y+5.8],[r,y+6]],8,eighth,band)
  prism(f,c,[[r,y+17.2],[r+.3,y+17.5],[r+.3,y+17.9],[r-.7,y+17.95]],8,eighth,band)
  // The dwarf gallery is a dark ring set back behind its columns.
  wall(y+17.9,y+20.9,-.7,shade)
  prism(f,c,[[r-.7,y+20.3],[r,y+20.3],[r,y+20.9]],8,eighth,brick)
  prism(f,c,[[r,y+20.9],[r+.5,y+21.2],[r+.5,y+21.7],[r+.1,y+21.8]],8,eighth,band)
  prism(f,c,[[r+.55,y+21.7],[.9,y+27.4],[.7,y+28],[0,y+28]],8,eighth,roof)
  cross(f,c,y+27.9,2.2,true)
  for(const i of [-2,-1,0,1,2]){
    const g=tangent(f,c,flat,i*quarter)
    const n=lod===2?2:5
    for(let k=0;k<=n;k++)g.box((k/n-.5)*(side-.3),y+17.9,lod===2?.45:.24,2.5,-.05,.24,k%n?corbel:brick,true)
    if(lod<2)for(let k=0;k<n;k++)halfDisc(g,((k+.5)/n-.5)*(side-.3),y+19.7,.52,-.02,brick,lod?4:8,.34)
    if(Math.abs(i)===2)continue
    arched(g,0,y+8.2,1.9,6.6,lod,ochre,4,glass)
    g.box(0,y+7.8,2.5,.4,.3,.3,0x8f969b)
    corbels(g,-side/2+.5,side/2-.5,y+15.7,lod,corbel,shade)
    for(const s of [-1,1])g.box(s*(side/2-.3),y+6,.6,11.2,.14,.14,ochre)
  }
}

/** Low eight-sided chapel in the corner between transept and choir. */
function chapel(f:Face,c:Axis,south:boolean,y:number,bottom:number,lod:number){
  const r=3.35,flat=r*Math.cos(eighth),s=south?1:-1
  prism(f,c,[[r,bottom],[r,y+13.6]],8,eighth,ochre)
  prism(f,c,[[r+.14,bottom],[r+.14,y+2],[r,y+2.1]],8,eighth,stone)
  prism(f,c,[[r,y+5.4],[r+.2,y+5.5],[r+.2,y+5.8],[r,y+6]],8,eighth,band)
  prism(f,c,[[r,y+13.3],[r+.35,y+13.7],[r+.35,y+14.2]],8,eighth,band)
  prism(f,c,[[r+.45,y+14.1],[.2,y+16]],8,eighth,roof)
  for(const a of [0,1,2]){
    const g=tangent(f,c,flat,s*a*quarter)
    arched(g,0,y+7.6,1.05,3.7,lod,corbel,4,glass)
    corbels(g,-1,1,y+12,lod,corbel,shade)
  }
  const g=tangent(f,c,flat,s*quarter)
  g.box(0,y+.9,2.2,3.5,.16,.16,corbel)
  g.panel(0,y+.9,1.6,3.1,.19,door)
  if(!lod)markDoor(g,'door',0,y+.9)
  for(let k=0;k<5;k++)g.box(0,bottom,2.3,y+.9-k*.18-bottom,.5+k*.32,.5+k*.32,0xb5ab98)
  for(const e of [-1,1])g.box(e*1.45,bottom,.55,y+1.1-bottom,1.9,1.9,brick)
}

export const place:Place={name:'mykolaivStJosephChurch',buildings:[[111679160,{
  shell({building,b,y,bottom,lod}){
    if(building.p.length!==27)return false
    // x runs along the nave to the choir, d towards the south side.
    const f=new Face([25490,-13248],[25490.909,-13247.584],b)
    const nave=walls(b,plot(f,-15.1,17,-8.5,8.5),bottom,y+aisle,brick,b.brick)
    courses(nave,y,bottom)
    belt(nave,y+aisle-.55,.55,.35,band)
    hipped(f,-14.9,13,-8.7,8.7,y+aisle,7.6,lod,roof,{over:.25,gable:true,seams:.9})
    for(const g of nave){
      const along=g.u*f.u+g.v*f.v
      if(Math.abs(along)>.5){
        // Two windows between the tower and the transept.
        const at=(s:number)=>along>0?s+15.1:17-s
        for(const s of [-5.1,3.4]){
          lights(g,at(s),y+4.4,3.6,8.2,3,lod,ochre,sash,glass)
          corbels(g,at(s)-3.2,at(s)+3.2,y+13.7,lod,corbel,shade)
        }
        for(const s of [-.8,7.4])g.box(at(s),bottom,.9,y+aisle-bottom,.4,.4,brick)
      }else if(along*f.u>=0&&g.v*f.u-g.u*f.v<0){
        // The entrance front is not on the reference photo and stays plain.
        const x=g.length/2
        pediment(g,x,y+aisle,10.2,7.4,.35,3,band,brick,roof)
        rose(g,x,y+13,1.7,lod,shade,corbel,glass)
        g.panel(x,y+.1,2.6,3.6,.12,door)
        halfDisc(g,x,y+3.7,1.3,.12,door,[10,6,4][lod])
        halfDisc(g,x,y+3.7,1.9,.1,corbel,[10,6,4][lod],1.3)
        if(!lod)markDoor(g,'door',x,y+.1)
        cross(g,[x,-.15],y+aisle+8.4,2.2,false)
      }
    }
    const arms=walls(b,plot(f,8,16.5,-13.7,11.9),bottom,y+eave,brick,b.brick)
    courses(arms,y,bottom)
    belt(arms,y+17.3,.45,.3,band)
    belt(arms,y+eave-.6,.6,.45,band)
    for(const g of arms){
      if(g.length<12)transept(g,y,12.8,lod)
      else for(const s of [0,1])corbels(g,s?g.length-4:.4,s?g.length-.4:4,y+15.7,lod,corbel,shade)
    }
    choir(f,y,bottom,lod)
    chapel(f,[18.2,5.75],true,y,bottom,lod)
    chapel(f,[18.3,-6.1],false,y,bottom,lod)
    for(const d of [6.5,-8.3])tower(f,[-12.6,d],y,bottom,lod)
    return true
  }
}]]}
