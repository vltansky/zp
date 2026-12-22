import {poster} from './avenuePosters.ts'
import {detailFrame} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {pavilionFrame} from './stopFixtures.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

export const myru='stop/1012848663'
const poliak='stop/5028826021'

// Attach to the occupied back rail. The 2015 pictures establish the
// notice designs but not a safe position for a free-standing plinth.
export function transportStop(batch:Batch,r:MapDetail,height:Elevation){
  if(r.id!==myru&&r.id!==poliak)return
  const a=r.angle??0,at=frame(r),{post,back}=pavilionFrame
  const {block}=detailFrame(batch,r.p[0],a,height)
  const worn=r.id===poliak,u=worn?-post+.72:post-.66
  const v=back+(worn?-.09:.055),ink=worn?0x1753a2:0x242845
  block([u,1.29,v],1.28,1.81,.083,ink)
  for(const h of [.415,2.165])block([u,h,v],1.32,.061,.098,worn&&h<1?0xffc520:ink)
  const [x,z]=at(u,v+(worn?-.048:.048))
  if(typeof document!=='undefined')poster(batch,worn?'scraps':'course',x,height(...r.p[0])+1.29,z,a+(worn?Math.PI:0),1.19,1.67)
}
