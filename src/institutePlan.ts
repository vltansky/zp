import type {Point} from './types.ts'

export const instituteId=475839945
export const instituteStair={edge:4,center:.5,width:16.4,landing:2.56,count:4,rise:.62}
export const instituteColumns=[-6.52,-4.83,-3.14,3.14,4.83,6.52]
export const instituteColumnDepth=1.83
export const instituteRail={start:-38,end:-10.3,depth:-7.91}

// Use the southeast projection as the common basis for steps, paths and
// planting. The southwest wing is recessed 9.36 m behind this wall.
const angle=Math.atan2(-10.2,14.19)
const c=Math.cos(angle),s=Math.sin(angle)
export function courtPoint(u:number,d:number):Point{
  return [-3167.755+c*u-s*d,-2412.24+s*u+c*d]
}

export const institutePaving:[number,number,number,number,number][]=[
  [...courtPoint(0,14.15),6.6,21.1,angle],
  [...courtPoint(-14.7,5.55),28.3,1.86,angle],
  [...courtPoint(-11,12.15),1.9,13.2,angle],
  [...courtPoint(-12.65,15.72),1.53,3.32,angle],
  [...courtPoint(-23.5,-4.4),31.2,1.78,angle],
  [...courtPoint(-27,1),1.83,9.2,angle],
]

export const instituteTrees:[number,number,number,number,number?][]=[
  [...courtPoint(-16,15),9,1],
  [...courtPoint(-16.8,8.6),12,1],
  [...courtPoint(-7.8,11.5),8.8,1],
  [...courtPoint(-7.9,8.05),6.9,2,1.45],
  [...courtPoint(4.8,7.45),12.7,1,3.17],
]
