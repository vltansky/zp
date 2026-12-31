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

// Continue the two rows to the aviators. The pitch is estimated. Small
// offsets keep the cross paths, benches and planted verges clear.
// The light atlas and street geometry must agree even across cell seams.
const rows:[number,number[]][]=[
  [-8.4, [160,180,202,220,240,260,280,299,320,340,360,383,400,420,440,460,480,500,520,540,560,580,600,619,638,660,680,700,716]],
  [6.1, [160,180,198,220,240,260,280,300,320,340,360,382,400,420,440,460,480,502,520,540,561,580,599,619,640,660]],
  // The monument is offset from the axis. Flare the last stretch to
  // preserve the forward view of the aircraft between the two rows.
  [11,[680,700,716]]
]
export const alleyStandards=rows.flatMap(([u,row])=>row.map(v=>alongBoulevard(u,v)))

// One layout for planting and seat clearance. The two diamond-shaped
// pools need extra room beyond their corners.
export const promenadeBeds=[-5.23,2.68].flatMap(u=>
  [93,102,123,138,153].map(v=>alongBoulevard(u,v)))

// The long blue-lined pools have a row of nozzles. Square pools retain
// the stone sculptures. Use the long axis even if the map ring is reversed.
export function poolJets(a:Area):Point[]{
  if(basinKind(a)!=='cascade'||a.p.length!==4)return []
  const [p,q,,r]=a.p
  const len=(v:Point)=>Math.hypot(v[0]-p[0],v[1]-p[1])
  const end=len(q)>len(r)?q:r
  if(len(end)<8)return []
  const x=(a.p[0][0]+a.p[2][0])/2,z=(a.p[0][1]+a.p[2][1])/2
  return [-.28,0,.28].map(t=>[x+t*(end[0]-p[0]),z+t*(end[1]-p[1])])
}
