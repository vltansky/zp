import type {Area,City,Point} from '../../types.ts'

export const grill=878954820
export const southRow=-9430357520
export const kiosks=[878954818,878954819,1430908333,grill]

// Along the former café envelope from the NW corner, then across.
function kioskPoint(s:number,d:number):Point{
  return [2867.95+.9215*s+.3883*d,-4981.55-.3883*s+.9215*d]
}

export function withKichkasStop(city:City):City{
  let buildings=city.buildings
  const paving:Area[]=[]
  for(const [i,b] of buildings.entries()){
    if(!kiosks.includes(b.id)||b.p.length!==4||b.levels||b.height)continue
    const cafe=b.id===grill
    if(cafe&&Math.hypot(b.p[0][0]-2867.95,b.p[0][1]+4981.55)>1)continue
    if(buildings===city.buildings)buildings=buildings.slice()
    const p=cafe?[kioskPoint(4,2.4),kioskPoint(9,2.4),kioskPoint(9,9.2),kioskPoint(4,9.2)]:b.p
    buildings[i]={...b,type:'retail',name:undefined,p,levels:1,height:cafe?3.25:3.6}
    const [a,c]=[p[3],p[2]],dx=c[0]-a[0],dz=c[1]-a[1],k=4/Math.hypot(dx,dz)
    const out=([x,z]:Point):Point=>[x-k*dz,z+k*dx]
    paving.push({type:'pedestrian',id:-b.id,use:'forecourt',surface:'paving_stones',p:cafe?b.p:[a,c,out(c),out(a)]})
  }
  // On the other side of the tracks five tenants map to points alone.
  // The narrow strip of roof behind the shelter predates the larger chain.
  if(paving.length&&city.items.some(i=>i.node===-southRow)&&!buildings.some(b=>b.id===southRow)){
    const at=(s:number,d:number):Point=>[2875+.934*s+.36*d,-4912-.36*s+.934*d]
    const p=[at(24,8.5),at(-2,8.5),at(-2,4),at(24,4)]
    buildings.push({id:southRow,p,type:'retail',levels:1,height:3.6,roof:'flat'})
    paving.push({type:'pedestrian',id:southRow,use:'forecourt',surface:'paving_stones',p:[p[2],p[3],at(24,-1),at(-2,-1)]})
  }
  return paving.length?{...city,buildings,areas:city.areas.concat(paving)}:city
}
