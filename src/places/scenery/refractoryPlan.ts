import type {Building,City,Point} from '../../types.ts'

export const gate=311086257,office=311086523
// Measured from the north-west corner of the gatehouse. South-east along
// the facade, south-west towards the tram. Compare Wikimapia 40238296.
const ux=16.5/Math.hypot(16.5,44.8),uz=44.8/Math.hypot(16.5,44.8)
export const plaza=(u:number,v:number):Point=>[4702.03+ux*u-uz*v,-3969.25+uz*u+ux*v]
export const memorialTrees=[plaza(-4,1.5),plaza(-3,-.4),plaza(-19,.2)]
// Positions estimated against the 2017 aerial. The 2020 views document
// the wall, the pedestal with its unlit burner and the slanted tablet.
export const monument=[
  {u:-12,v:-1.8,width:12.8,depth:.85},
  {u:-12,v:4.1,width:1.5,depth:1.5},
  {u:-12,v:2.6,width:.98,depth:.48},
]

export function withRefractoryWorks(city:City):City{
  if(!city.buildings.some(b=>b.id===gate))return city
  // Route 34 ends in the playable area at Pidporozhnianka. EasyWay
  // 116512 marks the return stop. The opposite kerb is estimated.
  const items=city.items.slice()
  if(city.roads.some(r=>r.id===916267621)){
    // Seed the return shuttle first. The two kerbs share one traffic clearance zone.
    for(const [node,z] of [[-34004,-7785],[-34001,-7796]] as const){
      if(!items.some(i=>i.node===node))items.push({type:'bus_stop',node,name:'Підпорожнянка',p:[2424.49,z]})
    }
  }
  const buildings=city.buildings.map((b):Building=>{
    if(b.id!==gate&&b.id!==office)return b
    return {...b,type:'office',levels:2,height:9.5,material:'render',roof:'gabled'}
  })
  return {...city,items,buildings,areas:[...city.areas,
    {type:'pedestrian',use:'forecourt',surface:'paving_stones',
      // Leave both planting beds open beside the memorial wall.
      p:[plaza(-18.6,-3),plaza(-5.2,-3),plaza(-5.2,2.6),plaza(-1.7,2.6),plaza(-1.7,0),
        plaza(47.7,0),plaza(47.7,6.2),plaza(6.5,6.2),plaza(6.5,16),plaza(-19,16),plaza(-19,2),plaza(-18.6,2)]}]}
}
