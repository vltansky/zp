import {alongBoulevard,clockAngle} from './boulevard.ts'
import {collegePoint} from './collegeVerge.ts'

// Estimated paired seating beside the pools, facing the promenade.
// The route report must use the same layout and wall margins as the renderer.
type SeatPose=[x:number,z:number,angle:number]
export const poolSeats:SeatPose[]=[]
// Leave the cross path beyond the last pair clear of the seats and bins.
for(const side of [-1,1])for(const d of [23,35,46.5]){
  poolSeats.push([...alongBoulevard(side<0?-7.9:8.75,d),clockAngle-side*Math.PI/2])
}
export const collegeSeat=collegePoint(10.4,5.24)
export const campusSeats:SeatPose[]=[[945,194,-.68],[970,213,-.68],[969,1012,-.92],[5753,6085,-1.36],[5761,6119,-1.36]]
// The red stone benches sit on the square side of the lawns. The gaps
// between the plots give the storefronts a direct path to the two pools.
export const squareSeats:SeatPose[]=[
  [85.62,-414.32,-.418],[116.02,-401.17,-.44],[135.03,-392.31,-.44],
  [138.79,-480.26,-.931],[155.59,-457.67,-.931],[165.84,-443.72,-.949]
]
export const courtSeats:SeatPose[]=[[-16.85,-145.2,-.66]]

// The square bins share the bench axis. Keep their pivots clear of the
// stone end so a tilted basket does not intersect the seat.
export function seatBin(x:number,z:number,a:number):[number,number]{
  return [x+1.58*Math.cos(a),z-1.58*Math.sin(a)]
}
