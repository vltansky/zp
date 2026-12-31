import type {TreeRow} from '../../treeSurvey.ts'
import type {City,Point} from '../../types.ts'
import {institute,stair} from '../entrances/ukrndiogaz.ts'

export function withUkrndiogaz(city:City):City{
  const b=city.buildings.find(b=>b.id===institute)
  if(!b||city.areas.some(a=>a.id===-institute))return city
  const [x,z]=b.p[0],[x1,z1]=b.p[stair.edge],w=Math.hypot(x1-x,z1-z),u=(x1-x)/w,v=(z1-z)/w
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  const m=stair.center*w
  // The short walk joins footway 1451573408. Leave both beds clear.
  const p=[at(m-3.4,0),at(m+3.4,0),at(m+3.4,9),at(m-3.4,9)]
  const trees=city.trees
  const row:TreeRow={id:-institute,form:'Picea',p:[at(2,4),at(60,4)],
    stems:[3,9,26,32,38,44,50,56].map((s,i)=>[...at(s,4),i%2?11:9,4.4])}
  // 17.65 m to the flat deck including the 0.66 m eaves allowance.
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(b)]={...b,height:16.99,roof:'flat'}
  return {...city,buildings,areas:[...city.areas,{id:-institute,type:'pedestrian',use:'forecourt',surface:'asphalt',p}],
    trees:trees&&{...trees,rows:[...trees.rows??[],row]}}
}
