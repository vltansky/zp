import type {Area,City,Point} from '../../types.ts'

export const office=901653415,wing=901653414,name='МетаБанк'

// The bank polygon from 2012 spans both present-day roof outlines.
// Two window rows meet at the inside corner on the August 2016 views.
export function withMetaBank(city:City):City{
  const main=city.buildings.find(b=>b.id===office),side=city.buildings.find(b=>b.id===wing)
  if(main?.number!=='30'||main.levels!==1||side?.levels!==1||main.p.length!==4||side.p.length!==4||
    main.p[3][0]!==-750.51||main.p[3][1]!==-578.96||side.p[2].some((v,i)=>v!==main.p[3][i]))return city
  const buildings=city.buildings.map(b=>b===main||b===side?
    {...b,type:'office',levels:2,height:b===main?7.45:8.1,roof:'flat',name:b===main?name:undefined}:b)
  // Apron between the corner entrance and the parking lane. The camera
  // shows a planted strip in front of the longer row of windows.
  const [x,z]=main.p[3],[a,b]=main.p[2],w=Math.hypot(a-x,b-z)
  const u=(a-x)/w,v=(b-z)/w,at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const apron:Area={id:-office,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[side.p[3],main.p[3],main.p[2],at(w,2),at(7,2),at(7,13),at(w,13),at(w,18),at(-2,18)]}
  return {...city,buildings,areas:[...city.areas,apron]}
}
