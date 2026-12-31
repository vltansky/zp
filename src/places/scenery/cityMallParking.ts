import type {City,Item} from '../../types.ts'

// Double rows beside the mapped service aisles between Auchan and Epitsentr.
// Leave the cross-aisle and the turning space at the south end unoccupied.
const rows=new Set([355160877,355160882,355160883,355160893,355160894,859481434])
export function withCityMallParking(city:City):City{
  const lot=city.areas.find(a=>a.parking?.id===199519500)
  if(!lot?.parking)return city
  // Shared passenger stop for 23 and 54 by the Auchan wall. The minibus
  // layover at the south end of the lot is not a second boarding point.
  const stop:Item={type:'bus_stop',node:-30758731,name:'ТЦ «Ашан»',p:[3444.4,3509.7]}
  if(city.roads.some(r=>r.id===355160887)&&!city.items.some(i=>i.type==='bus_stop'&&
    (i.node===stop.node||Math.hypot(i.p[0]-stop.p[0],i.p[1]-stop.p[1])<8))){
    city={...city,items:[...city.items,stop]}
  }
  const cars=lot.parking.cars.slice()
  for(const r of city.roads){
    if(!rows.has(r.id)||r.type!=='service'||r.p.length!==2)continue
    const [[ax,az],[bx,bz]]=r.p
    const len=Math.hypot(bx-ax,bz-az),u=(bx-ax)/len,v=(bz-az)/len
    for(const side of [-1,1])for(let i=0,t=5.9;t<len-5.6;t+=2.78,i++){
      // Road 860828932 crosses the two longer aisles 32 m from their start.
      if(len>60&&Math.abs(t-32)<5.6)continue
      const seed=(Math.imul(r.id+13*side+i,2654435761)>>>0)
      if(seed%10>=6)continue
      const x=ax+u*t-side*v*5.3,z=az+v*t+side*u*5.3
      if(cars.some(([a,b])=>(a-x)**2+(b-z)**2<2.6**2))continue
      cars.push([x,z,Math.atan2(-side*u,-side*v)+(seed%3?0:Math.PI)])
    }
  }
  return cars.length===lot.parking.cars.length?city:{...city,areas:city.areas.map(a=>a===lot?{...a,parking:{...lot.parking!,cars}}:a)}
}
