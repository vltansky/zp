import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

export const khortytske=112067854,bratska=224259727,portova=213867038,peremohy=162942166
export const preobrazhenskoho=782601947
export const riverShop=354023894,riverRoof=354023892
const bay=224764724,summerNode=2330779060
const pump=(p:Point)=>({kind:'pump' as const,p,width:2.25,depth:1.16})
function frame([x,z]:Point,[a,b]:Point){
  const angle=Math.atan2(b-z,a-x),c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[x+c*u-s*v,z+s*u+c*v]
  return {angle,at}
}

// The street side is a fan, including the two short edges of the office
// wall shared with OSM roof 213867037. Its fascia is drawn by the office.
export const portovaOutline:Point[]=[
  [-758.95,-1701.01],[-752.9,-1711.12],[-746.92,-1705.8],[-743.32,-1710.98],
  [-738.87,-1709.59],[-738.87,-1694.99],[-744.1,-1694.99],[-749.51,-1695.6],[-754.33,-1697.8]
]
export const portovaClearance=4.4
export const priceBoard:Point=[-742.08,-1688.13]

// Peremohy 74. The August 2016 outline is the canopy, including the
// recess occupied by the cashier on the road side. Keep their edges shared.
export const peremohyOutline:Point[]=[
  [1879.78,2276.5],[1879.66,2269.32],[1895.83,2270.48],[1896.11,2274.52],
  [1899.44,2279.3],[1905.94,2283.94],[1913.08,2286.11],[1912.49,2298.71],
  [1902.73,2298.95],[1894.23,2296.11],[1888.09,2291.54],[1882.79,2283.9]
]
export const peremohyClearance=5
export const peremohyBoard:Point=[1871.6,2235.5]

// The southern riverside station had its cashier on the other side
// of the aisle. The western end of the roof is wider than the east.
export const riverOutline:Point[]=[
  [4631.07,5255.41],[4632.1,5248.27],[4634.39,5243.93],[4637.76,5241.3],
  [4645.37,5246.04],[4663.79,5254.78],[4668.77,5258.26],[4665.1,5266.77],
  [4653.04,5261.4],[4644.92,5258.66]
]
export const riverClearance=4.65

export function withForecourtOffices(city:City):City{
  let svitla:Building|undefined,shop:Building|undefined,canopy:Building|undefined
  let morflotska:Building|undefined
  let red:Building|undefined,blue:Building|undefined,curve:Building|undefined,corner:Building|undefined,fan:Building|undefined
  for(const b of city.buildings){
    if(b.id===490693639&&b.amenity==='fuel'&&b.p.length===8&&b.p[0][0]===2964.66)morflotska=b
    if(b.id===riverShop&&b.p.length===8&&b.p[0][0]===4614.08)shop=b
    if(b.id===riverRoof&&b.p.length===13&&b.p[0][0]===4626.69)canopy=b
    if(b.id===preobrazhenskoho&&b.p.length===10&&b.p[0][0]===-3566.61)svitla=b
    if(b.id===peremohy&&b.p.length===13&&b.p[0][0]===1879.66)fan=b
    if(b.id===khortytske&&b.p.length===4&&b.p[0][0]===-6158.4)red=b
    if(b.id===bratska&&b.p.length===4&&b.p[0][0]===-6168.17)blue=b
    if(b.id===bay&&b.p.length===10&&b.p[0][0]===-6163.29)curve=b
    if(b.id===portova&&b.p.length===3&&b.p[0][0]===-761.36)corner=b
  }
  const areas:Area[]=[],details:MapDetail[]=[],offices=new Map<Building,Building>()
  const made=(id:number)=>city.details?.some(d=>d.id==='fuel/'+id)
  function add(shop:Building,p:Point[],id:number,outline:Point[],fuel:FuelCanopy,paving:Point[],name?:string){
    offices.set(shop,{id:shop.id,p,name,number:shop.number,amenity:'fuel',
      type:'commercial',...(shop===morflotska?{colour:'#e2e3df'}:{}),height:shop.id===portova||shop.id===peremohy?4.2:3.45,levels:1,roof:'flat',material:'render'})
    details.push({id:'fuel/'+id,kind:'fuel_canopy',p:outline,fuel})
    areas.push({id:-id,type:'pedestrian',use:'forecourt',surface:'asphalt',p:paving})
  }
  if(morflotska&&!made(morflotska.id)){
    // The west arm of the mapped ring is the drive-through canopy.
    // Retain the six corners of the low office on the east.
    const [a,b,c,d,e,f,g]=morflotska.p
    const {at,angle}=frame(a,b)
    const width=Math.hypot(b[0]-a[0],b[1]-a[1]),depth=20.5
    add(morflotska,[b,c,d,e,f,g],morflotska.id,[a,b,at(width,depth),at(0,depth)],
      {p:a,angle,width,depth,clearance:4.55,fixtures:[pump(at(8,5.5)),pump(at(8,15))]},
      [[2955,-3590],[2956,-3599],[2980,-3625],[2998,-3621],[3008,-3566],[2992,-3555],[2950,-3567]])
  }
  if(red&&!made(khortytske)){
    // The old rectangle spans the cashier, not the wider assembly. The
    // west row is located from two independent August camera positions.
    const {at,angle}=frame(red.p[0],red.p[1])
    const roof=[at(-3.6,27.5),at(-10.8,27.5),at(-10.8,1.5),at(-3.6,1.5)]
    const office=[at(4.6,2),at(15.3,2),at(15.3,23.4),at(4.6,23.4)]
    add(red,office,khortytske,roof,{p:roof[0],angle:angle+Math.PI,width:7.2,depth:26,
      clearance:4.65,livery:'red',link:{length:8.45,start:10,depth:5.6,rise:1.72},
      fixtures:[4.4,10.8,17.8,24.4].map(v=>pump(at(-7.2,v)))},
      [at(-22,-5),at(17,-5),at(17,26),at(7,29),at(-8,35),at(-21,25)])
  }
  if(blue&&curve&&!made(224764725)){
    const roof:Point[]=[[-6154.94,-3723.24],[-6144.63,-3716.1],[-6149.29,-3709.42],[-6159.6,-3716.56]]
    const {at,angle}=frame(roof[0],roof[1])
    // The convex bay touches the service road centreline. Keep its curved
    // profile with the front recessed to leave the truck lane seen in 2016.
    const front=curve.p.slice(0,9).map(([x,z]):Point=>{
      const d=(z-roof[0][1])*Math.cos(angle)-(x-roof[0][0])*Math.sin(angle)
      const move=Math.max(0,13.8-d)*.4
      return [x-Math.sin(angle)*move,z+Math.cos(angle)*move]
    })
    const [a,b,c,d]=blue.p
    add(blue,[a,b,...front,c,d],224764725,roof,{p:roof[0],angle,width:12.54,depth:8.14,
      livery:'blue',clearance:5,fixtures:[pump(at(4,4.1)),pump(at(8.5,4.1))]},
      [at(-16,1),at(-6,-5),at(20,-5),at(31,2),at(24,18),at(12,28),at(-2,28),at(-13,17)],'Авіас')
  }
  if(corner&&!made(213867037)){
    const [p,q]=portovaOutline,{at,angle}=frame(p,q)
    add(corner,corner.p,213867037,portovaOutline,{p,angle:angle+Math.PI/2,width:20,depth:12,
      clearance:portovaClearance,livery:'red',integrated:true,
      fixtures:[pump(at(5.7,10.4)),pump(at(8.7,16.1)),
        {kind:'pylon',p:priceBoard,width:.55,depth:1.7}]},
      [at(-10,-6),at(15,-11),at(24,6),at(16,23),at(5,26),at(-6,15)],'Shell')
  }
  if(fan&&!made(peremohy)){
    const roof=peremohyOutline
    const office:Point[]=[[1895.83,2266.2],[1901.4,2265],[1906.5,2267],[1909.4,2271.6],
      [1909.4,2276.4],[1905.94,2283.94],...roof.slice(2,5).reverse()]
    add(fan,office,peremohy,roof,{p:roof[0],angle:.95,width:30,depth:15,
      clearance:peremohyClearance,livery:'red',integrated:true,
      fixtures:[pump([1884,2279.3]),pump([1891.5,2290.2]),pump([1904.7,2295.5]),
        {kind:'pylon',p:peremohyBoard,width:.55,depth:1.7}]},
      [[1858,2227],[1862,2225],[1894,2252],[1937,2287],[1948,2290],[1942,2299],
        [1914,2307],[1888,2303],[1872,2284],[1868,2248]],'Shell')
  }
  if(svitla&&!made(preobrazhenskoho)){
    // The narrow SW wing is the blue canopy seen from the west on
    // 15 August. Keep the north end and its recessed west wall solid.
    const {at,angle}=frame(svitla.p[0],svitla.p[1])
    const outline=[at(0,8.4),at(0,0),at(26,0),at(26,8.4)]
    add(svitla,svitla.p.slice(1,8),preobrazhenskoho,outline,
      {p:outline[0],angle:angle-Math.PI/2,width:8.4,depth:26,livery:'ukrnafta',
        clearance:3.85,fixtures:[3.4,15,22.5].map(u=>pump(at(u,4.2)))},
      [[-3584,3823],[-3564,3806],[-3563,3792],[-3547,3792],[-3534,3803],
        [-3528,3837],[-3555,3849],[-3569,3847],[-3583,3836]],'Укрнафта')
  }
  if(shop&&canopy&&!made(riverRoof)){
    add(shop,shop.p,riverRoof,riverOutline,
      {p:riverOutline[0],angle:.37,width:36,depth:11,integrated:true,
        clearance:riverClearance,fixtures:[pump([4640,5252]),pump([4651,5255.8]),pump([4662,5260.8])]},
      [[4613,5249],[4635,5224],[4675,5245],[4679,5269],[4661,5285],[4632,5280],[4614,5271]])
  }
  if(!details.length)return city
  const avias=blue&&offices.has(blue)
  const buildings=city.buildings.slice()
  for(const [before,after] of offices)buildings[buildings.indexOf(before)]=after
  if(avias&&curve)buildings.splice(buildings.indexOf(curve),1)
  if(shop&&canopy&&offices.has(shop))buildings.splice(buildings.indexOf(canopy),1)
  const items=avias?city.items.filter(i=>i.node!==summerNode):city.items
  return {...city,buildings,items,details:[...city.details??[],...details],areas:[...city.areas,...areas]}
}
