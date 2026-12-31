import type {Building,City,Point} from '../../types.ts'

export const clinic4=311086644

// Project each of the two surveyed entrances onto its own wall.
// The longer wall faces Istorychna. The shorter one faces the tram.
export function clinicDoor(b:Building,edge:number){
  if(b.p.length!==6||!b.entrances||edge!==3&&edge!==4)return
  const [x,z]=b.p[edge+1],[a,c]=b.p[edge],length=Math.hypot(a-x,c-z)
  const u=(a-x)/length,v=(c-z)/length
  for(const [s,t] of b.entrances){
    const at=(s-x)*u+(t-z)*v
    if(at<4||at>length-4||Math.abs((t-z)*u-(s-x)*v)>.1)continue
    const point=(offset:number,d:number):Point=>[x+(at+offset)*u-v*d,z+(at+offset)*v+u*d]
    return {at,point}
  }
}

export function withIstorychnaClinic(city:City):City{
  const b=city.buildings.find(b=>b.id===clinic4)
  if(!b||city.areas.some(a=>a.id===-clinic4))return city
  const east=clinicDoor(b,3),south=clinicDoor(b,4)
  if(!east||!south)return city
  const apron=(p:typeof east.point,d:number)=>[p(-3.8,0),p(3.8,0),p(3.8,d),p(-3.8,d)]
  return {...city,areas:[...city.areas,
    {id:-clinic4,type:'pedestrian',use:'forecourt',surface:'concrete',p:apron(east.point,9.5)},
    {id:-clinic4-1,type:'pedestrian',use:'forecourt',surface:'concrete',p:apron(south.point,6.5)}]}
}
