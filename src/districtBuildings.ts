import type {Building,City,Point} from './types.ts'

// Only low-rise, unlabelled buildings with no global planning role can
// use a remote ring. The compact record keeps exact spatial index bounds,
// sound density and stable identity while the street is out of range.
type Envelope=[id:number,type:string,x:number,z:number,width:number,depth:number,area:number,dx?:number,dz?:number]
export type Footprint=[ordinal:number,id:number,ring:Point[]]
export const acousticFootprints=new WeakMap<Building,[number,number,number]>()
export const acousticBin=32
export function* expandEnvelopes(city:City){
  if(!city.regions)return
  for(const list of [city.roads,city.areas])for(let n=0;n<list.length;n++){
    if(n%128===0)yield
    expandPath(list[n])
  }
  for(let n=0;n<city.buildings.length;n++){
    if(n%128===0)yield
    const entry=city.buildings[n] as Building|Envelope
    if(!Array.isArray(entry)){expandPath(entry);continue}
    const [id,type,x,z,w,d,area,dx=0,dz=0]=entry
    const l=x/100,t=z/100,r=(x+w)/100,b=(z+d)/100
    const building:Building={id,p:[[l,t],[r,t],[r,b],[l,b]],type}
    city.buildings[n]=building
    acousticFootprints.set(building,[Math.floor((l+r)/2/acousticBin)+dx,Math.floor((t+b)/2/acousticBin)+dz,area/20000])
  }
}

// The road graph and area polygons remain global. The production survey
// stores their centimetre coordinates as integer deltas, avoiding repeated
// leading digits and floating-point drift on long paths.
function expandPath(feature:{p:Point[]}){
  if(typeof feature.p[0]!=='number')return
  const deltas=feature.p as unknown as number[],points:Point[]=[]
  let x=0,z=0
  for(let k=0;k<deltas.length;k+=2){
    x+=deltas[k];z+=deltas[k+1]
    points.push([x/100,z/100])
  }
  feature.p=points
}
