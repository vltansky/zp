import type {CampusPlan,Front} from '../../institutionPlan.ts'
import type {MapDetail,PlayUnit} from '../../mapDetail.ts'
import type {Building,City,Point} from '../../types.ts'

const nursery=163207061
const fence='osm/w164681073#0'
// Project the observed gate and equipment along the north edge, then into
// the yard. The widths and offsets are estimates, see docs/places/krakivska.md.
export function nurseryPoint(along:number,depth:number):Point{
  return [7088.72+.98053*along-.19636*depth,2160.47+.19636*along+.98053*depth]
}

export function nurseryEntrance(b:Building,plan:CampusPlan):Front|undefined{
  if(b.id!==nursery||b.p.length!==4)return
  // The path through the front gate turns along the east wall. The generic
  // street score chooses the service drive behind the nursery instead.
  const a=b.p[3],end=b.p[2],dx=end[0]-a[0],dz=end[1]-a[1],length=Math.hypot(dx,dz)
  const door:Point=[a[0]+dx/2,a[1]+dz/2],normal:Point=[-dz/length,dx/length]
  const turn=nurseryPoint(34,12),step:Point=[door[0]+normal[0]*4,door[1]+normal[1]*4]
  plan.walks.push({a:nurseryPoint(30,-4),b:turn,width:2.4},{a:turn,b:step,width:2.4},{a:step,b:door,width:2.6})
  return {a,b:end,at:length/2,width:5.6,out:1.2,door,normal}
}

function bars(along:number):MapDetail{
  const play:PlayUnit[]=[]
  for(const [kind,offset] of [['horizontal',-1.05],['ladder',1.05]] as const){
    const [x,z]=nurseryPoint(along+offset,5)
    play.push({kind,x,z,angle:.198,length:1.8,width:.18,ref:'blue-rails'})
  }
  return {id:'krakivska/bars/'+along,kind:'playground',estimated:true,play,
    p:[nurseryPoint(along-3,3),nurseryPoint(along+3,3),nurseryPoint(along+3,7),nurseryPoint(along-3,7)]}
}

export function withNurseryYard(city:City):City{
  const ring=city.details?.find(r=>r.id===fence)
  if(!ring||ring.p.length!==5||ring.p[1][0]!==7088.72||!city.buildings.some(b=>b.id===nursery))return city
  const [sw,nw,ne,se]=ring.p
  const low:MapDetail={...ring,estimated:true,material:'concrete',height:.78,
    p:[nurseryPoint(27,0),nw,sw,se,ne,nurseryPoint(33,0)]}
  return {...city,details:[...city.details!.map(r=>r===ring?low:r),bars(16),bars(40)]}
}
