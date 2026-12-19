import type {detailFrame} from './detailPlay.ts'
import type {Batches} from './masonry.ts'
import type {Point} from './types.ts'

export const ecoServiceRoof=414152309
export const ecoBoom='osm/n3881938165'
export const ecoBoomPost=2.48

// Trace the visible strip in both archival images. The crown cover on the
// inner edge leaves its exact outline and surface material uncertain.
export const forumRearPaving:Point[]=[
  [2429.4,1336.5],[2431.4,1331.5],[2441.1,1335.8],[2464,1351.6],
  [2480.7,1363.2],[2476.8,1373.7],[2476.7,1382],[2472.1,1387.1],
  [2466.8,1373.7],[2460.3,1362.8],[2447.9,1351.2],[2438.4,1342.8]
]

export function drawEcoServiceRoof({plain}:Batches,ring:Point[],ground:number,bottom:number,height:number){
  // The mapped 2 m fall runs toward the northeast eave. Use the same
  // low silhouette at every LOD so it never turns back into a house.
  const downslope=ring.map(([x,z])=>x*.60-z*.80)
  const low=Math.min(...downslope),span=Math.max(...downslope)-low
  const top=downslope.map(d=>ground+height-2*(d-low)/span)
  for(const [i,[x,z]] of ring.entries())plain.vertex(x,top[i],z,0x7f8382,0,0)
  plain.quad()
  for(const [i,[x,z]] of ring.entries()){
    const j=(i+1)%ring.length,[u,v]=ring[j]
    plain.vertex(x,bottom,z,0x97968e,0,0)
    plain.vertex(u,bottom,v,0x97968e,0,0)
    plain.vertex(u,top[j],v,0x97968e,0,0)
    plain.vertex(x,top[i],z,0x97968e,0,0)
    plain.quad()
  }
}

export function drawEcoBoom({block,rod,ground}:ReturnType<typeof detailFrame>,lod:number){
  const u=ecoBoomPost,y=ground(u,0)
  const arm=(t:number):[number,number,number]=>[u-.35*t,y+.91+3.95*t,0]
  block([u,y+.47,0],.31,.94,.28,0x676862)
  rod(arm(0),arm(1),.072,0xc5c1b3,.095)
  if(lod===0){
    for(const t of [.13,.36,.59,.82])rod(arm(t),arm(t+.085),.079,0x9b493b,.103)
  }
}
