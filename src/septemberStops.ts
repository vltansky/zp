import {PlaneGeometry} from 'three'
import {detailFrame} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {poster} from './avenuePosters.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

// The tea advert follows the front half of the Avtovokzal shelter
// vault (rise 0.30 m), then hangs vertically over the leading rail.
const tea=new PlaneGeometry(1,1,1,12)
const pos=tea.attributes.position
for(let i=0;i<pos.count;i++){
  const t=(.5-pos.getY(i))*1.2
  pos.setZ(i,t<1?.08+.96*t-1.097:0)
  pos.setY(i,((t<1?2.64-.3*t*t:2.34-.81*(t-1))-2.365)/.375)
}
tea.computeVertexNormals()

// Mylenko 20, 37 and 78. Only the photographed side has artwork.
// The library side and the use of a shelter post at Bazarna are estimates.
export const stationStop='stop/2085527472'
const bazarna='stop/1738581410',library='stop/1748616261'
export type StopPrint='tea'|'station'|'lotos'|'taxi'|'notices'
export function septemberStop(batch:Batch,r:MapDetail,height:Elevation){
  if(r.id!==stationStop&&r.id!==bazarna&&r.id!==library)return
  const angle=r.angle??0,at=frame(r),y=height(...r.p[0])
  const {block}=detailFrame(batch,r.p[0],angle,height)
  function board(id:StopPrint,u:number,h:number,v:number,w:number,t:number,reverse=false){
    if(id==='tea')block([u,2.246,v],w,.153,.065,0x88362c)
    else block([u,h,v],w+.045,t+.045,.065,0x5c5148)
    if(typeof document==='undefined')return
    const [x,z]=at(u,v+(reverse?-.037:.037))
    poster(batch,id,x,y+h,z,angle+(reverse?Math.PI:0),w,t,id==='tea'?tea:undefined)
  }
  if(r.id===stationStop){
    board('station',-.69,2.86,.08,2.23,.42)
    board('tea',.58,2.365,1.06,3.2,.375)
  }else if(r.id===bazarna){
    block([2.14,2.97,.86],.075,1.35,.075,0x525356)
    board('lotos',1.63,3.32,.86,1,.64)
    board('taxi',2.14,2.65,.95,.38,.42)
  }else{
    // Riveted notice cases along the rear rails. Leave the end open.
    board('notices',0,1.28,-.68,3.81,1.86,true)
    for(const u of [-.64,.64])block([u,1.28,-.735],.044,1.91,.054,0x644438)
    block([0,1.25,-.736],3.84,.045,.05,0x644438)
  }
}
