import type {Elevation,Point} from './types.ts'

// Midpoints and tangents of way 52501583 edge 13 and 60908465 edge 1.
// The approach tests recompute both from city.json to catch footprint changes.
const hall={x:525.88,z:-160.695,angle:.675973336,span:16,rise:.73,steps:5}
const cinema={x:1729.225,z:893.295,angle:-2.459338368,span:32,rise:.72,steps:4}
function approach(x:number,z:number){
  if(Math.abs(x-hall.x)<36&&Math.abs(z-hall.z)<36)return hall
  if(Math.abs(x-cinema.x)<33&&Math.abs(z-cinema.z)<33)return cinema
}
export function forecourt(x:number,z:number,confirmedRow=false){
  const f=approach(x,z)
  if(!f)return false
  const a=Math.cos(f.angle),b=Math.sin(f.angle),dx=x-f.x,dz=z-f.z
  const u=dx*a+dz*b,d=dz*a-dx*b
  // The city hall steps end before the kerbside row seen in September
  // 2015. Preserve the central opening, including the path to the portico.
  if(confirmedRow&&f===hall&&d>20&&Math.abs(u)>7)return false
  return d>=-1&&d<=(f===hall?25:11.5)&&Math.abs(u)<(f===hall?16:20)
}

export function stairGrade(x:number,z:number,base:number,height:Elevation){
  const f=approach(x,z)
  if(!f)return base
  const a=Math.cos(f.angle),b=Math.sin(f.angle),dx=x-f.x,dz=z-f.z
  const side=Math.abs(dx*a+dz*b),d=dz*a-dx*b
  if(d<0||d>2.91||side>f.span/2+.24)return base
  // Smooth the eye path over the treads and blend at the two exposed ends.
  const rise=Math.min(1,(2.91-d)/(.41*f.steps))
  const edge=Math.min(1,(f.span/2+.24-side)/.46)
  return base+(height(f.x,f.z)+f.rise-base)*rise*edge
}

// Local metres along and out from the centre of the portico, looking at the doors.
export const hallPlinth={centre:10.62,halfSpan:2.54,depth:3.6,radius:.55,poleOffset:1.75}
export function hallBeds(line:(p:Point,q:Point,r:number)=>void){
  const a=Math.cos(hall.angle),b=Math.sin(hall.angle)
  const point=(u:number,d:number):Point=>[hall.x+u*a-d*b,hall.z+u*b+d*a]
  const {centre,halfSpan,depth,radius}=hallPlinth
  line(point(centre-halfSpan+radius,depth),point(centre+halfSpan-radius,depth),radius)
  for(const side of [-1,1]){
    const x=side*11.03
    for(const d of [6.54,7.16,7.78])line(point(x-1.84,d),point(x+1.84,d),.41)
  }
}

// The photo resolves the colonnade, but not each window behind it.
// Estimate axial openings between supports, with the centre above the door.
export function portico(length:number){
  const step=(length-2.6)/5
  const columns=Array.from({length:6},(_,i)=>1.3+i*step)
  const windows=columns.slice(1).map(x=>x-step/2)
  return {columns,windows,doors:windows.slice(1,4)}
}

// The only projecting courtyard end of the cinema wide enough for the
// reported 19 m painting. Match the map endpoints even if the ring rotates.
export function loveWall(a:Point,b:Point){
  const left=(p:Point)=>Math.hypot(p[0]-1686.12,p[1]-931.4)<.05
  const right=(p:Point)=>Math.hypot(p[0]-1702.19,p[1]-944.46)<.05
  return left(a)&&right(b)||right(a)&&left(b)
}
