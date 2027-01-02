import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {domeCross,domeProfile,prism,tangent,turned} from '../../../turnedForms.ts'
import {arch,archivolt,band,bays,gable,mass,sash,wall,type Span} from './parts/massing.ts'

// Transfiguration Cathedral from a street photo of the 2010s. The mapped plan
// gives the arms; the portico closes the long south-west arm.
const ochre=0xd9a84e,groove=0xb98a3c,white=0xf7f3e8,plinth=0x8c6a5c,roof=0x6d7a6a,gold=0xd4af37,green=0x4f7a58,dark=0x3a4046
const axis=7.6

type Lod=0|1|2

/** An ochre arm: plinth, grooved walls, tall windows, white cornice. */
function arm(f:Face,span:Span,front:number,back:number,y:number,high:number,lod:Lod,blind:readonly number[]=[]){
  const walls=mass(f,span,front,back,y-2.5,y+high,ochre,roof)
  band(f,span,front,back,y-2.5,3.5,.18,plinth)
  band(f,span,front,back,y+high-1.5,.3,.2,white)
  band(f,span,front,back,y+high-.5,.6,.55,white)
  for(const [side,g] of walls.entries()){
    if(lod===0)for(let v=1.7;v<high-1.6;v+=.72)g.panel(g.length/2,y+v,g.length,.07,.02,groove)
    if(blind.includes(side)||g.length<6)continue
    for(const x of bays(.8,g.length-.8,Math.max(1,Math.round(g.length/4.6)))){
      g.panel(x,y+2.3,2.3,4.7,.05,white)
      sash(g,x,y+2.65,1.6,4,.09,lod,side)
      if(lod<2)g.box(x,y+7.1,2.7,.3,.35,.35,white,true)
      if(lod===0)for(const s of [-.4,0,.4])g.box(x+s,y+2.65,.05,4,.16,.05,dark)
    }
  }
  return walls
}

/** A triangular white pediment with an ochre field. */
function pediment(f:Face,span:Span,front:number,back:number,y:number,rise:number){
  gable(f,span,front,back,y,rise,white,roof,.45)
  const m=(span[0]+span[1])/2,h=(span[1]-span[0])/2-1.5
  f.poly([m-h,y+.35,front+.03],[m+h,y+.35,front+.03],[m,y+rise-.75,front+.03],[m,y+rise-.75,front+.03],ochre)
}

function drum(f:Face,y:number,lod:Lod){
  const at=[axis,-38] as const,seg=lod===2?16:48,n=12,r=6.3
  prism(f,at,[[8.6,y+11],[8.6,y+14.4]],8,Math.PI/8,white)
  turned(f,at,[[8.5,y+14.4],[7,y+14.9]],seg,roof)
  turned(f,at,[[r,y+14.2],[r,y+21.2]],seg,ochre)
  turned(f,at,[[7.2,y+14.4],[7.2,y+15.3],[6.4,y+15.3]],seg,white)
  for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n,g=tangent(f,at,r,a+Math.PI/n)
    arch(g,0,y+15.8,1.5,4.2,.1,dark,lod===2?4:8)
    if(lod===2)continue
    archivolt(g,0,y+19.25,.78,1.05,.2,.2,white,8)
    turned(f,[at[0]+6.9*Math.cos(a),at[1]+6.9*Math.sin(a)],[[.42,y+15.3],[.34,y+15.6],[.3,y+20]],8,white)
    turned(f,[at[0]+6.9*Math.cos(a),at[1]+6.9*Math.sin(a)],[[.3,y+20],[.46,y+20.6]],8,gold)
  }
  turned(f,at,[[6.3,y+20.6],[7.35,y+20.6],[7.35,y+21.3],[7.7,y+21.7],[7.7,y+22],[6.9,y+22.1]],seg,white)
  turned(f,at,[[6.9,y+22],[6.9,y+22.9]],seg,green)
  turned(f,at,domeProfile(6.9,y+22.9,6.3,lod===2?4:10,1),seg,gold,.08)
  turned(f,at,[[1,y+29.1],[1,y+30.8],[1.25,y+31]],12,white)
  turned(f,at,domeProfile(1.25,y+31,1.2,4,.1),12,gold)
  domeCross(f,at,y+32.1,y+35,12,gold)
}

function belfry(f:Face,y:number,lod:Lod){
  const at=[axis,-8.6] as const
  const tier=(half:number,low:number,high:number)=>{
    const span:Span=[axis-half,axis+half],walls=mass(f,span,at[1]+half,at[1]-half,y+low,y+high,ochre,white)
    band(f,span,at[1]+half,at[1]-half,y+high-.45,.45,.35,white)
    for(const g of walls){
      arch(g,half,y+low+.8,half*.75,(high-low)*.66,.06,dark,lod===2?4:8)
      if(lod<2)for(const x of [.35,2*half-.35])g.box(x,y+low,.5,high-low-.4,.14,.14,white)
    }
  }
  tier(3,10.4,16.2);tier(2.2,16.2,20.4)
  turned(f,at,domeProfile(2.3,y+20.4,1.9,lod===2?3:6,.5),16,gold,.08)
  turned(f,at,[[.5,y+22.2],[.3,y+23.4],[.08,y+26]],8,gold)
  domeCross(f,at,y+25.8,y+27.6,8,gold)
}

export const place:Place={name:'dnipro-cathedral',buildings:[[6428027,{replace({b,building:{p},elevation,lod}){
  const f=new Face(p[11],p[10],b),nave:Span=[0,15.2],cross:Span=[-7.2,22.4]
  const y=Math.max(elevation(...p[11]),elevation(...p[10]),elevation(...inward(f,axis,-38)))+.9
  arm(f,nave,-4.4,-30,y,9.8,lod,[0,2])
  arm(f,cross,-29.8,-46,y,9.8,lod)
  arm(f,[-4.6,19.8],-46,-50.8,y,9.8,lod,[0])
  gable(f,nave,-4.4,-38,y+10.1,2.7,ochre,roof,.5)
  // The transverse roof, with a pediment on each side wall.
  const side=wall(f,[22.4,-29.8],[22.4,-46])
  pediment(side,[1,15.2],.1,-29.7,y+10.1,2.9)
  const other=wall(f,[-7.2,-46],[-7.2,-29.8])
  pediment(other,[1,15.2],.1,-2,y+10.1,2.9)
  gable(f,[-4.6,19.8],-42,-50.8,y+10.1,2.9,ochre,roof,.45)
  // Six columns under a pediment, on a broad stair.
  for(let i=0;i<5;i++)f.box(axis,y-2.5,15.2,1.7+i*.18+(i===4?.1:0),-i*.34,4.8-i*.34,0xb9b2a6,true)
  const shafts=lod===2?6:16
  for(const x of bays(.2,15,6)){
    turned(f,[x,-2.1],[[.72,y],[.72,y+.3],[.58,y+.5],[.57,y+3],[.47,y+8.1],[.47,y+8.3],[.72,y+8.9],[.72,y+9]],shafts,white)
  }
  f.box(axis,y+9,15.4,1.3,-1.3,3.4,white,true)
  f.box(axis,y+10,16.4,.35,-.8,3.9,white,true)
  pediment(f,[-.5,15.7],-1.1,-6,y+10.35,2.9)
  const front=new Face(inward(f,0,-4.4),inward(f,15.2,-4.4),b)
  for(const [i,x] of [axis-4.9,axis,axis+4.9].entries()){
    const h=i===1?5.4:4.4
    front.panel(x,y,i===1?3.1:2.5,h+.5,.06,white)
    front.panel(x,y+.05,i===1?2.2:1.7,h,.1,0x5d3a26)
    if(lod===0)markDoor(front,'door',x,y,i===1?{name:'Преображенський собор'}:undefined)
  }
  belfry(f,y,lod);drum(f,y,lod)
  return true
}}]]}
