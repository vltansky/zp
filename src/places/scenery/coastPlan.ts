import type {Building,City,Point} from '../../types.ts'

// Two places off the centre, read from the August 2016 panoramas: the full car
// park of Amstor on Peremohy (#57) and the «Акваріум» pavilion on the coast road (#148).
const mallLot=162939767
const aisles:[Point,Point][]=[
  [[1009.31,1416.5],[940.94,1501.74]],[[1014.86,1435.55],[954.07,1511.79]],
  [[1019.52,1455.59],[965.24,1520.39]],[[1023.77,1472.9],[976.59,1529.78]],[[1021.38,1502.35],[989.39,1540.41]]]
export const akvariumId=-1328912599
const north:Point=[-897.2,1196.1],along:Point=[.471,.882]
/** s runs along the front to the south-east, d from the front wall to the river. */
export function pavilionPoint(s:number,d:number):Point{
  return [north[0]+s*along[0]-d*along[1],north[1]+s*along[1]+d*along[0]]
}
const akvarium={length:20,depth:8.5}

// The round stone tower at the Khortytsia portal of the first Преображенського
// bridge (#151). It stands beside the footway, about 1.5 m clear of the kerb line.
export const towerId=-1328912600
const tower={at:[-2207.8,672.2] as Point,radius:3.7,sides:16}
const bend:Point[]=[[-2216.4,680.2],[-2224,689],[-2238.7,703.4],[-2268.8,722]]
function roundTower():Building{
  const {at:[x,z],radius:r,sides}=tower
  return {id:towerId,type:'yes',levels:1,height:10.94,p:Array.from({length:sides},(_,i)=>{
    const a=i*2*Math.PI/sides
    return [x-r*Math.cos(a),z+r*Math.sin(a)] as Point
  })}
}

/** Bays on both sides of each mapped aisle, about two thirds of them taken. */
function rows(drives:City['roads'],taken:[number,number,number][]){
  const cars:[number,number,number][]=[]
  const near=(x:number,z:number,reach:number)=>drives.some(r=>r.p.some((q,i)=>{
    const e=r.p[i+1]
    if(!e)return false
    const dx=e[0]-q[0],dz=e[1]-q[1],t=Math.max(0,Math.min(1,((x-q[0])*dx+(z-q[1])*dz)/(dx*dx+dz*dz)))
    return Math.hypot(x-q[0]-t*dx,z-q[1]-t*dz)<r.w/2+reach
  }))
  for(const [k,[a,b]] of aisles.entries()){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
    for(const side of [-1,1])for(let i=0,t=4;t<l-3;t+=2.7,i++){
      if((i*37+k*53+(side+1)*29+i*i*11)%100>=66)continue
      const x=a[0]+u*t-side*v*4.35,z=a[1]+v*t+side*u*4.35
      if(near(x,z,2.35)||[...taken,...cars].some(c=>Math.hypot(c[0]-x,c[1]-z)<2.6))continue
      cars.push([x,z,Math.atan2(-u*side,-v*side)+(i%3===0?Math.PI:0)])
    }
  }
  return cars
}

export function withCoast(city:City):City{
  const lot=city.areas.find(a=>a.parking?.id===mallLot)
  const quay=city.roads.some(r=>r.id===226883157)
  if(!lot||!quay||city.buildings.some(b=>b.id===akvariumId))return city
  const drives=city.roads.filter(r=>r.p.some(([x,z])=>x>900&&x<1080&&z>1380&&z<1580))
  const {length,depth}=akvarium
  const pavilion:Building={id:akvariumId,type:'yes',levels:1,height:4.4,
    p:[pavilionPoint(length,0),pavilionPoint(0,0),pavilionPoint(0,depth),pavilionPoint(length,depth)]}
  const parking=lot.parking!
  return {...city,buildings:[...city.buildings,pavilion,roundTower()],
    details:[...city.details??[],{id:'preobrazhenskoho/bend',kind:'fence',fenceType:'metal_bars',height:1.05,estimated:true,p:bend}],
    areas:city.areas.map(a=>a===lot?{...a,parking:{...parking,cars:[...parking.cars,...rows(drives,parking.cars)]}}:a)}
}
