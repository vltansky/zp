import type {Point} from '../../types.ts'
import type {Barrier,Height,IslandPlan} from '../plan.ts'
import {legs,at,platforms,stairBarriers,stairLevel} from './belvederesStairs.ts'

/** Turns local x,z of a `Site.at` frame into city metres. */
export const place=([x,z]:Point,yaw:number)=>(a:number,b:number):Point=>
  [x+a*Math.cos(yaw)+b*Math.sin(yaw),z-a*Math.sin(yaw)+b*Math.cos(yaw)]
const local=([x,z]:Point,yaw:number,a:number,b:number):Point=>{
  const dx=a-x,dz=b-z
  return [dx*Math.cos(yaw)-dz*Math.sin(yaw),dx*Math.sin(yaw)+dz*Math.cos(yaw)]
}
const crest=(height:Height,[x,z]:Point,r:number)=>{
  let y=height(x,z)
  for(let i=0;i<16;i++)y=Math.max(y,height(x+r*Math.cos(i*Math.PI/8),z+r*Math.sin(i*Math.PI/8)))
  return y
}

// White belvedere, OSM way 553319359. Its outline is a square terrace joined
// to a narrow round-ended part: 12 mapped steps, then the horseshoe. Local +z
// looks at the river.
export const cliff={p:[-4187.6,1714.2] as Point,yaw:Math.atan2(-.995,.1),r:2.45,back:-2,outer:2.75,
  stair:[-7.5,-2.5] as const,steps:12,stairHalf:1.35,
  terrace:{near:-14.4,far:-7.5,half:5.7}}
export const cliffColumns:Point[]=[
  ...[-67.5,-22.5,22.5,67.5].map((a):Point=>[cliff.r*Math.sin(a*Math.PI/180),cliff.r*Math.cos(a*Math.PI/180)]),
  [cliff.r,-.75],[cliff.r,cliff.back],[-cliff.r,-.75],[-cliff.r,cliff.back],
]
export const cliffLevels=(height:Height)=>{
  const floor=crest(height,cliff.p,cliff.outer)+.9
  return {floor,terrace:floor+.9}
}
// The parapet leaves the two mapped paths off the terrace open.
const {near,far,half}=cliff.terrace
export const cliffWalls:[Point,Point][]=[
  [[-half,far],[-1.6,far]],[[1.6,far],[half,far]],
  [[half,far],[half,-11.6]],
  [[-half,far],[-half,-9.8]],
]
const cliffGuard:[Point,Point][]=[
  ...([-1,1] as const).map((s):[Point,Point]=>[[s*cliff.stairHalf,cliff.stair[0]],[s*cliff.stairHalf,cliff.stair[1]+.2]]),
  ...([-1,1] as const).map((s):[Point,Point]=>[[s*cliff.stairHalf,cliff.stair[1]+.2],[s*cliff.r,cliff.back]]),
  ...[5,4,3,2,1,0,6,7].flatMap((c,i,all):[Point,Point][]=>i?[[cliffColumns[all[i-1]],cliffColumns[c]]]:[]),
]
export const cliffRailing=cliffGuard.slice(2)

// Round belvedere of the titanium-magnesium sanatorium. The guide's mark
// (-1939,3596) is at the water; the photographs show a knoll above it.
export const ring={p:[-1923,3582] as Point,r:2.3,columns:1.85,yaw:Math.atan2(.66,-.75),bridge:6,bridgeHalf:.75}
export const ringLevel=(height:Height)=>crest(height,ring.p,ring.r)+1.6

// Steppe pavilion, OSM node 4212998993 (-2144.5,3449.3). Moved 20 m uphill,
// to the edge of the plateau in the game's smoother relief.
export const steppe={p:[-2132.5,3433.3] as Point,r:4.2,sides:8,yaw:Math.atan2(.6,-.8)}
export const steppeCorner=(i:number,r=steppe.r):Point=>{
  const a=(i-.5)*2*Math.PI/steppe.sides
  return [r*Math.sin(a),r*Math.cos(a)]
}
export const steppeLevel=(height:Height)=>crest(height,steppe.p,steppe.r+.15)+.06

export const mamay={p:[-2688,936] as Point,yaw:-.42,mound:3,rise:.95,ring:[3.55,4.9] as const,boulder:[-5.9,2.4] as Point}
export const lighthouse={p:[-2395.5,220] as Point,yaw:-1.15}
// A 100-year-old oak. The canopy survey has a 12 m crown at this point,
// 4.5 m from the guide's mark.
export const oak={p:[-801.25,2650.25] as Point,h:13.5,width:14,lean:.7}
export const pysanka={a:[-1841.4,1974.6] as Point,b:[-1819.8,1978] as Point,posts:5}

const caught=(x:number,z:number,[a,b]:Point,r:number)=>Math.abs(x-a)<r&&Math.abs(z-b)<r

function floor(x:number,z:number,height:Height){
  if(caught(x,z,cliff.p,16)){
    const [a,b]=local(cliff.p,cliff.yaw,x,z)
    if(b>=cliff.stair[1]&&(b>0?Math.hypot(a,b)<cliff.outer:Math.abs(a)<cliff.outer))return cliffLevels(height).floor
    if(b>=cliff.stair[0]&&b<cliff.stair[1]&&Math.abs(a)<cliff.stairHalf+.2){
      const {floor,terrace}=cliffLevels(height),t=(b-cliff.stair[0])/(cliff.stair[1]-cliff.stair[0])
      return terrace-Math.ceil(t*cliff.steps)/cliff.steps*(terrace-floor)
    }
    if(b>=near&&b<far&&Math.abs(a)<half)return Math.max(cliffLevels(height).terrace,height(x,z))
  }
  if(caught(x,z,ring.p,9)){
    const [a,b]=local(ring.p,ring.yaw,x,z)
    if(Math.hypot(a,b)<ring.r||b>0&&b<ring.bridge&&Math.abs(a)<ring.bridgeHalf)return Math.max(ringLevel(height),height(x,z))
  }
  if(caught(x,z,steppe.p,5)&&(x-steppe.p[0])**2+(z-steppe.p[1])**2<steppe.r**2)return steppeLevel(height)
  return stairLevel(x,z,height)
}

function barriers(line:Barrier){
  const put=(q:(a:number,b:number)=>Point,ps:[Point,Point][],r:number)=>{for(const [a,b] of ps)line(q(...a),q(...b),r)}
  put(place(cliff.p,cliff.yaw),cliffWalls,.22)
  put(place(cliff.p,cliff.yaw),cliffGuard,.13)
  const around=place(ring.p,ring.yaw),turn=(i:number):Point=>[ring.r*Math.sin(i*Math.PI/8),ring.r*Math.cos(i*Math.PI/8)]
  put(around,Array.from({length:14},(_,i):[Point,Point]=>[turn(i+1),turn(i+2)]),.12)
  put(around,[-1,1].map((s):[Point,Point]=>[[s*(ring.bridgeHalf+.1),1.9],[s*(ring.bridgeHalf+.1),ring.bridge]]),.07)
  put(place(steppe.p,steppe.yaw),Array.from({length:7},(_,i):[Point,Point]=>[steppeCorner(i+1),steppeCorner(i+2)]),.12)
  line(mamay.p,mamay.p,1.5)
  const rock=place(mamay.p,mamay.yaw)(...mamay.boulder)
  line(rock,rock,.75)
  line(lighthouse.p,lighthouse.p,1.1)
  line(oak.p,oak.p,.34)
  line(pysanka.a,pysanka.b,.2)
  stairBarriers(line)
}

export const plan:IslandPlan={
  barriers,floor,
  clear:[
    [...place(cliff.p,cliff.yaw)(0,-9),7.5],[...cliff.p,5],
    [...ring.p,6.5],[...place(ring.p,ring.yaw)(0,6),3],[...steppe.p,8],
    [...mamay.p,7.5],[...oak.p,6],
    ...Array.from({length:8},(_,i):[number,number,number]=>[
      pysanka.a[0]+(pysanka.b[0]-pysanka.a[0])*i/7,pysanka.a[1]+(pysanka.b[1]-pysanka.a[1])*i/7,1.7]),
    ...platforms.map(({p,r}):[number,number,number]=>[...p,r+1]),
    ...legs.flatMap(leg=>Array.from({length:Math.ceil(leg.feet.at(-1)!/3)},(_,i):[number,number,number]=>[...at(leg,3*i+1.5),2.8])),
  ],
  paved:[[...mamay.p,mamay.ring[1]]],
  paint(g){
    const [inner,outer]=mamay.ring
    g.beginPath();g.arc(...mamay.p,(inner+outer)/2,0,7)
    g.lineWidth=outer-inner;g.strokeStyle='#0000c6';g.stroke()
  },
}
