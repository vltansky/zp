import {poster} from './avenuePosters.ts'
import {detailFrame,round} from './detailPlay.ts'
import {clothSpan} from './septemberSign.ts'
import type {BoardArt,Roadside} from './roadsideAds.ts'
import type {Batch,Blocker} from './street.ts'
import type {Elevation,Point} from './types.ts'

const steel=0x686969,frame=0xa9aba7,red=0x9c2a2c

export function roadsideSign(batch:Batch,blocks:Blocker[],ad:Roadside,p:Point,angle:number,height:Elevation,lod:number){
  if(ad.form==='cloth')return clothSpan(batch,ad.art,ad.wire,p,angle,height,lod)
  const {block,shadow}=detailFrame(batch,p,angle,height)
  const y=height(...p),c=Math.cos(angle),s=Math.sin(angle)
  // Collision-only sweeps run without a DOM and never paint.
  function face(art:BoardArt,h:number,out:number,w:number,t:number,back=false){
    if(typeof document==='undefined')return
    const side=back?-1:1
    poster(batch,art,p[0]-side*out*s,y+h,p[1]+side*out*c,back?angle+Math.PI:angle,w,t)
  }
  if(ad.form==='flag'||ad.form==='stele'){
    const flag=ad.form==='flag',w=flag?.62:1.7,t=flag?1.75:2.9,h=flag?3.1:1.62
    blocks.push([...p,flag?.14:.85])
    if(flag)block([-.4,2,0],.09,4,.09,frame,0,round)
    else if(lod<2)block([0,.09,0],1.9,.18,.5,steel)
    block([0,h,0],w+.06,t+.06,flag?.1:.24,steel)
    for(const back of [false,true])face(`road:${ad.art}`,h,flag?.06:.13,w,t,back)
    if(!lod&&!flag)shadow(0,0,2.2,.9)
    return
  }
  blocks.push([...p,.55])
  if(ad.form==='prism'){
    block([0,1.72,0],.42,3.44,.42,steel,0,round)
    if(lod<2)block([0,.14,0],1.8,.33,1.8,0xaaa599)
    for(const [i,art] of ad.art.entries()){
      const turn=angle+i*2*Math.PI/3
      detailFrame(batch,p,turn,height).block([0,4.74,1.77],6.12,3.12,.12,frame)
      if(typeof document!=='undefined')poster(batch,art,p[0]-1.85*Math.sin(turn),y+4.74,p[1]+1.85*Math.cos(turn),turn,5.88,2.88)
    }
    if(!lod)shadow(0,0,3.4)
    return
  }
  const tone=ad.tone==='red'?red:steel
  if(ad.legs==='pair')for(const u of [-.55,.55])block([u,1.72,0],.2,3.44,.24,tone)
  else if(ad.tone==='banded'&&lod<2){
    for(let i=0;i<6;i++)block([0,.29+i*.573,0],.38,.573,.38,i%2?0x3c78a8:0xe8e9e4,0,round)
  }else block([0,1.72,0],.35,3.44,.35,tone,0,round)
  if(lod<2)block([0,.14,0],ad.legs==='pair'?1.8:1,.33,.9,0xaaa599)
  // A printed frame all round and a ribbed sheet where nobody rents the back.
  block([0,4.74,0],6.12,3.12,.24,ad.tone==='red'?red:frame)
  face(ad.art,4.74,.13,5.88,2.88)
  if(ad.reverse)face(ad.reverse,4.74,.13,5.88,2.88,true)
  else if(lod<2){
    for(const h of [3.75,5.73])block([0,h,-.16],5.7,.1,.09,steel)
    if(!lod)for(const u of [-2,-.67,.67,2])block([u,4.74,-.15],.09,2.9,.07,steel)
  }
  if(!lod)shadow(0,0,1.7)
}
