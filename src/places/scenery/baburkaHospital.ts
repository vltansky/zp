import type {City,Point} from '../../types.ts'

export const hospital5=6398007, southAnnex=6409722, westWing=6409723

// The July 2016 survey splits the outer hospital relation into three parts.
// Its western part has a courtyard (way 430766194). Keep two simple Ls
// so the same opening works for roofs, distant views and collisions.
export function withBaburkaHospital(city:City):City{
  const index=city.buildings.findIndex(b=>b.id===hospital5)
  if(index<0)return city
  const main=city.buildings[index],p=main.p
  if(p.length!==36||p[0][0]!==-5770.92||p[2][1]!==3162.34||main.levels||main.height)return city
  const a:Point=[-5694.43,3197.47],b:Point=[-5733.12,3178.65]
  const c:Point=[-5723.11,3158.15],d:Point=[-5684.43,3176.97]
  const e:Point=[-5727.59,3274.97] // collinear join omitted from the simplified south wall
  const finish={type:'hospital',roof:'flat',material:'render',colour:'#d7d5c9'}
  // Equal eaves over the two halves. Their mean terrain grades differ
  // by 31.3 cm. The surveyed 11 m includes a 66 cm parapet.
  const wing={...finish,levels:2},height=11-.66,grade=.313/2
  const buildings=city.buildings.slice()
  buildings[index]={...main,...finish,levels:5,height:17,p:[...p.slice(2,32),e,p[34],p[35]]}
  buildings.push(
    {...finish,id:southAnnex,levels:1,height:3.4,p:[e,p[32],p[33],p[34]]},
    {...wing,height:height+grade,id:westWing,p:[p[0],p[1],p[2],d,c,b]},
    {...wing,height:height-grade,id:-westWing,p:[p[2],p[35],p[0],b,a,d]})
  return {...city,buildings}
}
