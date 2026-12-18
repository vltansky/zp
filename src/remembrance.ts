import {size,type Cell,type World} from './geography.ts'
import type {Point} from './types.ts'

interface Strip {way:number;start:Point;end:Point;offsets:number[]}
// Centre lines between the short edges of the two OSM polygons. The
// distribution of the 14 stands is estimated, with gaps at cross paths.
const strips:Strip[]=[
  {way:1531883634,start:[545.195,-134.283],end:[741.511,28.117],offsets:[12,33,72,105,142,181,215]},
  {way:1531883635,start:[516.307,-95.359],end:[708.307,60.537],offsets:[11,35,68,108,137,184,217]}
]
const stands=strips.flatMap(({way,start:[x,z],end:[u,v],offsets})=>{
  const length=Math.hypot(u-x,v-z)
  const dx=(u-x)/length,dz=(v-z)/length
  return offsets.map(d=>({x:x+d*dx,z:z+d*dz,dx,dz,way}))
})

export function remembrance(_w:World,c:Cell){
  return stands.filter(s=>Math.floor(s.x/size)===c.i&&Math.floor(s.z/size)===c.j)
}
