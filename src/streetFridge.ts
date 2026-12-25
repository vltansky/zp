import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'
import {detailFrame} from './detailPlay.ts'
import {fridgeSize} from './fridgePlan.ts'
import type {MapDetail} from './mapDetail.ts'

const liveries:Record<string,[body:number,door:number,band:number]>={
  cola:[0xb8161b,0xc8201f,0xf4efe6],
  pepsi:[0x173f94,0x1d56b8,0xe9edf2],
  dark:[0x23282a,0x1c2224,0x8f979a],
  green:[0x1f3b2a,0x4f7d35,0xe3b83c],
  white:[0xe3e4df,0xcfd4d2,0x8f979a],
}

export function drawStreetFridge(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block}=detailFrame(batch,r.p[0],r.angle??0,height)
  const {width:w,depth:d,height:h}=fridgeSize,[body,door,band]=liveries[r.material??'']??liveries.white
  block([0,h/2,0],w,h,d,body)
  if(lod===2)return
  block([0,h-.17,d/2+.012],w-.04,.28,.03,band)
  block([0,.93,d/2+.01],w-.1,1.42,.03,door)
  if(lod)return
  if(r.material==='cola'){
    // The two photographed doors carry a printed bottle on red.
    block([0,.86,d/2+.03],.15,.62,.012,0x5a1712)
    block([0,1.27,d/2+.03],.07,.24,.012,0x5a1712)
    block([0,.9,d/2+.038],.16,.16,.01,band)
  }else for(let i=0;i<4;i++){
    block([0,.36+i*.34,d/2+.03],w-.2,.02,.012,0xa9b0ae)
    for(let k=0;k<5;k++)block([(k-2)*.095,.47+i*.34,d/2+.032],.06,.2,.012,
      [0xc9662b,0x3d7a3a,0xd8d4c6,0x9a2a2a,0x2d5fa8][(k*2+i*3)%5])
  }
  block([w/2-.09,1,d/2+.05],.025,.5,.04,0xc9ccca)
}
