import {inside,nearest} from './geography.ts'
import type {Building,Point} from './types.ts'

// Gallery geometry and collision share the street edge and pier widths.
export const aprilGallery={start:[185.16,-429.39] as Point,end:[185.97,-417.3] as Point,width:1.46,depth:7.08}
export type Tower={number:'214'|'171А';foot:[Point,Point,Point,Point];center:Point;storeys:8}

// In this extract the northern tower is a separate way. The southern one is
// the first bay of 171. Project its hidden corner onto the actual back wall.
export function avenueTower({id,p}:Building):Tower|undefined {
  if(id!==312042971&&id!==92417267)return
  const [a,b,c]=p
  const last=id===312042971?p[3]:nearest(a[0]+c[0]-b[0],a[1]+c[1]-b[1],a,p[14])
  const foot:Tower['foot']=[a,b,c,last]
  const x=foot.reduce((v,[u])=>v+u/4,0),z=foot.reduce((v,[,u])=>v+u/4,0)
  return {number:id===312042971?'214':'171А',foot,center:[x,z],storeys:8}
}

// Approximate square and planter outlines from the municipal M2000 plan.
// The surface painter stamps streets afterwards, preserving the mapped kerbs.
// The 2012 camera fit places the near basin 94 m away. At 23.76° and
// 900 px high, its roughly 205 px rim suggests an outer diameter near 9 m.
export const basinRadius=4.42
export const plaza:Point[][]=[
  // Overlap the covered path at the mouth of the arch. The former
  // diagonal left a wedge of lawn between the paving and the 173 wall.
  [[61,-396],[98,-448],[170,-391],[167,-379],[151,-366],[146,-366],[68,-402]],
  [[102,-473],[134,-509],[143,-504],[195,-429],[186,-414],[168,-416]]
]
// West apron around 173A, including the low triangular lawn on the plan.
export const westApron:Point[]=[[2,-458],[26,-497],[90,-451],[65,-425],[33,-431],[2,-447]]
export const beds:Point[][]=[
  [[18,-462],[31,-489],[46,-458],[49,-446],[19,-459]],
  [[38,-484],[60,-470],[51,-460]],
  [[54,-451],[63,-462],[75,-455],[74,-447],[65,-440],[58,-443]],
  [[72,-413],[76,-418],[147,-388],[145,-382]],
  [[136,-490],[140,-494],[181,-437],[177,-433]]
]
export const plantings:[number,number,number][]=[
  [81,-412.2,4.4],[91,-408,6.1],[104,-402.6,5.2],[113,-398.9,4.1],
  [119,-396.4,5.2],[126,-393.5,5.9],[138,-388.6,5.2],
  [140,-489,4.6],[144,-483.5,5.6],[149,-476.7,4.9],[155,-468.4,4.6],
  [162,-458.9,4.8],[170,-447.8,4.3],[176,-439.3,4.5]
]
export function pavedAtPoliak(x:number,z:number){
  return x>0&&x<196&&z< -363&&z> -510&&(inside(x,z,westApron)||plaza.some(p=>inside(x,z,p)))
}

// Archive record 1848 fixes the old kiosk on the plaza approach. The shell
// runs along the street, with the service window facing the footway.
export const aprilKiosk={center:[14.23,-336.79] as Point,along:[-.611,.792] as Point,width:3.2,depth:2.5}
export function aprilKioskPoint(along:number,out:number):Point{
  const {center:[x,z],along:[u,v]}=aprilKiosk
  return [x+u*along-v*out,z+v*along+u*out]
}

// A short paved spur links the inferred serving side with the street footway.
export const aprilKioskApron:Point[]=[
  aprilKioskPoint(-2.08,-1.5),aprilKioskPoint(2.08,-1.5),
  aprilKioskPoint(2.08,3.42),aprilKioskPoint(.99,3.42),aprilKioskPoint(.99,7.8),
  aprilKioskPoint(-.94,7.8),aprilKioskPoint(-.94,3.42),aprilKioskPoint(-2.08,3.42)
]
// Clear days retain contrast across the open square. The smooth transition
// extends beyond the bridge so a page load or a corner never changes the haze.
export function aprilHaze(x:number,z:number){
  const t=Math.max(0,Math.min(1,(Math.hypot(x-86,z+460)-123)/146))
  // Keep the cross street at city hall visible down Sobornyi. Fade to
  // normal streaming haze before reaching the courtyards on Pravdy.
  const [u,v]=nearest(x,z,[86,-460],[613,-35])
  const s=Math.max(0,Math.min(1,(Math.hypot(x-u,z-v)-54)/124))
  return Math.min(.52+.48*t*t*(3-2*t),.69+.31*s*s*(3-2*s))
}

export interface TheatreSection {top:number;gables:number[];end:boolean;portico:boolean}
export function theatreSection({id,p}:Building,at:number,height:(x:number,z:number)=>number):TheatreSection|undefined {
  if(id!==680080215||at>1&&at<12)return
  const [x,z]=p[at],other=p[(at+p.length-1)%p.length]
  const length=Math.hypot(x-other[0],z-other[1])
  const end=at===1,portico=at===14
  // The frontage drops almost seven metres along the avenue. Hold the
  // uphill roof above the corner pavement, then step down at each setback.
  const top=height(...p[0])+19.02-(at>1?2.41:0)
  const gables=at===0||at===12?[.22,.5,.78].map(t=>length*t):[]
  return {top,gables,end,portico}
}
