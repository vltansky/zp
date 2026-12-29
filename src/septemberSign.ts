import {BoxGeometry,CylinderGeometry,PlaneGeometry} from 'three'
import {poster} from './avenuePosters.ts'
import {detailFrame,round} from './detailPlay.ts'
import type {BoardArt} from './roadsideAds.ts'
import type {Display,Design} from './sobornyiAds2015.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point,Elevation} from './types.ts'

const steel=0x686969,frame=0xa9aba7
// One continuous shallow sag between the tie points. Deform the back too,
// so the unprinted side wraps around the same silhouette from the street.
const cloth=new PlaneGeometry(1,1,32,1),lining=new BoxGeometry(1,1,1,32)
for(const geo of [cloth,lining]){
  geo.userData.windBanner=true
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const t=pos.getX(i)*2,slack=1-t*t
    pos.setY(i,pos.getY(i)-slack*(.14+.012*Math.sin(t*13)))
    pos.setZ(i,pos.getZ(i)+slack*.062*Math.sin(t*15)/(geo===cloth?1:.045))
  }
  geo.computeVertexNormals()
}
const ring=new CylinderGeometry(.5,.5,1,24)
// A printed cloth on two wires between standards that already stand there.
export function clothSpan(batch:Batch,print:BoardArt,wire:number,p:Point,a:number,height:Elevation,lod:number){
  const {block}=detailFrame(batch,p,a,height),run=(wire-14)/2
  for(const side of [-1,1])for(const h of [6.89,7.77]){
    block([side*(7+run/2),h,0],run,.022,.022,steel)
    if(!lod)block([side*7,h,0],.16,.054,.055,frame)
  }
  block([0,7.33,0],14,.9,.045,0xccc6b8,0,lining)
  if(typeof document!=='undefined')poster(batch,print,p[0]-.034*Math.sin(a),height(...p)+7.33,p[1]+.034*Math.cos(a),a,14,.88,cloth)
}
export function septemberSign(batch:Batch,blocks:Blocker[],ad:Display,p:Point,a:number,height:Elevation,lod:number){
  const [x,z]=p,y=height(x,z),c=Math.cos(a),s=Math.sin(a)
  const {block,shadow}=detailFrame(batch,p,a,height)
  function face(design:Design,u:number,h:number,d:number,w:number,t:number,turn=0){
    if(typeof document!=='undefined')poster(batch,`sep:${design}`,x+u*c-d*s,y+h,z+u*s+d*c,a+turn,w,t)
  }
  if(ad.form==='span')return clothSpan(batch,`sep:${ad.art}`,ad.wire,p,a,height,lod)
  // Folded metal returns around the print, with two rear battens.
  function rails(u:number,h:number,d:number,w:number,t:number){
    if(lod>1)return
    for(const side of [-1,1]){
      block([u,h+side*(t/2-.025),d],w+.01,.061,.31,side>0?0xd7d5c9:steel)
      if(!lod)block([u+side*w*.34,h,d-.15],.072,t-.08,.08,steel)
    }
  }
  if(ad.form==='pole'){
    // Attach immediately in front of the transverse wire. Leave the
    // 6.12 m contact line clear and the pavement beneath the bracket open.
    const u=ad.side*3.2
    for(const h of [5.32,7.66])block([u,h,.19],6.52,.13,.21,steel)
    block([0,6.49,.16],.29,2.58,.34,steel)
    block([u,6.49,.39],6.08,2.94,.23,frame)
    rails(u,6.49,.39,6.08,2.94)
    face(ad.art,u,6.49,.522,5.94,2.82)
    if(ad.small){
      block([ad.side*.84,4.19,.04],1.74,.072,.085,steel)
      block([ad.side*1.05,3.34,.04],1.13,1.74,.14,steel)
      face('osbb',ad.side*1.05,3.34,.122,1.02,1.62)
    }
    return
  }
  if(ad.form==='median'){
    if(ad.art==='phone'||ad.art==='tablet'||ad.art==='laptop'){
      block([0,.27,0],.43,.59,.26,0x868686)
      block([0,1.49,0],1.02,1.91,.24,0xb1b0ab)
      if(lod<2){
        for(const side of [-1,1])block([0,1.49,side*.123],.952,1.83,.021,0x595651)
        for(const side of [-1,1])for(let i=0;i<8;i++)
          block([side*.17,.06+i*.059,.138],.047,.059,.013,i%2?0xa53431:0xf9efdc)
      }
      face(ad.art,0,1.49,.144,.9,1.77)
      face(ad.reverse,0,1.49,-.144,.9,1.77,Math.PI)
      for(const u of [-.32,0,.32])blocks.push([x+u*c,z+u*s,.19])
      if(!lod)shadow(0,0,.93,.68)
      return
    }
    block([0,.24,0],.36,.53,.24,0x8b908c)
    if(lod<2){
      block([0,.052,0],.58,.108,.35,steel)
      block([0,.52,0],.48,.074,.29,0x252729)
      block([0,1.49,0],1.285,1.899,.146,0xbdbeb1)
      for(const side of [-1,1])block([side*.602,1.49,0],.051,1.86,.212,0x242321)
    }
    block([0,1.49,0],1.26,1.88,.19,0x333332)
    face(ad.art,0,1.49,.107,1.14,1.76)
    face(ad.reverse,0,1.49,-.107,1.14,1.76,Math.PI)
    for(const u of [-.44,0,.44])blocks.push([x+u*c,z+u*s,.22])
    if(!lod)shadow(0,0,1.1,.72)
    return
  }
  if(ad.form==='billboard'){
    blocks.push([x,z,.55])
    block([0,.14,0],.96,.33,.86,0xaaa599)
    block([0,1.72,0],.35,3.44,.35,steel,0,round)
    block([0,4.74,0],6,3,.25,frame)
    rails(0,4.74,0,6,3)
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
  const blue=0x203758
  for(const s of [-1,1]){
    block([0,3.58+s*1.503,0],5.31,.165,5.31,frame)
    for(const t of [-1,1]){
      block([s*2.575,3.58,t*2.575],.17,3.18,.17,blue)
      if(!lod)block([s*.873,3.3,t*.873],.128,6.57,.128,blue)
    }
  }
  block([0,8.17,0],.36,4.12,.36,0x293648,0,round)
  block([0,7.93,0],1.79,1.72,1.79,frame)
  for(const h of [6.67,6.92,8.94])block([0,h,0],.64,.079,.64,steel,0,round)
  // The open hoop is separate from the smaller drum carrying the clock.
  block([0,8.36,0],3.72,.39,3.72,blue,0,ring)
  block([0,8.14,0],3.79,.083,3.79,frame,0,ring)
  block([0,10.03,0],1.99,1.89,1.99,frame)
  for(let i=0;i<8;i++){
    const turn=i*Math.PI/4,u=-Math.sin(turn),v=Math.cos(turn)
    block([u*2.12,7.75,v*2.12],1.8,.32,.12,blue,-turn)
    for(const h of [7.565,7.935])block([u*2.12,h,v*2.12],1.83,.054,.168,frame,-turn)
    if(i%2){
      block([u*1.82,8.36,v*1.82],1.15,.41,.14,0x14141a,-turn)
      face('time',u*1.91,8.36,v*1.91,1.05,.34,turn)
      continue
    }
    block([u*1.5,7.77,v*1.5],.12,.11,1.24,steel,-turn)
    face('tower',u*1.01,10.03,v*1.01,1.81,1.75,turn)
    face('clock',u*2.19,7.75,v*2.19,1.73,.3,turn)
  }
  if(!lod)shadow(0,0,3.7)
}
