import {primaryId,primaryStairs} from '../edu/alefPrimaryPlan.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {strip} from '../fittings.ts'
import {downspout} from '../downspout.ts'
import type {Elevation} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

const green=0x285741,ivory=0xdedfd4,zinc=0x969c95

function porch(f:Face,stair:typeof primaryStairs[number],grade:Elevation,lod:number){
  const x=f.length*stair.center,h=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,grade,stair)
  const half=stair.width/2+.13,depth=stair.landing+stair.count*tread
  const main=stair.edge===5,w=main?1.72:1.38
  for(let i=0;i<=stair.count;i++){
    const d=stair.landing+tread*i,y=h-riser*i
    f.box(x,y-.32,stair.width,.32,d,d+.04,0xa56457,true)
    if(!lod)f.box(x,y-.044,stair.width,.046,d+.018,.07,0xca9382)
  }
  f.box(x,h,w+.18,2.41,.09,.13,0x25392e)
  for(const side of [-1,1]){
    const u=x+side*half,leaf=x+side*w*.25
    f.box(leaf,h+.022,w/2-.023,2.29,.121,.065,green)
    f.box(u,h-1.13,.26,1.16,depth,depth+.04,0xba786a,true)
    f.box(u,h+.027,.305,.069,depth+.025,depth+.05,0xd69880,true)
    for(const d of [.26,depth-.27])f.box(u,h+.09,.075,2.62,d,.083,green,true)
    if(lod<2){
      f.box(x+side*.105,h+.94,.032,.32,.209,.09,0xc5b389)
      for(const a of [.18,1,2.2])f.box(x+side*(w/2-.09),h+a,.088,.073,.166,.05,0x57635a)
      strip(f,u,h+2.07,x+side*(half-.53),h+2.65,depth-.26,.066,green)
      for(const a of [.14,1.06])f.panel(leaf,h+a,w*.405,.82,.134,0x305f48)
    }
  }
  const roof=depth+.17
  f.box(x,h+2.65,half*2+.6,.083,roof,roof+.19,0x44584a,true)
  f.box(x,h+2.73,half*2+.64,.082,roof+.038,roof+.18,0xd6d6c8,true)
  if(!lod)for(let k=-6;k<=6;k++)f.box(x+k*half/5,h+2.805,.037,.029,roof+.05,roof+.1,zinc)
  if(main&&lod<2){
    f.box(x-1.88,h+1.49,.79,.49,.102,.089,0x274163)
    f.text('ОРТ-АЛЄФ',x-1.88,h+1.8,.113,.114,0xf0dfb5)
    f.text('21-Б',x-1.88,h+1.59,.13,.114,ivory)
  }
}

function windowBay(f:Face,x:number,y:number,w:number,upper:boolean,index:number,lod:number){
  f.panel(x,y-.06,w+.15,1.87,.036,0x837d70)
  f.pane(x,y,w,1.73,.058,index%12,0xd8dfd9)
  f.panel(x,y+1.59,w+.07,.155,.072,upper?ivory:0x486657)
  if(lod===2)return
  f.box(x,y-.068,w+.17,.075,.18,.182,zinc,true)
  for(const k of [-.49,0,.49])f.panel(x+w*k,y,.056,1.74,.09,ivory)
  f.panel(x,y+1.29,w,.058,.1,ivory)
  if(!lod&&upper&&index%5<3){
    for(let i=1;i<9;i++)f.panel(x+w*(i/9-.5),y,.021,1.7,.128,0xbac1b9)
    for(const h of [.28,1.41])f.panel(x,y+h,w,.026,.132,0x9ca49a)
  }
}

const primary:BuildingHooks={facade({building,b,top,y,bottom,lod,elevation}){
  // Edge directions must match Approach even on the recessed end bays.
  for(const [edge,a] of building.p.entries()){
    const f=new Face(building.p[(edge+1)%building.p.length],a,b),w=f.length,m=w/2
    const stairs=primaryStairs.find(r=>r.edge===edge)
    f.panel(m,bottom,w,top-bottom,0,edge===5?0xdbcbb1:0xd0c1a6,b.brick,3.2)
    f.box(m,bottom,w,y+.53-bottom,.054,.084,0x877865)
    f.box(m,y+.51,w,.07,.098,.12,0xa59882)
    for(let i=0;i<3;i++)f.panel(m,top-.48-.18*i,w,.092,.018,0xb07859,b.brick,3.2)
    f.box(m,top-.22,w+.18,.226,.22,.31,0xa69c88,true)
    f.box(m,top,w+.24,.091,.27,.34,zinc,true)
    if(stairs)porch(f,stairs,elevation,lod)
    if(w<5)continue
    const n=Math.round((w-.65)/2.95),bay=(w-.65)/n
    for(let i=0;i<n;i++){
      const x=.325+bay*(i+.5),dx=stairs?Math.abs(x-w*stairs.center):Infinity
      for(let row=0;row<2;row++){
        if(!row&&dx<1.9)continue
        const narrow=!row&&(dx<4.4||edge===0||edge===2)
        windowBay(f,x,y+.97+3.37*row,narrow?.98:1.87,!!row,i+row*3+edge,lod)
      }
      if(!lod&&i%3===0&&dx>2)f.panel(x,y+.2,.58,.2,.068,0x544f44)
    }
    if(lod<2&&w>10)downspout(f,.3,top,elevation,'zinc',!lod)
    if(edge===1){
      for(const u of [8,17,24,36]){
        f.box(u,top-.08,.76,.67,-4.3,.69,0x9a907b,true)
        f.box(u,top+.58,.9,.084,-4.23,.84,0x6f746e,true)
      }
    }
  }
  return true
}}
export const place:Place={name:'alef-primary',buildings:[[primaryId,primary]]}
