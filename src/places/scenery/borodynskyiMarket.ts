import {withBorodynskyiStreets} from './borodynskyiStreets.ts'
import {stair96} from '../../edu/borodynskyi.ts'
import type {Area,Building,City,Point} from '../../types.ts'

export const hall=154157904
export const counters=[-1541579041,-1541579042] as const

// Two shopping centres opened in December 2020 on the old market slab.
// Keep EVA at no. 18 and both access roads. See docs/places/borodynskyi.md.
const laterShops=new Set([8875348700,8875348701,8875348702,8875348703])
const marketSlab:Area={id:-909386605,type:'pedestrian',use:'forecourt',surface:'concrete',
  p:[[-2927,-4036],[-2908,-4063],[-2895,-4066],[-2871,-4050],[-2854,-4039],[-2875,-4008],[-2890,-4012]]}

function withOldMarketSlab(city:City):City{
  const buildings=city.buildings.filter(b=>b.id!==909386605&&b.id!==909386606)
  if(buildings.length===city.buildings.length)return city
  // The imported lawn has no way ID. Its four corners sit inside the U-shaped wing.
  const areas=city.areas.filter(a=>!(a.type==='grass'&&a.p.length===4&&
    a.p.every(([x,z])=>x>-2912&&x< -2894&&z>-4053&&z< -4032)))
  return {...city,buildings,areas:[...areas,marketSlab],items:city.items.filter(i=>!i.node||!laterShops.has(i.node))}
}

// On Ladozka 18 the 2016 shop is a separate node (3677328338).
// Give its single-storey footprint the retail use before massing runs.
export function withBorodynskyiRetail(city:City):City{
  city=withOldMarketSlab(city)
  const i=city.buildings.findIndex(b=>b.id===310983653)
  const shop=city.buildings[i]
  if(shop?.type==='yes'&&shop.levels===1){
    const buildings=city.buildings.slice()
    buildings[i]={...shop,type:'retail'}
    city={...city,buildings}
  }
  return withBorodynskyiStreets(withBorodynskyiMarket(withSchoolCourt(city)))
}

// The aerial and the cover of the 2012 energy audit show hard paving
// between the two wings. Preserve the open access from the north-east.
function withSchoolCourt(city:City):City{
  city=schoolGates(city)
  const school=city.buildings.find(b=>b.id===91462310)
  if(school?.p.length!==22||city.areas.some(a=>a.id===-school.id))return city
  const [x,z]=school.p[5],[a,b]=school.p[6],length=Math.hypot(a-x,b-z)
  const u=(a-x)/length,v=(b-z)/length
  const at=(s:number,d:number):Point=>[x+s*u+d*v,z+s*v-d*u]
  const p=[at(0,0),at(0,19),at(24,19),at(29,14),at(39,14),at(39,0)]
  return {...city,areas:[...city.areas,{id:-school.id,type:'pedestrian',use:'forecourt',surface:'asphalt',p}]}
}

// Replacing the generated school front also removes its default fence
// opening. Carry the observed walks across the perimeter on the same
// axis as their new entrance instead of cutting the vehicle network.
function schoolGates(city:City):City{
  const areas=city.areas.slice(),roads=city.roads.slice()
  for(const [id,size,edge,fraction,left,right,depth,gate] of [
    [22206015,22,stair96.edge,stair96.center,-17,11,26,59],
    [87141213,12,1,.22,-6,18,21,48],
    [154159415,20,9,.52,-5,6,16,0]
  ]){
    const school=city.buildings.find(b=>b.id===id)
    if(school?.p.length!==size||areas.some(a=>a.id===-id))continue
    const [x,z]=school.p[edge+1],[a,b]=school.p[edge],w=Math.hypot(a-x,b-z)
    const u=(a-x)/w,v=(b-z)/w
    const at=(s:number,d:number):Point=>[x+u*(s+w*fraction)-d*v,z+v*(s+w*fraction)+d*u]
    const rect=(l:number,r:number,start:number,end:number)=>[at(l,start),at(r,start),at(r,end),at(l,end)]
    const bed=id===22206015?rect(3,8,10,23):undefined
    areas.push({id:-id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:rect(left,right,0,depth),holes:bed?[bed]:undefined})
    if(bed)areas.push({type:'flowerbed',p:bed})
    if(gate)roads.push({id:-id,type:'footway',w:3.1,surface:'asphalt',p:[at(0,depth-1),at(0,gate)]})
  }
  return areas.length===city.areas.length?city:{...city,areas,roads}
}

// The two 2016 sight lines intersect about 31 m along the facade for
// the sign and 14 m along, 8 m out for the pale kiosks. See borodynskyi.md.
function withBorodynskyiMarket(city:City):City{
  const market=city.buildings.find(b=>b.id===hall)
  if(!market||market.p.length!==8||city.areas.some(a=>a.id===-hall))return city
  const [x,z]=market.p[2],[a,b]=market.p[3],length=Math.hypot(a-x,b-z)
  const u=(a-x)/length,v=(b-z)/length
  const at=(s:number,d:number):Point=>[x+s*u+d*v,z+s*v-d*u]
  const buildings=city.buildings.slice()
  // Keep the mapped footprint for collisions. The roof steps down above
  // its south projection, so the annex never needs a second overlapping lot.
  buildings[buildings.indexOf(market)]={...market,levels:1,height:7.2,roof:'flat'}
  for(const [i,id] of counters.entries()){
    const s=12+4*i
    const booth:Building={id,type:'kiosk',height:2.6,levels:1,roof:'flat',
      p:[at(s-1.88,9.45),at(s+1.88,9.45),at(s+1.88,6.55),at(s-1.88,6.55)]}
    buildings.push(booth)
  }
  const p=[at(-1,0),at(-1,30),at(69,34),at(69,-2),market.p[6],market.p[5],market.p[4],market.p[3]]
  return {...city,buildings,areas:[...city.areas,{id:-hall,type:'pedestrian',use:'forecourt',surface:'paving_stones',p}]}
}

// All distances use the same reversed OSM edges as Approach and Face.
// Share the post centres so the fabric is traversable but the legs are solid.
export const tent={along:27.9,depth:4.2,half:1.85}
export function tentLegs(width:number):Point[]{
  const {along,depth,half}=tent,x=width-along
  return [[x-half,depth+half],[x+half,depth+half],[x+half,depth-half],[x-half,depth-half]]
}
export const awningPosts:Point[]=[[.24,4],[6.75,4],[13.22,4]]
