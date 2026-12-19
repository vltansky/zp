import type {Area,Building,City,Point} from './types.ts'

export const academy226=163553690
export const academyCampus='w109371257'
export const academyRack='osm/n3843488699'

// Fractions along the original footprint. The four yard arrows and sports
// wing exit come from the 2007 first-floor plan, the two street banks from
// the corresponding 2016 panoramas. Door widths are visual estimates.
export const academyDoors=[
  {kind:'trehub',edge:0,t:.43,width:8.4},
  {kind:'dobro',edge:20,t:.508,width:7.3},
  {kind:'yard',edge:3,t:.642,width:1.64},
  {kind:'yard',edge:12,t:.866,width:1.85},
  {kind:'yard',edge:14,t:.336,width:1.56},
  {kind:'service',edge:15,t:.683,width:2.16},
  {kind:'wing',edge:24,t:.123,width:1.56},
] as const

export const academyStair={edge:0,center:.57,width:9.8,landing:.66,count:3,rise:0,flare:0}

export function academyFrame(b:Building,door:typeof academyDoors[number]){
  const a=b.p[door.edge],c=b.p[(door.edge+1)%b.p.length],dx=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dx,dz)
  const u=dx/length,v=dz/length
  const p:Point=[a[0]+dx*door.t,a[1]+dz*door.t]
  return {p,yaw:-Math.atan2(v,u),at:(s:number,d:number):Point=>[p[0]+u*s+v*d,p[1]+v*s-u*d]}
}

export const academyStreetFixtures=(b:Building)=>{
  const {at,yaw}=academyFrame(b,academyDoors[0])
  return {yaw,benches:[at(13.4,4.45),at(17.4,4.95)],pots:[at(4.05,9.50),at(5.10,9.19)]}
}

export function addAcademyPaving(city:City):City{
  const building=city.buildings.find(b=>b.id===academy226)
  if(!building)return city
  const areas:Area[]=[]
  for(const door of academyDoors.slice(0,2)){
    const {at}=academyFrame(building,door)
    const bounds=door.kind==='trehub'?[-9,20,10.15]:[-7.9,8.8,7.3]
    const [a,b,depth]=bounds
    areas.push({type:'pedestrian',use:'forecourt',surface:'paving_stones',p:[at(a,0),at(b,0),at(b,depth),at(a,depth)]})
  }
  return {...city,areas:[...city.areas,...areas]}
}

export function academyAccess(b:Building){
  const banks=academyDoors.slice(0,2).map(door=>({...academyFrame(b,door),width:door.width}))
  return (x:number,z:number)=>banks.some(({p,yaw,width})=>{
    const dx=x-p[0],dz=z-p[1]
    return Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<width/2+1&&Math.hypot(dx,dz)<14
  })
}

export function academyApronExcludesCar(b:Building){
  const {p,yaw}=academyFrame(b,academyDoors[0])
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return (x:number,z:number)=>{
    const dx=x-p[0],dz=z-p[1],u=dx*c-dz*s,d=-dx*s-dz*c
    return u>-7.4&&u<8.5&&d>0&&d<12.0
  }
}
