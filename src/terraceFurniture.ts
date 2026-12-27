import {BoxGeometry,CylinderGeometry} from 'three'
import {detailFrame,dome,round} from './detailPlay.ts'
import type {Batch,Blocker} from './street.ts'
import type {Elevation,Point} from './types.ts'

export type TerraceRail='lattice'|'panel'|'cream'|'balusters'|'canvas'|'timber'|'flowers'

// The barrier and all five collision discs belong to the same street cell.
// Its local x runs along the rail, including the return beside the steps.
export function cafeRail(batch:Batch,blocks:Blocker[],p:Point,angle:number,height:Elevation,lod:number,style:TerraceRail){
  const {block,ground,rod}=detailFrame(batch,p,angle,height)
  const white=0xf3f0e5,wood=0x422f26,stone=style==='balusters',cloth=style==='canvas'
  const color=stone?white:cloth?0xc0c3bd:wood
  for(let i=-2;i<=2;i++)blocks.push([p[0]+i*.5*Math.cos(angle),p[1]+i*.5*Math.sin(angle),.22])
  for(const x of [-1.07,1.07]){
    const w=stone?.24:.068,h=ground(x,0)
    block([x,(.99+h)/2,0],w,1.02-h,w,color)
    if(stone)block([x,1,0],.29,.07,.29,white)
  }
  block([0,.92,0],2.18,stone?.12:.055,stone?.22:.068,color)
  if(style==='lattice'){
    // ZaBor 1379, frames 12–14. Timber screen with a yellow banner.
    for(const u of [-1.07,1.07]){
      block([u,1.68,0],.096,1.68,.096,wood)
      block([u,2.44,-.92],.09,.135,2.24,wood)
    }
    block([0,2.55,-.92],2.33,.105,2.34,0x452d23)
    block([0,.42,0],2.1,.92,.092,0x633c29)
    block([0,2.37,0],2.2,.1,.14,wood)
    block([0,1.91,.066],2.13,.4,.026,0xe4b64f)
    if(lod===2)return
    for(let i=-5;i<=5;i++)block([i*.18,.44,.05],.145,.84,.045,0x8a4926)
    // Clip the two runs of diagonals to the timber frame.
    for(const side of [-1,1])for(let i=-5;i<=5;i++){
      const a=i*.3,lo=Math.max(-.69,-1.04-a),hi=Math.min(.69,1.04-a)
      rod([side*(a+lo),1.63+lo,0],[side*(a+hi),1.63+hi,0],.034,0x995834)
    }
  }else if(style==='panel'||style==='cream'){
    const pale=style==='cream'
    block([0,.44,0],2.08,.81,.055,pale?0xc7af7c:0x332925)
    if(pale){
      block([0,.04,0],2.19,.2,.19,wood)
      if(lod<2){
        block([0,.22,.11],1.3,.31,.22,0x593724)
        for(let i=-2;i<=2;i++)block([i*.263,.4,.122],.37,.34,.27,i%2?0x536f29:0x637a32,0,dome)
      }
    }
    if(!lod){
      for(const x of [-.54,0,.54])block([x,.45,0],.05,.85,.074,pale?wood:0xbda994)
      for(const y of [.09,.84])block([0,y,0],2.13,.045,.08,pale?wood:0xbda994)
    }
  }else if(stone){
    block([0,.12,0],2.14,.25,.21,white)
    for(let i=-2;i<=2;i++){
      const x=i*.385
      block([x,.55,0],.12,.64,.12,white,0,round)
      if(lod<2){
        block([x,.5,0],.235,.33,.235,white,0,dome)
        for(const y of [.29,.82])block([x,y,0],.2,.085,.2,white)
      }
    }
  }else if(cloth){
    block([0,.45,0],2.08,.76,.024,0x9f2426)
    if(!lod)for(const x of [-1,1])for(let i=0;i<6;i++)block([x,.15+i*.12,0],.034,.034,.041,color)
  }else if(style==='timber'){
    for(let i=0;i<4;i++)block([0,.13+i*.21,0],2.12,.195,.05,i%2?0x503327:0x40281f)
  }else{
    block([0,.09,0],2.14,.052,.058,wood)
    block([0,.5,0],.068,1.05,.068,wood)
    if(lod===2)return
    for(const x of [-.535,.535]){
      for(const s of [-1,1])rod([x-.51*s,.11,s*.02],[x+.51*s,.9,s*.02],.042,wood)
      block([x,.49,-.13],.28,.24,.28,0x30201d,0,round)
      block([x,.64,-.13],.36,.18,.3,0x396137,0,dome)
      if(!lod)for(let i=-1;i<=1;i++)block([x+.096*i,.725-.06*Math.abs(i),-.2],.105,.103,.12,0xc53049,0,dome)
    }
  }
}

// The light band and dark red parasol are visible above the white parapet.
const parasol=new CylinderGeometry(.15,1.17,.42,8)
export function fiestaParasol(batch:Batch,p:Point,angle:number,height:Elevation){
  const {block}=detailFrame(batch,p,angle,height)
  block([0,1.61,0],.046,2.09,.046,0xe5e0cd,0,round)
  block([0,2.52,0],1,1,1,0xd64156,Math.PI/8,parasol)
  block([0,2.24,0],2.34,.15,2.34,0xfff9ee,Math.PI/8,round)
  block([0,2.74,0],.33,.05,.33,0xfff9ee,Math.PI/8,round)
}

// Tables stand 2.51 m from the wall. Run back to the facade from the
// front lip, 16 cm beyond the posts, leaving the door aisle open.
const run=3.56,rise=.39
const slope=new BoxGeometry(2.34,.076,Math.hypot(run,rise)).rotateX(Math.atan2(rise,run))
// Low pitched roof and a solid valance instead of a central parasol.
export function terraceRoof(batch:Batch,p:Point,angle:number,height:Elevation,cloth:boolean){
  const {block}=detailFrame(batch,p,angle,height)
  const color=cloth?0xa33539:0x48352e
  for(const x of [-1.07,1.07])block([x,1.57,.92],.063,1.26,.063,0x382d28)
  block([0,2.25+rise/2,1.08-run/2],1,1,1,color,0,slope)
  block([0,2.16,1.08],2.35,.21,.055,color)
}
