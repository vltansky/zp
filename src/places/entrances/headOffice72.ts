import type {EntrancePlace,Solid} from '../place.ts'

// Office block at Pivdenne shose, 72. docs/places/head-office-72.md
// Offsets run along the street wall from its west end, metres.
export const headOffice72=475603812
export const street=10 // edge of the survey ring
export const tower={from:-.4,to:10.6,proud:.9,depth:11}
export const canopy={centre:6.2,width:11.6,front:6.4,spring:5.9,rise:1.2,posts:[.9,11.5],rows:[3.4,6]}

export const place:EntrancePlace={name:'head-office-72',approaches:[[headOffice72,({p},push)=>{
  const a=p[street],b=p[street+1],length=Math.hypot(b[0]-a[0],b[1]-a[1])
  // Collision offsets start from the middle of the edge and grow eastwards.
  const side=(x:number)=>x-length/2
  const solids:Solid[]=[[side((tower.from+tower.to)/2),tower.proud/2,tower.to-tower.from,tower.proud]]
  for(const x of canopy.posts)for(const d of canopy.rows)solids.push([side(x),d,.3,.3])
  push(street,undefined,solids)
  return true
}]]}
