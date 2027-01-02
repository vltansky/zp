import type {Building,City,Point} from '../../types.ts'

// Local grid follows the long north edge of the site on Стешенка.
// The mapped rectangle enclosed the lanes as well as the buildings.
export function modulePoint(u:number,v:number):Point{
  return [5893.7+.918*u+.397*v,8881.8-.397*u+.918*v]
}

// West, north, width and depth estimated from the roof rows.
// Four dormitories, ten houses and two small service buildings.
export const modules=[
  [0,0,14.5,27],[21,0,14.5,27],[71,0,14.5,27],[92,0,14.5,27],
  [42,0,14.5,10],[42,16,14.5,10],
  [0,34,14.5,10],[42,34,14.5,10],[92,34,14.5,10],
  [0,51,14.5,10],[21,51,14.5,10],[42,51,14.5,10],[71,51,14.5,10],[92,51,14.5,10],
  [29,37,7,7],[73,37,7,7],
].map(([u,v,w,d],i)=>({id:i?-388156320-i:388156320,u,v,w,d}))

export function withPiskyModules(city:City):City{
  const site=city.buildings.find(b=>b.id===388156320)
  if(!site||site.p.length!==4||site.p[0][0]!==5883.93)return city
  const blocks=modules.map(({id,u,v,w,d}):Building=>({
    ...(id===site.id?site:{}),id,type:'residential',levels:1,roof:'flat',height:2.9-.66,
    p:[modulePoint(u,v),modulePoint(u+w,v),modulePoint(u+w,v+d),modulePoint(u,v+d)],
  }))
  return {...city,buildings:city.buildings.flatMap(b=>b===site?blocks:b),
    areas:[...city.areas,{id:-site.id,type:'pedestrian',use:'forecourt',surface:'asphalt',p:site.p}]}
}
