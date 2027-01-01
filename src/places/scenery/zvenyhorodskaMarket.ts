import type {TreeRow} from '../../treeSurvey.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// Approximate roof axes common to both aerial views of w199366025.
// See docs/places/zvenyhorodska-market.md. The west rows stop at
// the central aisle, the two eastern groups turn toward the entrance.
export const arcade=-2093695540
const axes:[number,number,number,number][]=[
  [-7011,-3573,-7000,-3567],
  [-7030,-3623,-7011,-3619.4],[-7043,-3618,-7012,-3612],
  [-7045,-3611,-7013,-3605],[-7046,-3604,-7015,-3598],
  [-7044,-3597,-7016,-3591.6],[-7032,-3587,-7017,-3584],
  [-6997,-3618.5,-6975,-3614.2],[-7002,-3611,-6991,-3608.8],
  [-7004,-3604,-6993,-3601.6],[-7002,-3596,-6989,-3593.3],
  [-7007,-3589.4,-6986,-3585.2],[-7009,-3582,-6987,-3578],
  [-6989,-3604,-6976,-3609],[-6987,-3598.4,-6974.2,-3603.8],
  [-6984,-3592.6,-6972,-3597.6],[-6981,-3587,-6970,-3591.6],
  [-6965,-3608.4,-6956,-3611.2],[-6964,-3602.8,-6950.4,-3606.2],
  [-6962,-3596.8,-6947,-3600.6],[-6960,-3590.2,-6947,-3593.8]
]

export const rows=axes.map(([x,z,a,b],i)=>{
  const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length
  const half=i===0?3.9:i<13?1.8:1.55
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const local=(X:number,Z:number):Point=>[(X-x)*u+(Z-z)*v,(Z-z)*u-(X-x)*v]
  const building:Building={id:arcade-i,type:'shed',levels:1,height:i===0?4.5:3,roof:'gabled',
    p:[at(0,-half),at(length,-half),at(length,half),at(0,half)]}
  return {building,at,local,length,half}
})

export function withZvenyhorodskaMarket(city:City):City{
  if(!city.buildings.some(b=>b.id===224731739)||city.buildings.some(b=>b.id===arcade))return city
  const yard:Area={id:2093695540,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[-7064,-3588],[-7052,-3624],[-7030,-3631],[-6964,-3617],[-6943,-3606],
      [-6943,-3585],[-6973,-3583],[-6985,-3558],[-6982,-3542],[-6991,-3538]]}
  const trees=city.trees
  const poplars:TreeRow={id:arcade,form:'Populus',p:[[-7051,-3582],[-7009,-3556]],
    stems:[[-7051,-3582,15,5],[-7040,-3578,14,5],[-7033,-3575,16,5],[-7009,-3556,15,5]]}
  yard.holes=poplars.stems.map(([x,z])=>[[x-.8,z-.8],[x-.8,z+.8],[x+.8,z+.8],[x+.8,z-.8]])
  return {...city,trees:trees&&{...trees,rows:[...trees.rows??[],poplars]},buildings:[...city.buildings,...rows.map(r=>r.building)],areas:[...city.areas,yard]}
}
