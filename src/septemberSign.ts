import {poster} from './avenuePosters.ts'
import {detailFrame,round} from './detailPlay.ts'
import type {Display,Design} from './sobornyiAds2015.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point,Elevation} from './types.ts'

const steel=0x686969,frame=0xa9aba7
export function septemberSign(batch:Batch,blocks:Blocker[],ad:Display,p:Point,a:number,height:Elevation,lod:number){
  const [x,z]=p,y=height(x,z),c=Math.cos(a),s=Math.sin(a)
  const {block,shadow}=detailFrame(batch,p,a,height)
  // Photographed side only. Unseen backs keep the finish of the housing.
  function face(design:Design,u:number,h:number,d:number,w:number,t:number,turn=0){
    if(typeof document!=='undefined')poster(batch,`sep:${design}`,x+u*c-d*s,y+h,z+u*s+d*c,a+turn,w,t)
  }
  if(ad.form==='span'){
    block([0,7.78,0],ad.wire,.027,.027,steel)
    block([0,6.88,0],ad.wire,.019,.019,steel)
    block([0,7.33,0],14.1,.91,.045,0xd5cbbb)
    face(ad.art,0,7.33,.034,14,.88)
    return
  }
  if(ad.form==='pole'){
    // Attach immediately in front of the transverse wire. Leave the
    // 6.12 m contact line clear and the pavement beneath the bracket open.
    const u=ad.side*3.2
    for(const h of [5.32,7.66])block([u,h,.19],6.52,.13,.21,steel)
    block([0,6.49,.16],.29,2.58,.34,steel)
    block([u,6.49,.39],6.08,2.94,.23,frame)
    face(ad.art,u,6.49,.522,5.94,2.82)
    if(ad.small){
      block([ad.side*.84,4.19,.04],1.74,.072,.085,steel)
      block([ad.side*1.05,3.34,.04],1.13,1.74,.14,steel)
      face('osbb',ad.side*1.05,3.34,.122,1.02,1.62)
    }
    return
  }
  if(ad.form==='median'){
    block([0,.31,0],.57,.68,.32,steel)
    block([0,1.49,0],1.26,1.88,.19,0x333332)
    face(ad.art,0,1.49,.107,1.14,1.76)
    for(const u of [-.44,0,.44])blocks.push([x+u*c,z+u*s,.22])
    if(!lod)shadow(0,0,1.1,.72)
    return
  }
  if(ad.form==='billboard'){
    blocks.push([x,z,.55])
    block([0,.14,0],.96,.33,.86,0xaaa599)
    block([0,1.72,0],.35,3.44,.35,steel,0,round)
    block([0,4.74,0],6,3,.25,frame)
    face(ad.art,0,4.74,.14,5.84,2.86)
    if(!lod)shadow(0,0,1.6)
    return
  }
  // Metalistiv: two photographed car faces, concrete pier and blue ring.
  blocks.push([x,z,1.36])
  block([0,3.28,0],1.83,6.62,1.83,frame)
  block([0,3.58,0],5.25,3.16,5.25,steel)
  face('redCar',0,3.58,2.64,5.06,2.93)
  face('silverCar',-2.64,3.58,0,5.06,2.93,Math.PI/2)
  block([0,8.17,0],.36,4.12,.36,0x293648,0,round)
  block([0,7.95,0],4.66,.52,4.66,0x223651,0,round)
  block([0,7.63,0],4.74,.1,4.74,frame,0,round)
  block([0,10.03,0],1.99,1.89,1.99,frame)
  for(let i=0;i<4;i++){
    const turn=i*Math.PI/2,u=-Math.sin(turn),v=Math.cos(turn)
    face('tower',u*1.01,10.03,v*1.01,1.81,1.75,turn)
    const edge=turn+Math.PI/8
    face('clock',-Math.sin(edge)*2.17,7.95,Math.cos(edge)*2.17,1.7,.42,edge)
  }
  if(!lod)shadow(0,0,3.7)
}
