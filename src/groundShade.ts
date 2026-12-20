import type {Building,Elevation} from './types.ts'
import {estimatedFloors} from './residential.ts'
import {profiles} from './profiles.ts'
import {massing} from './massing.ts'
import {isSchool} from './schoolSites.ts'
import {institutions} from './institutionPlan.ts'

// One metre of texture padding and one more for texture filtering. A building
// outside the physics page can still shade the last visible pavement texel.
const reach=7
export const casterMargin=reach+2

function tall(b:Building){
  // Same precedence as buildingStyle: schools and institutions ignore a neighbour guess.
  const guess=isSchool(b)||institutions.get(b)?undefined:b.guess
  const mass=profiles.has(b.id)||guess!=null?undefined:massing(b)
  if(mass)return mass.levels*mass.rise>=8
  const levels=profiles.get(b.id)?.[0]??b.levels??estimatedFloors(b)??guess
  if(levels!=null)return levels>=3
  if(b.height!=null)return b.height>=8
  return b.type==='apartments'
}

// RGB already identifies surface materials. Destination-out reduces only
// coverage in straight-alpha space, leaving the shader's RGB lookup intact.
// One union stroke per band prevents dark knots at shared building vertices.
export function imprint(g:CanvasRenderingContext2D,buildings:Building[],lod:number){
  if(!buildings.length)return
  g.save()
  g.globalCompositeOperation='destination-out'
  g.lineJoin='round'
  g.setLineDash([])
  g.strokeStyle='#000'
  const rings=buildings.map(b=>({p:b.p,high:tall(b)}))
  for(const broad of [true,false]){
    g.beginPath()
    for(const {p,high} of rings){
      if(broad&&!high)continue
      g.moveTo(...p[0])
      for(let k=1;k<p.length;k++)g.lineTo(...p[k])
      g.closePath()
    }
    const n=lod===0?10:lod===1?6:3
    for(let k=0;k<n;k++){
      const t=(k+.5)/n
      const radius=broad?reach*t:2.8*t*t+.095
      g.lineWidth=radius*2
      g.globalAlpha=1-Math.exp(-(broad?.32:.51)/n)
      g.stroke()
    }
  }
  g.restore()
}

// The contact quad is rotated around Y, with its texture V pointing north.
// Shear the existing instance so its footprint stays the same in plan view.
export function slope(height:Elevation,x:number,z:number,a:number,w:number,d:number){
  const c=Math.cos(a)*.5,s=Math.sin(a)*.5
  const dx=height(x+w*c,z-w*s)-height(x-w*c,z+w*s)
  const dz=height(x-d*s,z-d*c)-height(x+d*s,z+d*c)
  return [dx,dz] as const
}
