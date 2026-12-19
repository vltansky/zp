import {CylinderGeometry} from 'three'
import {detailFrame} from '../detailPlay.ts'
import {annualPatch} from '../flowerbeds.ts'
import {size,type Cell,type World} from '../geography.ts'
import type {Batch,Blocker} from '../street.ts'
import {osnovaBars,osnovaBeam,osnovaCurbs,osnovaGoal,osnovaHoop,osnovaId,osnovaPlanter,osnovaPoint,osnovaTrees,osnovaWallBars} from './osnovaPlan.ts'

const green=0x3c7854
const whitewash=new CylinderGeometry(.44,.6,1,8)
const basket=new CylinderGeometry(.5,.5,1,12,1,true)

function sportsFrame(batch:Batch,w:World,{p,yaw}:typeof osnovaGoal,blocks:Blocker[]){
  const reserve=(u:number,v:number,r:number)=>{
    blocks.push([p[0]+u*Math.cos(yaw)-v*Math.sin(yaw),p[1]+u*Math.sin(yaw)+v*Math.cos(yaw),r])
  }
  return {...detailFrame(batch,p,yaw,w.height),reserve}
}

function footballGoal(batch:Batch,w:World,lod:number,blocks:Blocker[]){
  const {width,height}=osnovaGoal,half=width/2
  const {rod,ground,reserve}=sportsFrame(batch,w,osnovaGoal,blocks)
  const mustard=0xbda160,red=0x8d5144,net=0x55594e
  const cross=lod===2?1:11,post=lod===2?1:7
  for(let i=0;i<cross;i++){
    rod([-half+width*i/cross,height,0],[-half+width*(i+1)/cross,height,0],.075,i%2?red:mustard)
  }
  for(const u of [-half,half]){
    const foot=ground(u,0),back=ground(u,.84)
    reserve(u,0,.09)
    for(let i=0;i<post;i++){
      rod([u,foot+(height-foot)*i/post,0],[u,foot+(height-foot)*(i+1)/post,0],.075,i%2?red:mustard)
    }
    if(lod<2)rod([u,height,0],[u,back,.84],.053,net)
  }
  if(lod===0){
    for(let i=1;i<14;i++){
      const u=-half+width*i/14
      rod([u,height,0],[u,ground(u,.84)+.02,.84],.013,net)
    }
    for(let i=1;i<9;i++){
      const t=i/9,y=height*(1-t),v=.84*t
      rod([-half,y,v],[half,y,v],.012,net)
    }
  }
}

function wallBars(batch:Batch,w:World,lod:number,blocks:Blocker[]){
  const {width,height}=osnovaWallBars,half=width/2
  const {rod,ground,reserve}=sportsFrame(batch,w,osnovaWallBars,blocks)
  for(const u of [-half,half]){
    rod([u,ground(u,0),0],[u,height,0],.086,green)
    reserve(u,0,.11)
  }
  const rungs=lod===2?5:9
  for(let i=0;i<rungs;i++){
    const y=.36+1.68*i/(rungs-1)
    rod([-half,y,0],[half,y,0],.038,0x718271)
  }
}

function balanceBeam(batch:Batch,w:World,blocks:Blocker[]){
  const {width,height}=osnovaBeam,half=width/2,end=half+1.12
  const {rod,ground,reserve}=sportsFrame(batch,w,osnovaBeam,blocks)
  for(const u of [-half,half])rod([u,ground(u,0),0],[u,height,0],.078,green)
  rod([-half-.12,height,0],[half,height,0],.11,green,.146)
  rod([half,height,0],[end,ground(end,0)+.075,0],.11,green,.146)
  for(const u of [-half,-.42,0,.42,half,1.26,1.68])reserve(u,0,.11)
}

export function osnovaYard(batch:Batch,w:World,c:Cell,lod:number,blocks:Blocker[]){
  if(c.i<13||c.i>14||c.j!==8)return
  const inside=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  if(inside(...osnovaGoal.p))footballGoal(batch,w,lod,blocks)
  if(inside(...osnovaWallBars.p))wallBars(batch,w,lod,blocks)
  if(inside(...osnovaBeam.p))balanceBeam(batch,w,blocks)
  if(lod<2){
    for(const [[x,z],[u,v]] of osnovaCurbs){
      const d=Math.hypot(u-x,v-z),n=Math.ceil(d/.96)
      for(let i=0;i<n;i++){
        const a=x+(u-x)*(i+.5)/n,b=z+(v-z)*(i+.5)/n
        if(inside(a,b))batch.block(a,w.height(a,b)+.027,b,d/n-.021,.18,.15,i%4?0xbdbbb0:0xa09f95,-Math.atan2(v-z,u-x))
      }
    }
    const approach=w.approaches.find(a=>a.buildingId===osnovaId)
    if(approach)for(const side of [-1,1]){
      const {offset,depth}=osnovaPlanter
      for(let i=-1;i<=1;i++){
        const [x,z]=osnovaPoint(side*offset+i*.21,depth)
        if(inside(x,z))annualPatch(batch,x,approach.floor+.82,z,.7+i,.53,i===0?0xc45943:0xdba43c,lod===0)
      }
    }
    for(const [x,z,h,species] of osnovaTrees){
      if(species!==1||!inside(x,z)||w.wall(x,z,.4))continue
      const y=w.height(x,z)
      batch.block(x,y+.35,z,h*.049,.74,h*.049,0xcac6b8,0,whitewash)
    }
  }

  // The archive ties the green truss to the wall side of the paved sports
  // area. The hoop faces the clearing, while the exercise bars sit off it.
  const {p:[x,z],yaw}=osnovaHoop
  if(inside(x,z)){
    const y=w.height(x,z),cos=Math.cos(yaw),sin=Math.sin(yaw)
    const at=(u:number,h:number,d:number):[number,number,number]=>[x+u*cos+d*sin,y+h,z-u*sin+d*cos]
    for(const s of [-1,1]){
      const u=s*.58
      batch.rod(...at(u,-.07,0),...at(u,2.81,0),.085,green)
      batch.rod(...at(u,1.19,0),...at(u,3.35,1.55),.074,green)
      batch.rod(...at(u,2.81,0),...at(u,3.42,1.55),.064,green)
      const [a,,b]=at(u,0,0)
      blocks.push([a,b,.13])
    }
    batch.block(...at(0,3.42,1.61),1.8,.96,.09,0xd2cbbc,yaw)
    batch.block(...at(0,3.3,1.668),.63,.48,.015,0x9a713e,yaw)
    batch.block(...at(0,3.3,1.679),.53,.386,.012,0xd2cbbc,yaw)
    if(lod<2){
      batch.block(...at(0,3.025,1.95),.46,.066,.46,0x9e5632,0,basket)
      batch.rod(...at(0,2.97,1.62),...at(0,2.99,1.77),.049,green)
    }
  }
  for(const [x,z,h] of osnovaBars){
    if(!inside(x,z))continue
    const y=w.height(x,z)
    for(const d of [-.75,.75]){
      const a=x+d,b=z+d*.18
      batch.rod(a,w.height(a,b),b,a,y+h,b,.068,green)
      blocks.push([a,b,.095])
    }
    batch.rod(x-.77,y+h,z-.14,x+.77,y+h,z+.14,.075,green)
  }
}
