import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'

// Counts are fitted, not OSM attributes. Keys distinguish individual
// boarding points at the junction, including the unroofed northbound pole.
type Platform={bays:number,style:'lemon'|'ivory'|'steel'}
const platforms=new Map<string,Platform>([
  ['stop/442086694',{bays:2,style:'steel'}],
  ['stop/622289924',{bays:2,style:'steel'}],
  ['stop/1054380481',{bays:2,style:'ivory'}],
  ['stop/1054380500',{bays:2,style:'ivory'}],
  ['stop/1738581407',{bays:2,style:'ivory'}],
  ['stop/3828659729',{bays:2,style:'lemon'}],
  ['stop/4126457164',{bays:4,style:'lemon'}],
  ['stop/4281115356',{bays:3,style:'ivory'}],
  ['stop/13432089245',{bays:2,style:'lemon'}]
])
export const platform=(id:string)=>platforms.get(id)
export const bayWidth=4.32
export function supports(r:MapDetail){
  const bays=platform(r.id)?.bays
  return bays?Array.from({length:bays+1},(_,i)=>i*bayWidth-bays*bayWidth/2+.19*(1-i*2/bays)):[-1.93,1.93]
}

// Local metre coordinates from OSM stair ways. The circus entrance's
// centreline falls inside the estimated kerb buffer, so offset it inland.
// At Stalevariv the reported width includes side shops and the footway.
function cover(id:number,a:Point,b:Point,depth:number,offset=0):MapDetail{
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  const centre:Point=[(a[0]+b[0])/2-offset*dz/length,(a[1]+b[1])/2+offset*dx/length]
  return {id:'steps/'+id,kind:'underpass',p:[centre],angle:Math.atan2(dz,dx),portal:{length,depth}}
}
export const passages=[
  cover(163458168,[1559.68,745.83],[1581.77,764.13],4.8),
  cover(1354006759,[1577.65,721.31],[1600.02,740.87],3.8,-2.18),
  cover(163288110,[1165.26,438.91],[1157.01,449.29],6.6),
  cover(163288112,[1204.35,389.57],[1196.98,399.07],5.6)
]

export function apron(r:MapDetail){
  if(r.portal)return {width:r.portal.length+7,depth:r.portal.depth+6}
  const spec=platform(r.id)
  return spec?{width:spec.bays*bayWidth+12,depth:10}:{width:r.stop?.shelter||r.stop?.bench?5.85:2.7,depth:2.25}
}
