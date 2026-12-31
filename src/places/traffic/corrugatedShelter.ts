import {waitingPair} from './zaporizhkoks.ts'
import type {Batch} from '../../street.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Elevation} from '../../types.ts'
import {detailFrame} from '../../detailPlay.ts'

// Folded metal shelter by the rolling mill. Traffic faces local +v.
// The existing transit pass owns its concrete apron and wooden seat.
export function corrugatedShelter(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  if(r.id.startsWith('zaporizhkoks/'))return waitingPair(batch,r,height,lod)
  const {block,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const paint=0x578f87,back=0x566a61,steel=0x534d40
  const bottom=Math.min(...[-2.11,2.11].flatMap(u=>[-.8,.9].map(v=>ground(u,v))))-.06
  const h=2.71-bottom,mid=bottom+h/2
  if(r.shelterFrame){
    const {panel,rail,centrePost}=r.shelterFrame
    block([0,mid,-.8],4.25,h,.064,panel)
    block([0,2.76,.08],4.42,.1,1.91,panel)
    block([0,2.68,.94],4.42,.16,.08,rail)
    if(centrePost)block([0,mid,.94],.095,h,.095,rail)
    for(const s of [-1,1]){
      block([2.11*s,mid,.065],.064,h,1.77,panel)
      block([2.11*s,mid,.94],.086,h,.085,rail)
      block([1.93*s,mid,-.59],.092,h,.09,panel)
    }
    if(r.shelterFrame.stripe)block([0,1.17,-.75],4.21,.13,.056,rail)
    if(lod===0)for(let i=0;i<18;i++)block([0,.08+.143*i,-.755],4.14,.034,.04,panel)
    shadow(0,.08,4.38,1.96)
    return
  }
  block([0,mid,-.8],4.25,h,.064,back)
  block([0,2.76,.08],4.42,.1,1.91,steel)
  block([0,2.33,.93],4.27,.79,.064,paint)
  for(const side of [-1,1]){
    block([2.11*side,mid,.065],.064,h,1.77,paint)
    block([1.93*side,mid,-.59],.092,h,.09,steel)
    block([2.11*side,mid,.94],.086,h,.085,steel)
  }
  // Leave the backing panel bare. The paper notices did not survive
  // in a dated, readable view of the summer in the game.
  block([0,1.40,-.731],1.81,.84,.044,0x969e9c)
  shadow(0,.08,4.38,1.96)
  if(lod>0)return
  const rib=[0x699588,0x6a9788,0x6b8070,0x59796b,0x8a795a]
  for(let i=0;i<38;i++){
    const u=(i-18.5)*.111
    block([u,2.33,.97],.038,.79,.029,rib[i%5])
    block([u,mid,-.8],.036,h,.1,rib[(i+2)%5])
    block([u,2.82,.08],.045,.048,1.91,steel)
    if(i%3===1)block([u,2.61,.988],.027,.22,.016,0x896141)
  }
  for(let i=0;i<15;i++)for(const side of [-1,1]){
    block([2.11*side,mid,.065+(i-7)*.111],.1,h,.032,rib[i%5])
  }
}
