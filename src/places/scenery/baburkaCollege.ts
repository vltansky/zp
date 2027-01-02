import type {City,Point} from '../../types.ts'

export const college=6152824,westClassrooms=411725755,southClassrooms=411725758,collegeLink=12800393

// The April 2016 outline carries the link's single level. The other
// parts have their own counts. Keep the named frontage on the service road.
export function withBaburkaCollege(city:City):City{
  const index=city.buildings.findIndex(b=>b.id===college)
  if(index<0)return city
  const main=city.buildings[index],p=main.p
  if(main.type!=='college'||main.height||main.levels||p.length!==12||
    p[0][0]!==-5761.1||p[6][1]!==4094.36)return city
  // The shared wall was simplified out of the outer ring.
  const a:Point=[-5750.47,4050.73],b:Point=[-5717.63,4086.84]
  const part={roof:'flat',material:'render',colour:'#e7d7ba'}
  const wing={...part,type:'annexe',levels:3,height:10.8}
  const buildings=city.buildings.slice()
  buildings[index]={...main,...part,levels:2,height:7.2,p:[a,p[1],p[2],p[3],b]}
  buildings.push(
    {...wing,id:westClassrooms,p:[p[0],a,b,p[10],p[11]]},
    {...wing,id:southClassrooms,p:p.slice(4,10)},
    {...wing,id:collegeLink,levels:1,height:3.6,p:[p[3],p[4],p[9],p[10],b]})
  return {...city,buildings}
}
