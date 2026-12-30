import type {City,Point,Road} from '../../types.ts'

// Metres along and left of the two walks, starting at opposite tram stops.
// Local registration on the fountain and the two end courts, see
// docs/places/zavodskyi-parks.md. Keep the measured OSM junctions intact.
const palace=(s:number,t:number):Point=>[2905.28-.364841*s+.93107*t,-4953.11-.93107*s-.364841*t]
const park=(s:number,t:number):Point=>[2909.13+.346988*s-.937869*t,-4926.16+.937869*s+.346988*t]

export function withZavodskyiParks(city:City):City{
  // The split roads keep their original IDs. Process only the original
  // polylines on a repeated world preparation or after an OSM revision.
  const extra:Road[]=[],entry=park(40.4,10)
  const roads=city.roads.map((r):Road=>{
    if(r.id===1455413613&&r.p.length===8){
      const [start,split,...loop]=r.p
      const throat=palace(14,0)
      // Narrow between the two kiosks. Beyond them the paving fills
      // almost the entire gap between the two banks of mapped seats.
      extra.push(
        {id:-1455413613,type:'pedestrian',w:7,p:[start,throat]},
        {id:-1455413614,type:'pedestrian',w:5,p:[split,...loop]},
        {id:-1455413615,type:'footway',w:2,p:[throat,palace(15,19),palace(41,19),loop.at(-2)!]})
      return {...r,type:'pedestrian',w:12.5,p:[throat,split]}
    }
    if(r.id===1481391061&&r.p.length===2)return {...r,p:[r.p[0],entry,r.p[1]]}
    if(r.id===445052437&&r.p.length===6){
      // Leave the transverse walk beyond the exit court at its old width.
      const [a,b,end,cross,...rest]=r.p
      const exit=park(205,0)
      extra.push(
        {id:-445052437,type:'pedestrian',w:r.w,p:[a,b,end]},
        {id:-445052438,type:'footway',w:3,p:[entry,park(205,10),exit]})
      return {...r,w:6,p:[end,exit,cross,...rest]}
    }
    return r
  })
  return {...city,roads:roads.concat(extra)}
}

// Light positions and pole type are estimates. Leave the two occupied
// corners beside the kiosks clear and keep the poles behind the benches.
export const palaceLamps=[palace(17,-8.4),palace(21,8.5),palace(38,8.5),
  palace(47,-11),palace(52,11),palace(66,-11),palace(70,11)]

// Crown centres read off the earlier, more open canopy. Heights estimated.
// Break the rows at the entrance, the side walk and the open end court.
export const biryukPines:[number,number,number][]=[]
for(const [t,stations] of [
  [-5,[42,49,57,64,71,78,86,93,101,108,116,123,130,137,144,152,159,166,174,181,188,195]],
  [5,[44,51,59,66,73,81,88,96,103,110,118,125,132,139,146,154,161,168,175,182,190,197]],
] as const)for(const s of stations)biryukPines.push([...park(s,t),9+s%3])

// Shared by survey crowns and inferred furniture so each row has one owner.
export function onZavodskyiWalk(x:number,z:number){
  if(x<2860||x>3000||z< -5035||z> -4710)return false
  if(z< -4950){
    const dx=x-2905.28,dz=z+4953.11,s=-.364841*dx-.93107*dz
    return s>12&&s<79&&Math.abs(.93107*dx-.364841*dz)<(s<42?10:13)
  }
  const dx=x-2909.13,dz=z+4926.16,s=.346988*dx+.937869*dz
  return s>39&&s<201&&Math.abs(-.937869*dx+.346988*dz)<8
}
