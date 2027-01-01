import type {Building,City} from '../../types.ts'

// Istorychna 22 is a nine-storey slab with a single-storey extension at
// its west end. The two re-entrant corners delimit the common wall.
export function withIstorychna22(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===311769692)
  if(i<0)return city
  const b=city.buildings[i],p=b.p
  if(b.type!=='apartments'||p.length!==8)return city
  const buildings=city.buildings.slice()
  buildings[i]={...b,p:p.slice(2,6),levels:9,roof:'flat'}
  // Only the low wing has a blind party wall. The apartments above
  // its roof have windows on this end, visible from Istorychna.
  const wing:Building={id:-b.id,type:'retail',p:[p[0],p[1],p[2],p[5],p[6],p[7]],
    party:[p[2],p[5]],levels:1,height:4.2,roof:'flat',colour:'#e2d7bc'}
  buildings.push(wing)
  return {...city,buildings}
}
