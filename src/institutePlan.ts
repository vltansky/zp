import type {Point} from './types.ts'

// Local metres along the portico and out into the court. The axis comes
// from the surveyed front wall, the path widths from the institute photos.
const angle=Math.atan2(48.81,35.31)
const c=Math.cos(angle),s=Math.sin(angle)
export function courtPoint(u:number,d:number):Point{
  return [-3178.315-c*u+s*d,-2441.745-s*u-c*d]
}

export const institutePaving:[number,number,number,number,number][]=[
  [...courtPoint(0,19),10.5,36,angle],
  [...courtPoint(-14.4,10.45),26,1.82,angle],
  [...courtPoint(-11,18),1.9,15.2,angle],
  [...courtPoint(-12.65,15.72),1.53,3.32,angle]
]
