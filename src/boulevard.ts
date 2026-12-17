import type {Area,Point} from './types.ts'

export const clockAngle=-.684
const c=Math.cos(clockAngle),s=Math.sin(clockAngle)

// Distances from the clock. The two footways flank the basins and then
// narrow beside the mapped parking strip. Widths between them are inferred.
export function alongBoulevard(u:number,v:number):Point{
  return [474.32+u*c+v*s,-111.44-u*s+v*c]
}
export const promenade:Point[]=[
  [-8.6,10],[9.2,10],[9.2,77],[5.3,83],[4.1,174],[-7,174],[-7.6,83],[-9.3,77],[-9.3,58],[-8.6,55]
].map(([u,v])=>alongBoulevard(u,v))

// Beyond the pools the central alley is one paved walk spanning both mapped
// footways (u ≈ -6.9 and +2.8…4.3), lit along its edges. Width from the 2026
// Commons view; the paving in 2015-2016 is not documented. See docs/west.md.
export const farAlley:Point[]=[
  [-7.9,200],[5.6,200],[5.6,640],[-7.9,640]
].map(([u,v])=>alongBoulevard(u,v))

export function basinKind(a:Area){
  if(a.type!=='water')return
  const [x,z]=a.p[0]
  if(x<360||x>470||z>30||z< -102)return
  if(a.p.length===8)return 'hearts'
  const [u,v]=a.p[1]
  return Math.hypot(x-u,z-v)<5&&Math.abs(v-z)<.5?'jet':'cascade'
}

// Use the same position as the hand-authored globe lights around the pools.
// Their flower baskets extend beyond the thin pole.
export function boulevardLights([x,z]:Point){
  const lights:Point[]=[]
  for(let j=0;j<8;j++)for(const side of [-1,1]){
    const u=side*9.8,v=j*19+7
    lights.push([x+u*c+v*s,z-u*s+v*c])
  }
  return lights
}

// One layout for planting and seat clearance. The two diamond-shaped
// pools need extra room beyond their corners.
export const promenadeBeds=[-5.23,2.68].flatMap(u=>
  [93,102,123,138,153].map(v=>alongBoulevard(u,v)))
