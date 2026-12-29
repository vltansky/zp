import type {MapDetail} from './mapDetail.ts'
import type {City,Point} from './types.ts'

// The row in front of the sixth hospital as the street panoramas of August
// 2016 show it: fourteen fronts, where the later register has seven. Both
// ends of each front are bearings from three panorama points crossed with one
// front line, good to about half a metre. Four dated or later fast-food pins
// of OSM fall within a metre and a half of the counters read here. Depths and
// heights are estimates. See docs/kiosks.md.
export type HospitalSign='best'|'cake'|'baraka'|'bistro'|'dener'|'vostok'|'grill'|'snack'|'pizza'|'shashlyk'|'dishes'|'shop'
export type HospitalUnit={
  id:string
  /** Ends along the row, metres south-east of the origin. */
  from:number;to:number
  depth:number;height:number
  sign?:HospitalSign
  trade:'shawarma'|'pavilion'|'grocery'|'press'
  front:'glass'|'shutter'
}
export const hospitalAngle=3.82725
const origin:Point=[617.4,1037.71],front=2.5
const c=Math.cos(hospitalAngle),s=Math.sin(hospitalAngle)
/** A point `along` the row to the south-east and `out` towards the road. */
export const rowPoint=(along:number,out:number):Point=>[origin[0]-along*c-out*s,origin[1]-along*s+out*c]

const unit=(id:string,from:number,to:number,trade:HospitalUnit['trade'],face:HospitalUnit['front'],sign?:HospitalSign,height=2.85,depth=3.5):HospitalUnit=>
  ({id,from,to,trade,front:face,sign,height,depth})
export const hospitalUnits:HospitalUnit[]=[
  // Its round badges are unreadable. A player remembers the newsstand here.
  unit('ts/1284',37.8,41.3,'press','glass',undefined,2.6,2.7),
  unit('hospital/cake',31.7,36.4,'grocery','glass','cake'),
  unit('hospital/best',22.9,31.5,'shawarma','glass','best'),
  unit('ts/1259',13.7,22.2,'shawarma','glass','baraka'),
  unit('ts/1349',5.3,11.9,'pavilion','shutter','bistro'),
  unit('ts/1299',.1,4.9,'shawarma','glass','dener'),
  unit('hospital/vostok',-3.5,0,'shawarma','glass','vostok',2.95),
  unit('ts/1346',-9.3,-5.4,'shawarma','glass',undefined,2.55,2.9),
  unit('ts/1324',-16.1,-9.4,'shawarma','glass','grill',3),
  unit('hospital/snack',-23.2,-18,'shawarma','glass','snack',2.7),
  unit('hospital/pizza',-30.8,-25,'pavilion','shutter','pizza'),
  unit('ts/1301',-36.1,-31,'shawarma','glass','shashlyk',2.7),
  unit('hospital/dishes',-48.6,-36.3,'pavilion','glass','dishes',2.9,4),
  unit('hospital/shop',-53,-48.7,'grocery','shutter','shop',2.9,4)
]
export const hospitalRow=new Map(hospitalUnits.map(u=>[u.id,u]))
export function unitDetail({id,from,to,depth}:HospitalUnit):MapDetail{
  const width=to-from
  return {kind:'kiosk',id,p:[rowPoint((from+to)/2,front-depth/2)],angle:hospitalAngle,area:width*depth,size:{width,depth}}
}
export function addHospitalRow(city:City):City{
  if(!city.details?.some(d=>d.id==='ts/1346'))return city
  return {...city,details:[...city.details.filter(d=>!hospitalRow.has(d.id)),...hospitalUnits.map(unitDetail)]}
}
