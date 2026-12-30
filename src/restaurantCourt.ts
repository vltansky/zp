import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'

// Fitted to the 2015 view of 218-A. The opening along the centreline
// stays clear from the crossing to the entrance. Only the railing and
// support block movement. Ornamental shrubs have no separate colliders.
const c=10.38/Math.hypot(10.38,8.85),s=8.85/Math.hypot(10.38,8.85)
function local(u:number,v:number):Point{return [-405.45+c*u-s*v,-929.975+s*u+c*v]}
export function restaurantCourt(x:number,z:number){
  const dx=x+405.45,dz=z+929.975
  const v=dz*c-dx*s
  return v>=0&&v<=28&&Math.abs(dx*c+dz*s)<8.6
}
export const walkIn=[local(-8.6,0),local(8.6,0),local(8.6,28),local(-8.6,28)]
export const beds=[-1,1].map(side=>[local(side*2.42,4),local(side*7.4,4),local(side*7.4,9.4),local(side*2.42,9.4)])
export const railings:MapDetail[]=beds.map((p,i)=>({
  id:'218a/rail/'+i,kind:'fence',height:.86,fenceType:'railing',p:[p[2],p[3]]
}))
export const shrubs:Point[]=[-1,1].flatMap(side=>[4.9,6.12,7.34,8.56].flatMap(v=>[3.25,4.42,5.59,6.76].map(u=>local(side*u,v))))
export const post=local(-6.4,9.4)

// Keep the single order lane of the earlier restaurant. The menu and
// speaker stand on the outer shoulder of service way 379523586.
export const driveAt=(t:number,d:number):Point=>[-408+.597*t-.802*d,-949.59-.802*t-.597*d]
export const drivePaving=[driveAt(-2,3.5),driveAt(25,3.5),driveAt(25,-5.9),driveAt(-2,-6.3)]
export const menuEnds=[driveAt(10,2.47),driveAt(13.4,2.47)] as const
export const bollards=[local(-2.27,2.72),local(2.27,2.72),local(-2.27,10.32),local(2.27,10.32)]
export const forecourtSeats=[local(-5,12.3),local(5,12.3)]
