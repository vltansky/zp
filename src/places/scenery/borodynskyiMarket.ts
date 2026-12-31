import type {Building,City,Point} from '../../types.ts'

export const hall=154157904
export const counters=[-1541579041,-1541579042] as const

// On Ladozka 18 the 2016 shop is a separate node (3677328338).
// Give its single-storey footprint the retail use before massing runs.
export function withBorodynskyiRetail(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===310983653)
  const shop=city.buildings[i]
  if(shop?.type==='yes'&&shop.levels===1){
    const buildings=city.buildings.slice()
    buildings[i]={...shop,type:'retail'}
    city={...city,buildings}
  }
  return withBorodynskyiMarket(withSchoolCourt(city))
}

// The aerial and the cover of the 2012 energy audit show hard paving
// between the two wings. Preserve the open access from the north-east.
function withSchoolCourt(city:City):City{
  const school=city.buildings.find(b=>b.id===91462310)
  if(school?.p.length!==22||city.areas.some(a=>a.id===-school.id))return city
  const [x,z]=school.p[5],[a,b]=school.p[6],length=Math.hypot(a-x,b-z)
  const u=(a-x)/length,v=(b-z)/length
  const at=(s:number,d:number):Point=>[x+s*u+d*v,z+s*v-d*u]
  const p=[at(0,0),at(0,19),at(24,19),at(29,14),at(39,14),at(39,0)]
  return {...city,areas:[...city.areas,{id:-school.id,type:'pedestrian',use:'forecourt',surface:'asphalt',p}]}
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
