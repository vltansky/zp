import type {Area,City} from '../../types.ts'

export const hall=310983661,stop=617738516

// Two August 2016 views show the roof at the existing pin. Keep routing
// and the automatically fitted platform, including its collision posts.
export function withBudivelnykivHall(city:City):City{
  const b=city.buildings.find(t=>t.id===hall)
  if(b?.p.length!==14||city.areas.some(a=>a.id===-hall))return city
  const items=city.items.map(t=>t.node===stop?{...t,stop:{...t.stop,shelter:true}}:t)
  // Follow the service drive around the corner. The narrow spur reaches
  // across the drive to the stop, leaving the two grass verges either side.
  const p=b.p
  const apron:Area={id:-hall,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[p[1],p[0],p[13],p[12],p[11],p[10],[-6260,2952],[-6275,2963],[-6297,2958],
      [-6300,2958],[-6320,2980],[-6323,2977],[-6304,2956],[-6314,2946],[-6315,2921]]}
  return {...city,items,areas:[...city.areas,apron]}
}
