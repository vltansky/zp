import {maharFrontage} from './maharPlan.ts'
import {withOsinniaYards} from './osinniaYards.ts'
import {withSobornyi111a} from './sobornyi111a.ts'
import type {MapDetail} from '../../mapDetail.ts'
import {streetFridges} from '../../fridgePlan.ts'
import type {Area,Building,City,Item,Point} from '../../types.ts'

// Corners tagged in issues #112, #125, #127, #128, #154 and #159 where the
// August 2016 panoramas show something else than the map data. Positions come
// from bearings and the ground line in one frame, so expect one to two metres.
export const domovychokId=-1328912592
const stationShop=354865183,stationRoof=1585450814

// ЗНП, Перемоги 54. OSM outlines the roof on posts as one more building.
function station(city:City):City{
  const roof=city.buildings.find(b=>b.id===stationRoof),shop=city.buildings.find(b=>b.id===stationShop)
  if(!roof||!shop)return city
  const p:Point=[403.9,861.8],end:Point=[414.7,870.6],angle=Math.atan2(end[1]-p[1],end[0]-p[0])
  const width=Math.hypot(end[0]-p[0],end[1]-p[1]),depth=17.2,c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[p[0]+c*u-s*v,p[1]+s*u+c*v]
  const detail:MapDetail={id:'fuel/'+stationRoof,kind:'fuel_canopy',p:[p,end,at(width,depth),at(0,depth)],
    fuel:{p,angle,width,depth,livery:'grey',fixtures:[
      // Leave room for the turn from 763046214 onto 763046215.
      ...[4.2,9.8].flatMap(u=>[2.25,12.4].map(v=>({kind:'pump' as const,p:at(u,v),width:2.25,depth:1.16}))),
      {kind:'pylon',p:[391.4,853],width:.65,depth:1.25}]}}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',p:[
    [392.5,846.5],[399,852],[421,869.5],[426,874.5],[417,881],[404,893],[381,879]]}
  return {...city,areas:[...city.areas,paving],details:[...city.details??[],detail],
    buildings:city.buildings.filter(b=>b!==roof).map(b=>b===shop?{...b,levels:1,height:3.7}:b)}
}

// «Домовичок», Сталеварів 12А: a pale rendered pavilion with a rounded end.
export const domovychok={front:[1137.4,466.1] as Point,ahead:[.682,-.731] as Point,half:2.65,length:9.6}
export function pavilionPoint(u:number,d:number):Point{
  const {front:[x,z],ahead:[a,b]}=domovychok
  return [x+a*d-b*u,z+b*d+a*u]
}
function pavilion():Building{
  const {half,length}=domovychok
  return {id:domovychokId,type:'yes',levels:1,height:4.06,
    p:[pavilionPoint(-half,1.5),pavilionPoint(-half*.72,.42),pavilionPoint(-half*.27,0),pavilionPoint(half*.27,0),
      pavilionPoint(half*.72,.42),pavilionPoint(half,1.5),pavilionPoint(half,length),pavilionPoint(-half,length)]}
}

// Kiosks on Сталеварів (#233, #234): a green one behind the fridges at 32,
// «Цветы» by 19 with its shutter down, and a stall with fridges by 21. Its
// board names an unknown firm, so the game keeps a word for the trade.
const booth=(id:string,p:Point,angle:number,width:number,depth:number,booth:NonNullable<MapDetail['booth']>):MapDetail=>
  ({kind:'kiosk',id,p:[p],angle,area:width*depth,size:{width,depth},booth})
const plain={sides:false,door:false,sticker:false,extra:undefined,awning:undefined,hip:undefined,canopy:false}
export const stalevarivBooths:MapDetail[]=[
  booth('stalevariv/32/green',[725.4,955.6],-.907,3.4,2.3,{trade:'grocery',look:{...plain,body:0x5d8a66,lower:0x4f7a5a,frame:0x3a604a,height:2.6,sill:1,fascia:.26,
    sign:'grey',display:['snacks','drinks','tobacco'],hatch:true}}),
  booth('stalevariv/19/flowers',[875.5,817.6],2.234,3.7,2.5,{trade:'flowers',look:{...plain,body:0xe6e7e4,lower:undefined,frame:0xd5d7d4,base:0x8d918e,height:2.75,sill:.75,fascia:.42,
    sign:'tsvety',display:['shutter'],hatch:false,poster:'flowers'}}),
  booth('stalevariv/21/stall',[862.8,831.1],2.234,2.9,2.4,{trade:'grocery',look:{...plain,body:0xe4e6e6,lower:undefined,frame:0xf0f0ec,height:2.65,sill:.85,fascia:.5,
    sign:'produkty-ua',display:['drinks','snacks'],hatch:true}})
]

const tones=new Map([[47497174,'#a9c6cf'],[47497173,'#a9c6cf'],[47497162,'#97a6b0']])

// Paving stones run from the end wall of Соборний 208 to the kerb of
// вул. Зелінського in the panorama of August 2016 (#235). It was a lawn.
const zelinskoho:Area={type:'pedestrian',use:'forecourt',surface:'paving_stones',
  p:[[437.96,-214.14],[463.42,-247.31],[475.16,-238.3],[449.7,-205.13]]}

export function withPanoramaCorners(city:City):City{
  if(city.buildings.some(b=>b.id===domovychokId))return city
  city=withSobornyi111a(city)
  city=withOsinniaYards(city)
  city=kosmosGrove(libraryCorner(lakhti(station(city))))
  const details:MapDetail[]=[]
  // Sobornyi 70. The gate by No. 72 and the street around the corner
  // both stay open beyond the ends of the raised hospital railing.
  const hospital=city.buildings.find(b=>b.id===353766693)
  if(hospital?.p.length===8&&hospital.number==='70'){
    const [x,z]=hospital.p[0],[u,v]=hospital.p[7]
    const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
    const rail=(s:number):Point=>[x+dx*s-dz*3.45,z+dz*s+dx*3.45]
    details.push({id:'hospital/sobornyi-70',kind:'fence',fenceType:'metal_bars',
      height:1.14,plinth:.85,estimated:true,p:[rail(-.8),rail(length+.4)]})
  }
  const booths=city.buildings.some(b=>b.id===47497173)
  if(booths||city.buildings.some(b=>b.id===235264257||b.id===127596501)){
    city={...city,buildings:city.buildings.map(b=>booths&&tones.has(b.id)?{...b,colour:tones.get(b.id)}:maharFrontage(b))}
  }
  if(booths){
    details.push(...stalevarivBooths,
      ...streetFridges('stalevariv/21',[[860.3,826.5,-2.478,'cola'],[861.4,827.3,-2.478,'green'],[859.9,831.6,-2.478,'green']]),
      ...streetFridges('stalevariv/112',[[731.6,959.1,-1.36,'pepsi'],[731.75,958.35,-1.36,'cola'],[731.9,957.6,-1.36,'cola']]),
      ...streetFridges('peremohy/127',[[663.1,1068.2,2.304,'white'],[662.57,1068.8,2.304,'white'],[662.04,1069.4,2.304,'pepsi'],
        [661.5,1070,2.304,'green'],[660.97,1070.6,2.304,'green']]))
  }
  // Western portal, only the short paved approach visible in the photographs.
  if(city.buildings.some(b=>b.id===283632961)&&!city.areas.some(a=>a.id===-283632961)){
    const walk:Area={id:-283632961,type:'pedestrian',use:'forecourt',surface:'paving_stones',
      p:[[2105,542.71],[2107.34,535.89],[2095.23,531.79],[2092.89,538.61]]}
    city={...city,areas:[...city.areas,walk]}
  }
  if(city.buildings.some(b=>b.id===49046997))city={...city,areas:[...city.areas,zelinskoho]}
  // Public apron between the 2016 front and the near kerb of Hoholia.
  const hall=city.buildings.find(b=>b.id===303929126)
  if(hall?.p.length===12&&!city.areas.some(a=>a.id===-hall.id)){
    const apron:Area={id:-hall.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[[4767.65,2838.58],hall.p[11],[4781.95,2871.78],[4758.90,2881.51],[4741.37,2860.33]]}
    city={...city,areas:[...city.areas,apron]}
  }
  const beside=city.buildings.some(b=>b.id===1328912591)
  return {...city,buildings:beside?[...city.buildings,pavilion()]:city.buildings,
    areas:beside?[...city.areas,{type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[pavilionPoint(-6.5,-4),pavilionPoint(6.5,-4),pavilionPoint(6.5,12),pavilionPoint(-6.5,12)]}]:city.areas,
    details:[...city.details??[],...details]}
}

// Sobornyi 146 and 146-А share one outline in the source. Preserve indices
// 3–9 for the apartment entrances, bank fronts and the Lancelot terrace.
function lakhti(city:City):City{
  const tower=city.buildings.find(b=>b.id===1498754240)
  if(!tower||tower.p.length!==11||tower.levels!==9||tower.p[0][0]>3950)return city
  const p=tower.p,t=p.slice()
  t[0]=[3959.95,2367.61]
  t[1]=[3969.38,2359.9]
  t[2]=[3973.91,2365.38]
  t[10]=[3966.98,2376.17]
  const mall:Building={id:-tower.id,type:'commercial',levels:2,height:9.1,roof:'flat',
    p:[p[0],p[1],p[2],p[3],t[2],t[1],t[0],t[10],p[9],p[10]]}
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(tower)]={...tower,p:t}
  buildings.push(mall)
  const apron:Area={id:mall.id,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[p[10],p[0],p[1],[3976.78,2334.63],[3936.82,2367.08],[3959.32,2395.99]]}
  return {...city,buildings,areas:[...city.areas,apron]}
}

// The retail shell mapped in 2023 covers the 2016 grass lot, not the library.
// Park on the opposite side of the existing service drive. See #810.
function libraryCorner(city:City):City{
  const shop=city.buildings.find(b=>b.id===1191309635)
  if(shop?.type!=='retail'||shop.levels!==1||shop.p.length!==4||shop.p[0][0]!==4135)return city
  const bay=(along:number,depth:number):Point=>[4192.6-.8*along+.6*depth,2623.85+.6*along+.8*depth]
  const lot:Area={type:'parking',surface:'asphalt',p:[bay(-2,1.8),bay(12,1.8),bay(12,7.9),bay(-2,7.9)],
    parking:{id:-60905925,access:'yes',surface:'asphalt',
      cars:[0,3.6,7.2].map(s=>[...bay(s,4.85),-Math.atan2(.8,.6)])}}
  return {...city,buildings:city.buildings.filter(b=>b!==shop),areas:[...city.areas,lot]}
}

// Kosmichna 126-Б opened in September 2019. The August 2016 street views
// show continuous crowns here. Only the grove extent is known, not the stems.
function kosmosGrove(city:City):City{
  const shop=city.buildings.find(b=>b.id===796963744)
  if(shop?.type!=='retail'||shop.number!=='126-Б'||shop.p.length!==6||shop.p[0][0]!==9178.12)return city
  const grove:Point[]=[[9195,7118],[9193,7126],[9199,7132],[9191,7137],[9201,7142],
    [9195,7146],[9188,7150],[9204,7153],[9197,7157],[9186,7161],[9206,7165],[9196,7169]]
  const nodes=grove.map(([x,z]):[number,number,string,number,number]=>{
    const seed=x*917+z*311
    return [x,z,'unknown',seed,9+seed%5]
  })
  return {...city,buildings:city.buildings.filter(b=>b!==shop),
    items:[...city.items,...grove.map((p):Item=>({type:'tree',p}))],
    trees:city.trees&&{...city.trees,nodes:[...city.trees.nodes,...nodes]}}
}
