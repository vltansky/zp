import {RiverBridge,type XYZ} from './bridgePlan.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import type {Point,Road} from './types.ts'

export const spillwayWay=810577360
export const eastPowerhouseId=475603736
export const forebayWay=368431594
const lockWay=368431593
const crossings=[spillwayWay,forebayWay,lockWay]
export const damWalks=new Set([797316763,797316765])

const spillwayStart=75,spillwayEnd=835,spillwayBays=47

export class DamCrossing extends RiverBridge {
  jointOverhang=0

  containsStation(s:number){
    const start=this.road.id===forebayWay?-this.jointOverhang:0
    const end=this.length+(this.road.id===spillwayWay?this.jointOverhang:0)
    return s>=start&&s<=end
  }

  override floor(x:number,z:number){
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    if(!this.containsStation(s)||side>this.profile.half)return
    return this.top(Math.min(this.length,Math.max(0,s)))+(side>this.profile.curb?.145:0)
  }

  override blocked(x:number,z:number,r:number,driving=false){
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    const {curb,half}=this.profile
    return this.containsStation(s)&&side<=half+.25+r&&side>=(driving?curb:half-.09)-r
  }
}

export function indexDamCrossings(bridges:Map<Road,Point>){
  const runs=new Map<number,DamCrossing>()
  for(const [road,ends] of bridges){
    if(!crossings.includes(road.id))continue
    const curb=road.w/2,half=curb+1.65
    runs.set(road.id,new DamCrossing({id:road.id,ways:[],first:0,span:0,count:0,centre:0,curb,half},road,ends,[]))
  }
  const spillway=runs.get(spillwayWay),forebay=runs.get(forebayWay)
  if(spillway&&forebay){
    const a=spillway.segments.at(-1)!,b=forebay.segments[0]
    // The rendered joint closes the angled gap between the two caps.
    // Extend collision support by the miter of the wider cross-section.
    const miter=Math.abs(a.u*b.v-a.v*b.u)/(1+a.u*b.u+a.v*b.v)
    spillway.jointOverhang=forebay.jointOverhang=Math.max(spillway.profile.half,forebay.profile.half)*miter
  }
  return runs
}

// The mesh and contact floor use the same triangulation where the curbs meet.
export function forebayPavement(a:DamCrossing,b:DamCrossing,side:number):[XYZ,XYZ,XYZ,XYZ]{
  return [a.pos(a.length,side*a.profile.curb,.145),b.pos(0,side*b.profile.curb,.145),
    b.pos(0,side*b.profile.half,.145),a.pos(a.length,side*a.profile.half,.145)]
}

export function spillwaySections(run:DamCrossing){
  return Array.from({length:spillwayBays+1},(_,i)=>{
    const s=spillwayStart+i*(spillwayEnd-spillwayStart)/spillwayBays
    const [x,,z]=run.pos(s,0),[u,,v]=run.pos(s,1)
    const dx=u-x,dz=v-z
    let toe=-Infinity,head=10
    for(let j=1;j<damFootprint.length;j++){
      const [a,b]=damFootprint[j-1],[c,d]=damFootprint[j]
      const lx=c-a,lz=d-b,det=dx*lz-dz*lx
      if(Math.abs(det)<1e-5)continue
      const t=((a-x)*lz-(b-z)*lx)/det
      const f=((a-x)*dz-(b-z)*dx)/det
      if(f<0||f>1)continue
      if(t<0)toe=Math.max(toe,t)
      if(t>0)head=Math.max(head,t)
    }
    head=Math.min(30,head)
    return {s,toe:Math.max(head-42,toe),head}
  })
}
