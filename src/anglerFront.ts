import {anglerMural} from './anglerMural.ts'
import type {Face,Vertex} from './masonry.ts'
import {shopDoor,type Frontage} from './storefronts.ts'
import {displayGlass} from './shopGlass.ts'

type Stroke=readonly [left:number,bottom:number,right:number,top:number]
const letters:Record<string,readonly Stroke[]>={
  F:[[0,0,.18,1],[.18,.78,1,1],[.18,.40,.8,.59]],
  L:[[0,0,.18,1],[.18,0,1,.22]],
  A:[[0,0,.18,1],[.82,0,1,1],[.18,.78,.82,1],[.18,.36,.82,.55]],
  G:[[0,0,.18,1],[.18,.78,1,1],[.18,0,1,.22],[.82,.22,1,.57],[.50,.38,.82,.57]],
  M:[[0,0,.18,1],[.83,0,1,1],[.18,.78,.83,1],[.41,.15,.59,.78]],
  N:[[0,0,.18,1],[.82,0,1,1]],
}

function sign(f:Face,name:string,x:number,y:number,w:number){
  f.box(x,y,w,.95,.452,.190,0x263a72)
  f.panel(x,y+.014,w,.026,.455,0x18284f)
  f.panel(x,y+.905,w,.030,.455,0x3a548c)
  const a=x-w*.412,b=x+w*.357,d=.456
  f.poly([a,y+.148,d],[b,y+.148,d],[b+.37,y+.818,d],[a+.37,y+.818,d],0x63abbf)
  const textWidth=w*.72
  const pitch=textWidth/name.length
  for(const [i,ch] of [...name.toUpperCase()].entries()){
    const glyph=letters[ch]
    if(!glyph)continue
    const origin=x-textWidth/2+pitch*i-.11
    const p=(u:number,v:number):Vertex=>[origin+u*pitch*.84+v*.265,y+.295+v*.375,d+.002]
    if(ch==='N')f.poly(p(.15,.72),p(.83,0),p(.87,.285),p(.15,1),0xf6f6ed)
    for(const [l,bt,r,t] of glyph)f.poly(p(l,bt),p(r,bt),p(r,t),p(l,t),0xf6f6ed)
  }
}

export function anglerFront(f:Face,front:Frontage,grade:number,index:number,near:boolean){
  const {width:w,center:x}=front
  const left=x-w/2
  const door=shopDoor(front),doorWidth=1.53
  const rise=.39,threshold=grade+rise,header=grade+3.54,doorHead=threshold+1.99
  const frame=0xaeadab,trim=0xd2d1c9
  // Keep the normal center quad and room cell for reflections and the
  // storefront audit. Only the glass clear of the printed film is exposed.
  displayGlass(f,x,threshold,w-.05,header-threshold,index)
  f.box(x,grade-.38,w,rise+.38,.38,.19,0x45443d)
  for(const [width,depth,level] of [[4.92,1.62,.13],[4.73,1.26,.26],[4.54,.90,rise]]){
    // The pavement slopes away from one end of the stair. Sink each riser
    // below the low corner so light cannot pass under the bottom tread.
    f.box(door-.06,grade-.82,width,level+.82,depth,depth-.32,0x967865)
    f.panel(door-.06,grade+level-.027,width,.027,depth+.003,0xc7a694)
    for(let i=1;i<9;i++){
      const u=door-.06+width*(i/9-.5)
      f.panel(u,grade+level-.127,.011,.121,depth+.004,0x877970)
      const y=grade+level+.001
      f.poly([u-.006,y,depth],[u+.006,y,depth],[u+.006,y,depth-.34],[u-.006,y,depth-.34],0x877970)
    }
  }
  anglerMural(f,left,threshold,w,header-threshold,door,doorWidth,doorHead)
  sign(f,front.name,x,header,w)
  for(const u of [left+.018,left+w-.018]){
    f.box(u,threshold,.047,header-threshold,.391,.05,0x373d38)
  }
  f.panel(door,threshold+.02,doorWidth,.049,.388,trim)
  f.panel(door,doorHead-.066,doorWidth,.067,.388,trim)
  for(const u of [door-doorWidth/2+.039,door,door+doorWidth/2-.039]){
    f.box(u,threshold,.072,doorHead-threshold,.393,.071,frame)
    f.panel(u-.019,threshold,.013,doorHead-threshold,.395,trim)
  }
  for(const s of [-1,1]){
    const leaf=door+s*.382
    f.panel(leaf,threshold+.085,.663,.074,.385,frame)
    f.panel(leaf,doorHead-.141,.668,.044,.385,frame)
    f.box(door+s*.116,threshold+.82,.027,.259,.466,.030,trim)
    for(const y of [.82,1.05])f.box(door+s*.116,threshold+y,.027,.029,.466,.075,trim)
  }
  if(near){
    f.panel(door-.40,threshold+.71,.283,.46,.372,0x283549)
    f.panel(door-.40,threshold+.77,.25,.19,.374,0xab8d56)
    f.panel(door-.40,threshold+1.074,.217,.023,.375,0xc6d1dc)
    for(let i=0;i<4;i++)f.panel(door+.39,threshold+1.06+i*.10,.245-i*.028,.017,.372,0xc4ccca)
  }
}
