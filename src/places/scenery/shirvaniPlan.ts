import type {Area,Building,City,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'
import {streetFridges} from '../../fridgePlan.ts'

// OSM footprints 200241797 (Ширвани) and 200241880 (Янтарь).
// The recalled front faces the pedestrian way to the north-east.
export const shirvani=200241797,yantar=200241880
export const shopRing:Point[]=[[-4634.56,3113.3],[-4627.77,3105.54],[-4603.76,3126.46],[-4610.55,3134.22]]
export const cafeRing:Point[]=[[-4601.31,3143.23],[-4594.7,3136.22],[-4584.9,3145.45],[-4591.5,3152.44]]
function frame(p:Point[]){
  const [a,b]=[p[2],p[1]],l=Math.hypot(b[0]-a[0],b[1]-a[1])
  const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
  return {l,angle:Math.atan2(v,u),at:(s:number,d:number):Point=>[a[0]+s*u-d*v,a[1]+s*v+d*u]}
}
const shopFrame=frame(shopRing),cafeFrame=frame(cafeRing)
export const turret={s:16.05,d:-.25,r:1.55}
export const cafeDoor=28.05
const {s,d,r}=turret
const start=Math.asin(-d/r)
const arc=Array.from({length:10},(_,i)=>{
  const a=start+(Math.PI-2*start)*i/9
  return shopFrame.at(s+r*Math.cos(a),d+r*Math.sin(a))
})
// Outline includes the protruding drum rather than leaving its visible wall
// without collision. A short chord is centred on the arched entrance.
const entry:Point=[(arc[4][0]+arc[5][0])/2,(arc[4][1]+arc[5][1])/2]
export const tents=[{s:17.2,d:-2,length:4.7,depth:4.5},{s:22.45,d:-2,length:4.7,depth:4.5}]
export const beds=[[3.3,13.2],[19.1,26.2]] as const
export const bedFront=5.1,bedBack=3.0
const gardenAreas:Area[]=beds.map(([a,b])=>({type:'flowerbed',p:[
  shopFrame.at(a,bedBack),shopFrame.at(b,bedBack),shopFrame.at(b,bedFront),shopFrame.at(a,bedFront)]}))
const gardenRails:MapDetail[]=beds.flatMap(([a,b],i)=>[
  {id:'shirvani/garden-'+i,kind:'fence',fenceType:'garden',material:'green',height:.57,estimated:true,
    p:[shopFrame.at(a,bedBack),shopFrame.at(b,bedBack)]},
  ...Array.from({length:i?3:4},(_,j):MapDetail=>{
    const x=a+1.15+j*2.35
    return {id:'shirvani/shrub-'+i+'-'+j,kind:'fence',fenceType:'hedge',height:.87,estimated:true,
      p:[shopFrame.at(x-.4,4.0),shopFrame.at(x+.4,4.0)]}
  })
])
export const booths=[
  {id:-2002418801,s:-5.05,d:-1.55,width:3.1,depth:2.6,bread:false},
  {id:-2002418802,s:-10.65,d:-1.55,width:3.1,depth:2.6,bread:true}
]
export function boothRing(k:typeof booths[number]):Point[]{
  const {s,d,width:w,depth:h}=k,at=cafeFrame.at
  return [at(s+w/2,d-h/2),at(s+w/2,d+h/2),at(s-w/2,d+h/2),at(s-w/2,d-h/2)]
}
const kiosks:Building[]=booths.map(k=>({id:k.id,type:'kiosk',p:boothRing(k),levels:1,
  height:2.5,roof:'flat',colour:'#e9bf3e',material:'metal'}))
const fridges=streetFridges('yantar/drinks',[-2.85,-2.05,2.05,2.85].map((off,i)=>{
  const [x,z]=cafeFrame.at(booths[0].s+off,-.64)
  return [x,z,cafeFrame.angle,i%2?'white':'green']
}))
// The paved apron is continuous by the kiosks and café, with the shop's
// flowerbeds left outside it. The stock paving-stone surface supplies grey slabs.
const apron=(id:number,at:typeof cafeFrame.at,a:number,b:number,c:number,d:number):Area=>({
  id,type:'pedestrian',surface:'paving_stones',p:[at(a,c),at(b,c),at(b,d),at(a,d)]
})
const slabs=[
  apron(-2002418830,cafeFrame.at,-13.1,26.8,.05,6.1),
  apron(-2002418831,shopFrame.at,0,shopFrame.l,.04,2.77),
  apron(-2002418832,shopFrame.at,13.4,18.9,2.77,6.15),
  apron(-2002418833,shopFrame.at,26.4,shopFrame.l,2.77,6.15)
]
const same=(a:Point[],b:Point[])=>a.length===b.length&&a.every((p,i)=>p[0]===b[i][0]&&p[1]===b[i][1])

export function withShirvani(city:City):City{
  const a=city.buildings.find(b=>b.id===shirvani&&same(b.p,shopRing))
  const b=city.buildings.find(b=>b.id===yantar&&same(b.p,cafeRing))
  if(!a||!b)return city
  const at=cafeFrame.at
  const terrace:Area={type:'pedestrian',id:-yantar,surface:'paving_stones',
    p:[at(13.45,-4.5),at(25,-4.5),at(25,1.3),at(13.45,1.3)]}
  const roofs:MapDetail[]=tents.map(({s,d,length,depth},i)=>({
    id:'yantar/terrace-'+i,kind:'shelter_roof',estimated:true,
    p:[at(s,d),at(s-length/2,d-depth/2),at(s+length/2,d-depth/2),
      at(s+length/2,d+depth/2),at(s-length/2,d+depth/2)],
    angle:cafeFrame.angle,shelterRoof:{length,depth}
  }))
  return {...city,buildings:[...city.buildings.map(o=>o===a?{
    ...o,type:'retail',levels:1,height:3.85,roof:'hipped',material:'render',colour:'#e7d6b7',
    p:[o.p[0],o.p[1],...arc,o.p[2],o.p[3]],entrances:[entry,shopFrame.at(cafeDoor,0)]
  }:o===b?{...o,type:'retail',levels:1,height:3.15,roof:'hipped',material:'render',
    colour:'#eeeae1',entrances:[at(6.7,0)]}:o),...kiosks],
    items:city.items.map(o=>o.node===4968149922?{...o,name:'Янтарь'}:o),
    areas:[...city.areas,terrace,...gardenAreas,...slabs],details:[...city.details??[],...roofs,...gardenRails,...fridges]}
}
