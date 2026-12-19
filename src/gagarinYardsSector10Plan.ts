import {size} from './grid.ts'
import type {Point} from './types.ts'
import type {LowCover} from './treeSurvey.ts'

// Esri 2009 and the colour imagery show the fork of bare ground around
// this vegetated patch. Its exact edge and surface composition are inferred.
export const court179:Point[][]=[
  [[-546.8,-926.4],[-543.6,-923.5],[-540.6,-916.5],[-536.9,-912.6],
    [-528.1,-905.3],[-526.6,-901.3],[-532.3,-895.1],[-538.5,-896.1],
    [-541.8,-895.2],[-542.3,-892.1],[-546.8,-895.8],[-550.8,-899.5],
    [-554.7,-901.7],[-558,-905.9],[-555.7,-909.7],[-551.3,-912.2],
    [-547.1,-914.6],[-545.5,-918.7]],
  [[-548.3,-905.7],[-546.2,-908.2],[-543,-908.3],[-540.6,-907],
    [-540.4,-904.2],[-543,-900.2],[-545.7,-898.8],[-549.3,-900.9]]
]

// The crown clusters are visible from above. Heights below are estimates
// and use the ordinary low-cover renderer without adding tree trunks.
export const court179Shrubs:LowCover[]=[
  [-543.2,-907.1,14,17],
  [-546,-902.5,11,15]
]

export const metalurhiv22=163559983
export const metalurhiv22Door:Point=[-576.21375,-855.33875]
const corner:Point=[-569.37,-863.86]
const length=Math.hypot(54.75,68.17),u=-54.75/length,v=68.17/length
const at=(along:number,out:number):Point=>[corner[0]+along*u-out*v,corner[1]+along*v+out*u]

// The first two openings, the return and the first two downspouts are
// visible in the oblique October 2014 photograph. Dimensions are fitted
// from the north corner and the existing first doorway.
export const metalurhiv22PhotoSpan=8.85
export const metalurhiv22Windows=[
  {along:1.86,sill:.91,width:1.23,height:1.62},
  {along:5.74,sill:.94,width:1.17,height:1.61}
]
export const metalurhiv22Downspouts=[3.77,13.66]

// The photo sees trunks on the far side of the lane, and the archive
// underlay shows crowns along that edge. Stem centres are estimated.
const farTrees=[
  {p:at(23,16.2),height:12.7,width:7.4},
  {p:at(43,17.3),height:14.3,width:9.15}
]
export function metalurhiv22FarTrees({i,j}:{i:number;j:number}){
  if(i!==-5||j!==-7)return []
  return farTrees
}

// Follow the paved apron shown in the dated courtyard photo. The far end
// recedes under trees, so soften it before the unseen part of the yard.
const apronStart=-.55,apronLength=43,apronWidth=8
const apron=[at(apronStart,0),at(apronLength,0),at(apronLength,apronWidth),at(apronStart,apronWidth)]
export function metalurhiv22Apron(x:number,z:number){
  const dx=x-corner[0],dz=z-corner[1],along=dx*u+dz*v,out=dz*u-dx*v
  return along>=apronStart&&along<=apronLength&&out>=0&&out<=apronWidth
}

// Three tyres in the photo, two whitewashed and one reddish. Offsets from
// the existing first entrance are estimates, kept clear of its walking axis.
export const metalurhiv22Beds=[
  {p:at(length/8-4.25,3.42),r:.45,paint:0x9c6860},
  {p:at(length/8-1.76,3.15),r:.49,paint:0xb9b7aa},
  {p:at(length/8+3.16,2.96),r:.40,paint:0xb4b3a7}
]

function trace(g:CanvasRenderingContext2D,p:Point[]){
  g.moveTo(...p[0])
  for(let i=1;i<p.length;i++)g.lineTo(...p[i])
  g.closePath()
}

export function paintGagarinSector10(g:CanvasRenderingContext2D,x:number,z:number){
  // Paint into the normal terrain pass before asphalt lanes, with a gutter
  // on all overlapping pages so the surface persists between LODs.
  if(x> -522||x+size< -611||z> -823||z+size< -931)return
  g.save()
  g.lineJoin='round'
  g.beginPath()
  for(const p of court179)trace(g,p)
  g.fillStyle='#300000e6';g.fill('evenodd')
  g.strokeStyle='#4a000045';g.lineWidth=1.5;g.stroke()
  g.beginPath();trace(g,apron)
  const [a,b]=at(39,0),[c,d]=at(apronLength,0)
  const fade=g.createLinearGradient(a,b,c,d)
  fade.addColorStop(0,'#00d01b');fade.addColorStop(1,'#00d01b00')
  g.fillStyle=fade;g.fill()
  g.restore()
}
