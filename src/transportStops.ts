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

// September views at the station, Metalurhiv and the concert hall.
// Reuse existing uprights instead of a new obstruction in the waiting area.
export function stopPlacards(batch:Batch,r:MapDetail,height:Elevation){
  const id=r.id
  if(id!=='stop/8254788187'&&id!=='stop/9406282399'&&id!=='stop/4281115356'&&id!=='stop/4282998690')return
  const a=r.angle??0,at=frame(r),{post,back}=pavilionFrame
  const {block}=detailFrame(batch,r.p[0],a,height)
  const sign=(art:'pawn'|'stationPaper'|'moving'|'playbills',u:number,y:number,v:number,w:number,h:number)=>{
    block([u,y,v],w+.04,h+.04,.058,0x4a4946)
    if(typeof document==='undefined')return
    const [x,z]=at(u,v+.037)
    poster(batch,art,x,height(...r.p[0])+y,z,a,w,h)
  }
  if(id==='stop/8254788187'){
    block([post,2.85,back],.055,1.26,.055,0x6c7274)
    for(const y of [2.61,3.37])block([post-.39,y,back],.81,.048,.055,0x504f4d)
    sign('pawn',post-.48,2.99,back+.055,.74,.92)
  }else if(id==='stop/9406282399'){
    sign('stationPaper',post-.46,1.41,back+.066,.82,1.19)
  }else if(id==='stop/4281115356'){
    sign('moving',6.29,1.53,-.763,.59,.89)
  }else{
    // No canopy on the hall side. Keep the timetable and sign readable.
    block([0,2.14,0],.044,4.32,.044,0x767b77)
    sign('playbills',0,3.99,.066,1.58,.82)
  }
}
