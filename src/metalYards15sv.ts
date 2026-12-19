import type {City,Point,Road} from './types.ts'
import type {LowCover} from './treeSurvey.ts'

// The August 2017 and March 2020 images anchor the exposed parts of both
// tracks. Fit their grass-covered joins to the existing service lines.
// The 210-A track ends in the gap between the estimated tower and roundabout.
const links:{anchor:number;road:Road}[]=[
  {anchor:113282483,road:{id:-1296167632,type:'path',surface:'ground',w:1.2,
    p:[[445.2,-352.57],[448.7,-348.4],[453.65,-343.7],[461.35,-340.05]]}},
  {anchor:90815149,road:{id:-680080215,type:'path',surface:'ground',w:1.42,
    p:[[373.63,-335.92],[366.7,-340.95],[361.3,-346.6],[358.75,-352.8],[360.1,-357.3]]}}
]

export function addMetalYards15sv(city:City){
  const paths=links.filter(({anchor,road})=>
    city.roads.some(r=>r.id===anchor)&&!city.roads.some(r=>r.id===road.id))
  return paths.length?{...city,roads:[...city.roads,...paths.map(({road})=>road)]}:city
}

// Two bare areas persist between 50-A and the utility wing in the 2013,
// 2017 and 2020 sources. Trace the ground colour, keeping diffuse edges
// where the earlier imagery only shows gaps in the canopy.
const clearings:Point[][]=[
  [[358.5,-362.4],[366.6,-367.1],[374.2,-364.1],[380.0,-355.6],
    [375.7,-351.3],[368.2,-348.9],[361.5,-352.2]],
  [[376.8,-383.5],[383.7,-387.1],[391.7,-383.7],[401.5,-375.3],
    [401.1,-370.1],[397.4,-365.8],[390.2,-367.6],[382.7,-373.9]]
]

export function paintMetalYards15sv(g:CanvasRenderingContext2D,x:number,z:number,size:number){
  if(x>406||x+size<353||z>-343||z+size<-391)return
  g.save()
  g.lineJoin='round'
  for(const p of clearings){
    g.beginPath()
    g.moveTo(...p[0])
    for(const v of p.slice(1))g.lineTo(...v)
    g.closePath()
    g.fillStyle='#460000b9';g.fill()
    g.lineWidth=2.7;g.strokeStyle='#39000040';g.stroke()
    g.lineWidth=1.3;g.strokeStyle='#42000055';g.stroke()
  }
  // The pale ring is visible before and after the game's era. Its purpose
  // and height are unverified, so keep it flush with the walkable surface.
  g.beginPath()
  g.ellipse(389,-361.5,2.22,1.98,-.24,0,2*Math.PI)
  g.ellipse(389,-361.5,.91,.79,-.24,0,2*Math.PI)
  g.fillStyle='#0013c6';g.fill('evenodd')
  g.restore()
}


// The bare courts remain separate in the July 2013 and August 2017 images.
// A 2021 inventory identifies existing lilac as a divider. The individual
// shoots, sizes and offsets within the visible gap are estimated.
const courtDivider:LowCover[]=[
  [381.4,-364.3,15,19],
  [383.5,-366.2,24,31],
  [385.5,-367.1,20,25],
]

export function metalYards15svDivider({i,j}:{i:number;j:number}){
  if(j!==-3)return []
  if(i===2)return courtDivider.slice(0,2)
  return i===3?courtDivider.slice(2):[]
}

// Both summer canopy and the later leaf-off shadow place a stem east of the
// 2011 play site. The stem offset, crown dimensions and species are estimates.
export const metalYards15svShade={p:[478.8,-329.1] as Point,height:12.7,diameter:8.1}

export const metalYards15svBuilding=117691343
