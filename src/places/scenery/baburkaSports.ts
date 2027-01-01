import type {City,Point} from '../../types.ts'

export const sportsHall=384278920

// In 2016 the mapped sports centre included the open pool and football
// grounds. Only the north end is the enclosed hall. See baburka-sports.md.
export function withBaburkaSports(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===sportsHall)
  const b=city.buildings[i]
  if(!b||b.type!=='yes'||b.p.length!==4||b.p[0][0]!==-7784.36||b.height||b.levels)return city
  const buildings=city.buildings.slice()
  buildings[i]={id:b.id,name:b.name,type:'sports_centre',height:11.5,roof:'flat',
    p:[[-7752.4,1653.7],[-7714.7,1627.3],[-7689.5,1663.5],[-7726.3,1689.9]]}
  const p:Point[]=[[-7739,1716],[-7682,1687],[-7656,1724],[-7712,1753]]
  return {...city,buildings,areas:[...city.areas,{id:-sportsHall,type:'pitch',p}],
    details:[...city.details??[],{id:'baburka/football',kind:'pitch',surface:'grass',estimated:true,p}]}
}
