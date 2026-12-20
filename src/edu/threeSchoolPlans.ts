import type {Point} from '../types.ts'

export const alefWing=164367178,school71=164367166,campus71='w164367164'
export const alefStair={edge:3,center:.24,width:2.06,landing:1.56,count:4,rise:0,flare:0}
export const stair71={edge:6,center:.12,width:2.86,landing:1.18,count:3,rise:0,flare:0}

// The boulevard boundary runs right to left. Positive depth is into the
// grounds. Gate posts, collision lines and asphalt use this same axis.
const length=Math.hypot(73.58,92.3),u=-73.58/length,v=92.3/length
export const gate71:Point=[1130.2229718747876,816.4058480015914]
export function yard71(s:number,d:number):Point{
  return [gate71[0]+u*s-v*d,gate71[1]+v*s+u*d]
}
export const gatePosts71=[-3.35,-1.45,1.45,3.35]
export const gateOpening71=3.35
export const apron71:Point[]=[
  yard71(-4,-.3),yard71(4,-.3),yard71(6,7.9),yard71(28,8.3),
  yard71(28,14.7),yard71(22,14.7),yard71(22,11.8),yard71(-6,11.8)
]
// The pale open court and the neck to the back of the main building
// are visible on the aerial. Its tree-covered ends are interpolated.
export const court71:Point[]=[
  [1012,776],[1023,757],[1059,710],[1076,718],[1075,743],[1087,764],
  [1096,783],[1085,796],[1074,777],[1061,767],[1037,793]
]
