import type {City,Point} from '../../types.ts'

export const block=112579548,pin=1673193998,axis=20.5
// West elevation measured from the north end. The old point was in the
// middle of the blue piers, well south of the sign in both August views.
export function withSilpoPisky(city:City):City{
  const shop=city.items.find(i=>i.node===pin)
  if(!shop||city.areas.some(a=>a.id===-block))return city
  const b=city.buildings.find(h=>h.id===block)
  if(b?.p.length!==4)return city
  const [x,z]=b.p[0],[r,s]=b.p[3],length=Math.hypot(r-x,s-z),u=(r-x)/length,v=(s-z)/length
  const at=(t:number,d:number):Point=>[x+t*u-d*v,z+t*v+d*u]
  return {...city,items:city.items.map(i=>i===shop?{...i,p:at(axis,.22)}:i),
    areas:[...city.areas,{id:-block,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[at(0,0),at(104,0),at(104,10),at(100.7,18),at(12.7,18.7),at(0,10)]}]}
}

export const piers=[1.1,7.9,14.1,27.2,35.1,43.2,51.3,59.4,67.5,75.6,83.7,91.8,99.9]
