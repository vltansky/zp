import type {Area,Building,City,Point} from '../../types.ts'

// South-west corner of the April 2016 market polygon. a follows the
// frontage towards the side road, d runs back from the public footway.
export function at(a:number,d:number):Point{
  return [-5698.33+(2*a+d)/Math.sqrt(5),3342.3+(a-2*d)/Math.sqrt(5)]
}

function pad(l:number,r:number,front:number,back:number):Point[]{
  return [at(l,front),at(l,back),at(r,back),at(r,front)]
}

// Outer rows common to July 2013 and August 2017, aligned on the
// junction. The three white strips in the middle did not persist.
export const rows:Building[]=[
  [12,44,2,11],[47,53.4,2,10],[1.4,8.6,2,7.4],
  [1.4,5.7,10.6,35],[9.6,15.4,18.5,31.5],[15,40,41,46]
].map(([l,r,front,back],i)=>({
  id:-4098521450-i,p:pad(l,r,front,back),type:'kiosk',levels:1,height:i<3?3.15:2.9,roof:'flat'
}))

export function withNovhorodskyiMarket(city:City):City{
  const market=city.campuses?.find(c=>c.id==='w409852145'&&c.type==='marketplace')
  if(!market||city.buildings.some(b=>b.id===rows[0].id))return city
  const court:Area={id:-409852145,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(0,-3),at(0,36),at(13,39),at(13,46.5),at(41,46.5),at(42,40),at(53.5,40),at(54,-3)]}
  // A single occupied line beside the verge. Keep the service end and
  // the full width of the footway behind the cars clear.
  const lot:Area={type:'parking',p:pad(-3,58,-15,-4.5),
    parking:{id:-409852145,access:'yes',surface:'asphalt',
      cars:[2,5.2,13,16.3,20,28,32,43].map(a=>[...at(a,-12),Math.atan2(2,1)])}}
  return {...city,buildings:[...city.buildings,...rows],areas:[...city.areas,court,lot]}
}
