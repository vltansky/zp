import {withTradingHouse} from './borodynskyiTradingHouse.ts'
import {renesansBlocks} from '../../borodynskyiPanels.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {City,Point} from '../../types.ts'

// Eave heights include the standard 66 cm parapet. The aerial and landing
// models both add that allowance to the storey height.
export const eaves=new Map([[162870687,7.7],[154151544,5.25],[154151550,5.9],[154151525,6.1],[154151528,7.2],[890594707,3.6]])

// Measured along the storefront and out towards the street. Keep the empty
// bays opposite the doors and the ends of the mapped service aisles free.
type Front=readonly [id:number,edge:number,depth:number,row:number,slots:readonly number[],corner?:Point]
const fronts:readonly Front[]=[
  [162870687,7,9.6,21,[6,16,19,24.5,30,33,39,50,53],[-2601.16,-3806.78]],
  [154151544,5,5,20,[1,4,9.5,12.5,23,26,32,38,41],[-2795.31,-4453.01]],
  [154151550,6,6.1,9.5,[3,6,9,28,34,37]],
  [154151525,2,6,0,[]],
  [154151528,1,4,0,[]],
  [890594707,1,4.1,0,[]]
]

// School 109. The two paved courts run across the adjacent running oval.
// The 2017 imagery gives their bounds, the player photo shows the goals.
function school109(point:Point,length:number,width:number,sport:string):MapDetail{
  const angle=Math.atan2(2,3),c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[point[0]+c*u-s*v,point[1]+s*u+c*v]
  const a=length/2+1,b=width/2+1
  return {id:'school109/'+sport,kind:'pitch',sport,surface:'asphalt',
    court:{point,angle,length,width},p:[at(-a,-b),at(a,-b),at(a,b),at(-a,b)]}
}

const renesans=new Set(renesansBlocks)

export function withBorodynskyiStreets(city:City):City{
  city=withTradingHouse(city)
  if(city.buildings.some(b=>b.id===154159415)&&!city.details?.some(d=>d.id==='school109/soccer')){
    const courts=[school109([-2632.6,-5088.1],31,17,'soccer'),school109([-2631.6,-5113.7],21,11,'basketball')]
    // Terrain paints the detail, while ground vegetation reads the area.
    city={...city,areas:[...city.areas,...courts.map(({p})=>({type:'pitch',p}))],details:[...city.details??[],...courts,
      {id:'school109/boundary',kind:'fence',fenceType:'metal',height:1.8,estimated:true,
        p:[[-2654,-5103],[-2639,-5125]]}]}
  }
  const areas=city.areas.slice()
  // The four levels include the attic. Retain the window rows and the
  // existing roof mesh, with a gable instead of hips on the narrow ends.
  let restored=false
  const buildings=city.buildings.map(b=>{
    if(!renesans.has(b.id)||b.material&&b.colour&&b.roof)return b
    restored=true
    return {...b,material:b.material??'render',colour:b.colour??'#eee6d7',roof:b.roof??'gabled'}
  })
  for(const [id,edge,depth,row,slots,corner] of fronts){
    const b=city.buildings.find(b=>b.id===id)
    if(!b?.p[edge]||areas.some(a=>a.id===-id))continue
    buildings[buildings.indexOf(b)]={...b,height:eaves.get(id)!-.66,roof:'flat'}
    const [x,z]=b.p[(edge+1)%b.p.length],[a,c]=b.p[edge],w=Math.hypot(a-x,c-z)
    const u=(a-x)/w,v=(c-z)/w
    const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
    areas.push({id:-id,type:'pedestrian',use:'forecourt',surface:id===162870687?'asphalt':'paving_stones',
      p:[at(0,0),at(w,0),at(w,depth),at(0,depth)]})
    if(!slots.length)continue
    // Kontynent's photographed apron is missing from the map. At the two
    // supermarkets retain the original lot polygons, including access cuts.
    if(id===154151550)areas.push({type:'parking',p:[at(0,depth),at(w,depth),at(w,12.4),at(0,12.4)]})
    const i=corner?areas.findIndex(lot=>lot.type==='parking'&&Math.hypot(lot.p[0][0]-corner[0],lot.p[0][1]-corner[1])<.5):areas.length-1
    if(i<0||areas[i].parking)continue
    const yaw=Math.atan2(-u,-v)
    areas[i]={...areas[i],parking:{id:-id,access:'yes',surface:'asphalt',
      cars:slots.map((s,k)=>[...at(s,row),yaw+(k%3===1?Math.PI:0)])}}
  }
  // The 2015 survey records an asphalt oval without specifying a sport.
  // Reuse the pitch outline so this layer adds neither goals nor a second court.
  const oval=areas.find(a=>a.type==='pitch'&&Math.hypot(a.p[0][0]+2982.73,a.p[0][1]+3920.16)<.5)
  const details=city.details??[],id='osm/w163568128'
  if(oval&&!details.some(d=>d.id===id))return {...city,buildings,areas,details:[...details,{id,kind:'pitch',p:oval.p,surface:'asphalt'}]}
  return !restored&&areas.length===city.areas.length?city:{...city,buildings,areas}
}
