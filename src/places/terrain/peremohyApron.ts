import {terrainStep,terrainY} from '../../lawnField.ts'
import type {City,Elevation} from '../../types.ts'

const west=3036,north=1280,east=3100,south=1404
const ramp=(v:number)=>v<=0?0:v>=1?1:v*v*(3-2*v)

// The 25 m DEM carries the slope east of the fuel station right through
// the pumps. Blend a shallow apron into the slope, leaving the avenue and
// neighbouring buildings on the original surface. docs/places/peremohy-fuel.md
export function peremohyGrade(city:City,base:Elevation):Elevation{
  if(!city.details?.some(d=>d.id==='fuel/354789836'))return ()=>0
  const cols=(east-west)/terrainStep,rows=(south-north)/terrainStep
  const lifts=new Float32Array((cols+1)*(rows+1)),at=(i:number)=>lifts[i]
  const pavement=base(west,1336)
  for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
    const x=west+i*terrainStep,z=north+j*terrainStep
    const pad=pavement-.026*(x-west)-.034*(z-1336)
    const entry=north+24*ramp((x-3056)/18)
    const toe=1372+Math.max(0,Math.min(32,x-3048))
    const weight=ramp((east-x)/24)*ramp((z-entry)/28)*ramp((toe-z)/40)
    lifts[j*(cols+1)+i]=Math.max(0,pad-base(x,z))*weight
  }
  return (x,z)=>x<=west||x>=east||z<=north||z>=south?0:terrainY(x-west,z-north,cols,at)
}
