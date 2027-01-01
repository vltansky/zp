import {withDudykinaFort} from './dudykinaFort.ts'
import {centres} from '../../centrePlan.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// Both outlines lost their building tag in October 2025. Keep the 2016
// rings and their original starting vertices (docs/places/silpo-halls.md).
export const fortechna=164033390,serhiienka=231018582
const halls:Building[]=[
  {id:fortechna,type:'retail',shop:'supermarket',name:'Сільпо',number:'6',levels:2,roof:'flat',
    p:[[4136.23,3466.31],[4162.77,3446.27],[4182.68,3472.53],[4156.14,3492.59]]},
  {id:serhiienka,type:'retail',shop:'supermarket',name:'Сільпо',number:'9',levels:3,roof:'flat',
    p:[[-5621.5,3937.03],[-5530.2,3924.09],[-5524.96,3960.89],[-5616.26,3973.83]]}
]

function apron({id,p}:Building):Area[]{
  const [start]=centres.get(id)!
  const a=p[start],b=p[start-1],dx=b[0]-a[0],dz=b[1]-a[1]
  const w=Math.hypot(dx,dz),u=dx/w,v=dz/w
  const at=(s:number,d:number):Point=>[a[0]+s*u-d*v,a[1]+s*v+d*u]
  const depth=id===fortechna?5.5:4.1
  const walk:Area={id:-id,type:'pedestrian',use:'forecourt',surface:'asphalt',p:[a,b,at(w,depth),at(0,depth)]}
  if(id!==fortechna)return [walk]
  // Leave the access lane, the through walk and the central doors clear.
  const yaw=Math.atan2(-u,-v)
  return [walk,{type:'parking',p:[at(0,depth),at(w,depth),at(w,17.6),at(0,17.6)],
    parking:{id:-id,access:'yes',surface:'asphalt',
      cars:[5,8.5,12,23.5,28.5].map((s,i)=>[...at(s,9.5),yaw+(i%2)*Math.PI])}}]
}

export function withSilpoHalls(city:City):City{
  city=withDudykinaFort(city)
  let sixA=false,kiosk=false,roof:Building|undefined,hasSix=false,hasNine=false
  for(const b of city.buildings){
    if(b.id===353919007)sixA=true
    if(b.id===410337366)kiosk=true
    if(b.id===93_000_051_236)roof=b
    if(b.id===fortechna)hasSix=true
    if(b.id===serhiienka)hasNine=true
  }
  // The packed city has an anonymous survey roof across most of no. 6.
  // Don't stack the two shells or discard an unrelated future survey.
  const matched=roof?.type==='industrial'&&roof.p.length===4&&roof.p[0][0]===4127.1&&roof.p[0][1]===3467.7
  const add=halls.filter(b=>b.id===fortechna?sixA&&!hasSix&&(!roof||matched):kiosk&&!hasNine)
  if(!add.length)return city
  const keep=matched&&sixA&&!hasSix?city.buildings.filter(b=>b!==roof):city.buildings
  return {...city,buildings:[...keep,...add.map(b=>({...b}))],areas:[...city.areas,...add.flatMap(apron)]}
}
