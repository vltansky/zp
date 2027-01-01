import type {World} from '../../geography.ts'
import type {EntrancePlace,Solid} from '../place.ts'

// OSM 622289897 projects onto edge 7 of the shared 144/146 frontage.
// Keep the tent between the two parallel walks and NW of path 162944461.
export const tower=1498754240,axis=151.8,span=6.1,near=5.2,far=14.3
export const rows=[7.7,11.9],columns=[-1.53,1.53]
export function tentTables(world:World){
  const tent=world.approaches.find(a=>a.buildingId===tower&&a.solids[0]?.[1]===far)
  if(!tent)return []
  const {x,z,u,v}=tent
  return rows.flatMap(d=>columns.map(offset=>{
    const p:[number,number]=[x+u*offset-v*d,z+v*offset+u*d]
    return {p,angle:Math.atan2(v,u),floor:world.height(...p),venue:'Sir Lancelot'}
  }))
}
export const place:EntrancePlace={name:'lancelot',approaches:[[tower,({p},push)=>{
  const length=Math.hypot(p[8][0]-p[7][0],p[8][1]-p[7][1])
  const solids:Solid[]=[[0,far,span,.16]]
  for(const s of [-1,1]){
    const u=s*span/2
    for(const d of [near,(near+far)/2,far])solids.push([u,d,.15,.15])
    solids.push([u,far-(far-near)/4,.15,(far-near)/2])
  }
  for(const d of rows)for(const x of columns)solids.push([x,d,1.86,.83])
  // The slab midpoint is over 30 m away. Anchor the collision cell at
  // the restaurant bay, with no risers or landing on the footway.
  push(7,{edge:7,center:axis/length,width:0,landing:0,count:0,rise:0},solids)
  return false
}]]}
