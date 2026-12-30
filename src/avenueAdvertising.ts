import type {Display} from './sobornyiAds2015.ts'
import {septemberSign} from './septemberSign.ts'
import type {Roadside} from './roadsideAds.ts'
import {roadsideSign} from './roadsideSign.ts'
import {boardFaces,hasFaces,type Ad} from './avenueAds.ts'
import {flagSize} from './sobornyiAds2016.ts'
import {poster,type AdPrint} from './avenuePosters.ts'
import {detailFrame,dome,round} from './detailPlay.ts'
import type {Batch,Blocker} from './street.ts'
import type {Elevation,Point} from './types.ts'

const steel=0x62676c,green=0x224935

export function avenueAdvertising(batch:Batch,blocks:Blocker[],ad:Ad|Display|Roadside,p:Point,angle:number,height:Elevation,lod:number){
  const free=typeof ad==='string'?hasFaces(ad)||ad==='miraton':['board','prism','billboard'].includes(ad.form)
  const start=blocks.length
  if(free)batch.beginProp?.('billboard',p[0],height(...p),p[1],undefined,angle)
  drawAdvertising(batch,blocks,ad,p,angle,height,lod)
  if(free)batch.endProp?.(blocks,start)
}
function drawAdvertising(batch:Batch,blocks:Blocker[],ad:Ad|Display|Roadside,p:Point,angle:number,height:Elevation,lod:number){
  if(typeof ad!=='string'&&ad.form==='bracket'){
    const {block}=detailFrame(batch,p,angle,height)
    // The trolley renderer omits masts at its farthest level.
    if(lod===2)block([0,5.35,0],.197,10.7,.197,0xa8a69c,0,round)
    const u=-2.52,center=8.55
    for(const h of [center-.705,center+.705])block([u+.13,h,0],4.84,.052,.065,steel)
    block([u,center,0],4.46,1.41,.06,0x807667)
    if(!lod)for(const x of [-.31,-4.73])block([x,center,0],.055,1.44,.08,0x665848)
    if(typeof document!=='undefined')poster(batch,ad.art,p[0]+u*Math.cos(angle)-.041*Math.sin(angle),
      height(...p)+center,p[1]+u*Math.sin(angle)+.041*Math.cos(angle),angle,4.35,1.32)
    return
  }
  if(typeof ad!=='string'&&ad.form==='wall'){
    const {block}=detailFrame(batch,p,angle,height)
    block([0,ad.y,-.03],ad.w,ad.h,.06,0x3b3a3b)
    if(typeof document!=='undefined')poster(batch,`sep:${ad.art}`,p[0]-.01*Math.sin(angle),height(...p)+ad.y,p[1]+.01*Math.cos(angle),angle,ad.w-.08,ad.h-.08)
    return
  }
  if(typeof ad!=='string'&&ad.form==='arm'){
    // Below the trolley bracket, above the roof of a trolleybus.
    const {block}=detailFrame(batch,p,angle,height),[w,h]=flagSize(ad.art),y=5.3,u=ad.side*(w/2+.16)
    if(lod===2)block([0,5.35,0],.197,10.7,.197,0xa8a69c,0,round)
    for(const v of [y-h/2,y+h/2])block([ad.side*(w+.16)/2,v,0],w+.16,.045,.05,steel)
    block([u,y,0],w,h,.05,0xd9d6cc)
    if(typeof document!=='undefined')for(const side of [1,-1])
      poster(batch,`sep:${ad.art}`,p[0]+u*Math.cos(angle)-side*.034*Math.sin(angle),height(...p)+y,
        p[1]+u*Math.sin(angle)+side*.034*Math.cos(angle),side>0?angle:angle+Math.PI,w-.04,h-.04)
    return
  }
  if(typeof ad!=='string'&&(ad.form==='board'||ad.form==='prism'||ad.form==='cloth'||ad.form==='flag'||ad.form==='stele'))
    return roadsideSign(batch,blocks,ad,p,angle,height,lod)
  if(typeof ad!=='string')return septemberSign(batch,blocks,ad,p,angle,height,lod)
  const [x,z]=p
  const {block,shadow}=detailFrame(batch,p,angle,height)
  if(ad==='banner'){
    // Suspended above the contact wires between the two flower poles.
    block([0,7.75,0],30,.024,.024,steel)
    block([0,7.32,0],15,.86,.04,0xb5332a)
    for(const u of [-5.9,5.9])block([u,7.32,0],3.12,.86,.05,0xffefcc)
    return
  }
  const panel=(y:number,w:number,h:number,d:number,color:number,front:AdPrint,back=front)=>{
    block([0,y,0],w,h,d,color)
    if(typeof document==='undefined')return
    for(const side of [-1,1]){
      const a=angle+(side>0?0:Math.PI),out=d/2+.009
      poster(batch,side>0?front:back,x-Math.sin(a)*out,height(x,z)+y,z+Math.cos(a)*out,a,w-.058,h-.058)
    }
  }
  const radius=ad==='plain-demos'?.17:ad==='drum'?.65:.58
  blocks.push([x,z,radius])
  if(!lod)shadow(0,0,2.35*radius)
  if(ad==='demos'||ad==='plain-demos'){
    block([0,3.98,0],.26,8.06,.26,ad==='demos'?green:steel,0,round)
    // The narrow ends read DEMOS from the pavement. Wider faces carry jewellery.
    panel(4.1,1.16,2.17,.72,0x171418,'jewellery')
    if(typeof document!=='undefined')for(const side of [-1,1]){
      const a=angle+side*Math.PI/2
      poster(batch,'demos',x-Math.sin(a)*.59,height(x,z)+4.1,z+Math.cos(a)*.59,a,.68,2.11)
    }
    if(ad==='plain-demos'){
      for(const [i,color] of [0x3473ac,0xfbc747].entries())block([0,.48+i*.96,0],.27,.96,.27,color,0,round)
      return
    }
    for(let i=0;i<3;i++){
      const y=.42+i*.52,w=1.17-i*.16
      block([0,y-.13,0],w*.88,.27,w*.88,green,0,round)
      block([0,y,0],w,.44,w,0x467635,0,dome)
      if(!lod)for(let j=0;j<9;j++){
        const a=j*Math.PI*2/9+i
        block([Math.sin(a)*w*.42,y+.12,Math.cos(a)*w*.42],.17,.14,.17,j%3?0xe66091:0xecde8e,0,dome)
      }
    }
  }else if(ad==='drum'){
    block([0,1.42,0],1.14,2.84,1.14,0x472e47,0,round)
    for(const y of [.19,2.81])block([0,y,0],1.3,.4,1.3,steel,0,round)
    for(const y of [.61,2.43])block([0,y,0],1.16,.11,1.16,0xd8b671,0,round)
  }else if(ad==='caesar'){
    // Three faces on one core, one of them square to the avenue.
    block([0,.2,0],1.05,.4,1.05,steel,0,round)
    for(let i=0;i<3;i++){
      const a=angle+Math.PI+i*2*Math.PI/3,out=.36
      block([Math.sin(a-angle)*-out,1.5,Math.cos(a-angle)*out],1.26,2.2,.09,0x2d2a2c,-(a-angle))
      if(typeof document!=='undefined')poster(batch,'sep:caesar',x-Math.sin(a)*(out+.055),height(x,z)+1.5,z+Math.cos(a)*(out+.055),a,1.18,2.1)
    }
  }else if(ad==='bank'){
    block([0,.45,0],1.16,.94,.54,steel)
    panel(2.25,1.21,2.86,.41,steel,'bank')
  }else{
    block([0,.17,0],1.08,.39,.81,0xaaa395)
    block([0,1.63,0],.39,3.21,.39,steel,0,round)
    const [front,back]=hasFaces(ad)?boardFaces[ad]:['miraton','field'] as const
    panel(4.05,4.53,2.27,.21,steel,front,back)
  }
}
