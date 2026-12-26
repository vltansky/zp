import {passages} from './platforms.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import type {Point,Elevation} from './types.ts'

const landing=2.85
export const headroom=2.84

// The axes of the two long covers meet the gallery at right angles.
// The two short ones instead continue outwards along the gallery axis.
function flight(r:MapDetail,sign:number,straight:boolean){
  const {length,depth}=r.portal!,at=frame(r)
  const origin=at(straight?-sign*length/2:0,0),angle=r.angle!+(sign<0?Math.PI:0)
  const dx=Math.cos(angle),dz=Math.sin(angle),end=straight?length:length/2
  const width=depth-.56,low=straight?1.45:landing,high=end-.4
  const point=(u:number,v=0):Point=>[origin[0]+u*dx-v*dz,origin[1]+u*dz+v*dx]
  const local=(x:number,z:number):Point=>[(x-origin[0])*dx+(z-origin[1])*dz,(z-origin[1])*dx-(x-origin[0])*dz]
  return {origin,angle,width,low,high,end,point,local,r,sign,straight}
}
export type Flight=ReturnType<typeof flight>
function subway(id:number,index:number,straight:boolean,width:number){
  const a=passages[index],b=passages[index+1]
  const flights=straight?[flight(a,1,true),flight(b,-1,true)]:
    [flight(a,1,false),flight(b,1,false),flight(a,-1,false),flight(b,-1,false)]
  const [start,finish]=flights.map(f=>f.origin)
  const angle=Math.atan2(finish[1]-start[1],finish[0]-start[0])
  const length=Math.hypot(finish[0]-start[0],finish[1]-start[1])
  const dx=Math.cos(angle),dz=Math.sin(angle)
  const point=(u:number,v=0):Point=>[start[0]+u*dx-v*dz,start[1]+u*dz+v*dx]
  return {id,flights,start,finish,angle,length,width,point,dx,dz,straight}
}
export const subways=[subway(163458165,0,false,4.68),subway(163288108,2,true,4.76)]
export type Subway=typeof subways[number]

// The gallery stays level below both pavements. Rendered steps and the
// smooth movement surface share the two runs and their resting platform.
export function profile(f:Flight,height:Elevation,base:number){
  const rise=height(...f.point(f.end))-base
  const count=Math.round(rise/.304),tread=(f.high-f.low-1.18)/(2*count)
  const pitch=rise/(2*count),span=tread*count
  const start=(k:number)=>f.low+k*(span+1.18)
  const part=(u:number,k:number)=>Math.max(0,Math.min(span,u-start(k)))
  const level=(u:number)=>base+(part(u,0)+part(u,1))*pitch/tread
  return {count,pitch,tread,span,start,level}
}
export function invert(s:Subway,height:Elevation){
  return Math.min(height(...s.start),height(...s.finish),height(...s.point(s.length/2)))-3.58
}

export function mouthAt(x:number,z:number){
  if(x<1140||x>1610||z<376||z>780)return
  for(const s of subways)for(const f of s.flights){
    const [u,v]=f.local(x,z)
    if(u>f.end-.23&&u<f.end+.46&&Math.abs(v)<f.width/2-.52)return s
  }
}

// Treads covered per second on foot. A runner takes the flight two at a time.
export const stairPace={walk:4.7,run:9.8}
export const stairSkip=(speed:number,tread:number)=>speed>tread*6.8?2:1

export class Walkway{
  readonly floor:number
  readonly stairs
  readonly plan:Subway
  constructor(plan:Subway,height:Elevation){
    this.plan=plan
    this.floor=invert(plan,height)
    this.stairs=plan.flights.map(f=>({...f,...profile(f,height,this.floor)}))
  }
  // Only a mouth allows changing layers. Ignore surface-only cars and
  // railings in the bore, even when their tile streams out and back in.
  sample(x:number,z:number,r=.32){
    const {dx,dz,start,length,width,straight}=this.plan
    const u=(x-start[0])*dx+(z-start[1])*dz,v=(z-start[1])*dx-(x-start[0])*dz
    for(const f of this.stairs){
      const [a,b]=f.local(x,z)
      if(a<-.12||a>=f.end+.42||Math.abs(b)>f.width/2-r-.2)continue
      return {y:f.level(a),top:a>f.end-.22,covered:a<(f.straight?f.low:f.low+1.49)}
    }
    if(u>=-.16&&u<=length+.16&&Math.abs(v)<=width/2-r-.06){
      if(straight&&((u<.24&&Math.abs(v)>this.stairs[0].width/2-r-.2)||
        (u>length-.24&&Math.abs(v)>this.stairs[1].width/2-r-.2)))return
      return {y:this.floor,top:false,covered:true}
    }
  }
  run(x:number,z:number){
    for(const f of this.stairs){
      const [a,b]=f.local(x,z)
      if(a<0||Math.abs(b)>f.width/2)continue
      for(const k of [0,1]){
        const start=f.start(k),u=a-start
        if(u<-.49||u>f.span+.49)continue
        return {f,u,start}
      }
    }
  }
  exit(x:number,z:number){
    return this.stairs.some(f=>{
      const [a,b]=f.local(x,z)
      return a>=f.end+.42&&a<f.end+4&&Math.abs(b)<f.width/2-.2
    })
  }
}
