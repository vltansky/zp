import {terrainStep,terrainY} from './lawnField.ts'
import type {Matrix4,Vector2} from 'three'
import type {Elevation} from './types.ts'

// Probe in world axes so turning in place doesn't change the support plane.
// A probe off a deck can hit a different floor. Reject that discontinuity
// independently so the grade along the deck still works.
export function walkGrade(out:Vector2,root:Matrix4,ground:Elevation,height:Elevation){
  const m=root.elements,x=m[12],z=m[14]
  // Streets are painted on triangles, while collision follows the smooth
  // elevation field. Keep authored level overrides such as bridge decks.
  function surface(a:number,b:number){
    const level=ground(a,b)
    if(level!==height(a,b))return level
    const i=Math.floor(a/terrainStep)*terrainStep,j=Math.floor(b/terrainStep)*terrainStep
    return terrainY(a-i,b-j,1,k=>height(i+k%2*terrainStep,j+(k>>1)*terrainStep))
  }
  const y=surface(x,z)
  m[13]=y
  const radius=.32
  function slope(a:number,b:number){
    const bend=Math.abs(a+b-2*y)
    return (b-a)/(2*radius)*Math.max(0,Math.min(1,(.08-bend)/.06))
  }
  const dx=slope(surface(x-radius,z),surface(x+radius,z))
  const dz=slope(surface(x,z-radius),surface(x,z+radius))
  // Bound the rise over one planted step to about 12 cm. Limiting the
  // whole vector preserves the downhill direction on steep cross-slopes.
  const scale=1/(m[5]*Math.max(1,Math.hypot(dx,dz)/.35))
  return out.set((dx*m[0]+dz*m[2])*scale,(dx*m[8]+dz*m[10])*scale)
}
