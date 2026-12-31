// Where a kerbside trunk may stand, and how tall its crown was in 2016.
// Shared by avenuePlan.ts and streetPlan.ts.
import {onMetalurhivBed} from '../src/places/terrain/metalurhivCut.ts'
import {distance,nearest,inArea,isDrive,type World} from '../src/geography.ts'
import {inCrossing} from '../src/crossings.ts'
import {onPoliakSpan} from '../src/poliakSpan.ts'
import {Species} from '../src/treeSurvey.ts'
import type {Point} from '../src/types.ts'

const hard=new Set(['parking','platform','pitch','playground','water','sand'])
export const trunkGround=(world:World)=>(p:Point)=>{
  const [x,z]=p,c=world.near(x,z)
  if(onMetalurhivBed(world,x,z)||world.wall(x,z,.9)||world.wet(x,z)||onPoliakSpan(x,z))return false
  if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+(isDrive(e.r)?.86:e.r.footway==='crossing'?1:-.4)))return false
  if(c.crossings.some(o=>inCrossing(o,x,z,1.8))||c.walks.some(d=>d.to&&distance(p,nearest(x,z,d.p,d.to))<1.5))return false
  if(c.covers.some(d=>distance(p,d.p[0])<(d.kind==='bus_stop'?4.5:d.kind==='signal'?2.5:1.6)))return false
  if(c.edges.some(e=>e.wires?.some(s=>s.poles.some(t=>Math.hypot(t.x-x,t.z-z)<1.2))))return false
  if(c.areas.some(a=>hard.has(a.type)&&inArea(x,z,a)))return false
  return !world.city.places.some(t=>distance(p,nearest(x,z,t.p,t.target))<2)
}
const bin=(v:number)=>Math.floor(v*2)/2+.25
export const halfMetre=(x:number,z:number):Point=>[bin(x),bin(z)]
// A trunk may stand up to 2.6 m from the summit of its crown.
export const trunkSteps:Point[]=[[0,0]]
for(const r of [.7,1.4,2,2.6])for(let i=0;i<12;i++)trunkSteps.push([r*Math.cos(i*Math.PI/6),r*Math.sin(i*Math.PI/6)])
// The raster agrees with the 2016 street views from about 10 m up and
// flattens lower crowns: 21 broadleaf trees read as 3 to 9 m measured 7 to
// 12 m there. The line stays a little under those readings.
export const grown=(h:number)=>Math.max(h,Math.round(6+.45*h))
export const spread=(species:number,h:number)=>Math.max(3,Math.min(8,Math.round(
  h*(species===Species.poplar?.24:species===Species.fir?.46:species===Species.chestnut?.75:.66))))
