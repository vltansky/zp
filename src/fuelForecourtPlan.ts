import type {Area,Building,Point} from './types.ts'

interface FuelFixture {
  kind:'pump'|'pylon'
  p:Point
  width:number
  depth:number
}

export interface FuelCanopy {
  p:Point
  angle:number
  width:number
  depth:number
  fixtures:FuelFixture[]
}

const stationId=1366547400
const shopRing:Point[]=[[5499.3,5039.58],[5502.55,5028.33],[5519.47,5033.21],[5516.22,5044.47]]

export function planFuelForecourt(buildings:Building[]){
  const station=buildings.find(b=>b.id===stationId&&b.amenity==='fuel')
  if(!station)return
  // The current OSM ring conflates the shop and overhead roof. Reuse its
  // measured canopy corners and require those corners before splitting it.
  const p:Point=[5515.56,5013.71],end:Point=[5544.24,5021.98]
  if(station.p.length!==8||![p,end,...shopRing.slice(0,2)].every(
    ([x,z])=>station.p.some(([u,v])=>x===u&&z===v)))return
  const angle=Math.atan2(end[1]-p[1],end[0]-p[0]),width=Math.hypot(end[0]-p[0],end[1]-p[1])
  const depth=10.46
  const local=(x:number,z:number):Point=>[
    p[0]+Math.cos(angle)*x-Math.sin(angle)*z,
    p[1]+Math.sin(angle)*x+Math.cos(angle)*z
  ]
  // Dimensions within the roof are estimates from the frontage photo and
  // preserve a clear lane on each side and through the mapped drive.
  const fixtures:FuelFixture[]=[10.5,17.2,23.9].map(u=>({
    kind:'pump',p:local(u,depth/2),width:2.25,depth:1.16
  }))
  fixtures.push({kind:'pylon',p:[5554.4,5021.9],width:.65,depth:1.25})
  const roof:FuelCanopy={p,angle,width,depth,fixtures}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',p:[
    [5496.9,5015.5],[5525,5002.5],[5573.3,5003.8],[5570.7,5013.4],
    [5557.6,5016.5],[5551.4,5031.8],[5563.7,5038.3],[5560.4,5050.5],
    [5545.4,5051.5],[5497.4,5046.5]
  ]}
  return {
    building:{...station,p:shopRing,height:3.65,levels:1,type:'commercial'},
    detail:{id:'fuel/1366547400',kind:'fuel_canopy',p:[p,end,local(width,depth),local(0,depth)],fuel:roof},
    paving
  }
}

export function fuelFixtureBlocked(canopy:FuelCanopy,x:number,z:number,radius:number){
  const c=Math.cos(canopy.angle),s=Math.sin(canopy.angle)
  return canopy.fixtures.some(({p:[u,v],width,depth})=>{
    const dx=x-u,dz=z-v
    return Math.hypot(
      Math.max(0,Math.abs(dx*c+dz*s)-width/2),
      Math.max(0,Math.abs(dz*c-dx*s)-depth/2)
    )<radius
  })
}
