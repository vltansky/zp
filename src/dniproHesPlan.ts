import {RiverBridge,joinHydroDeck,type XYZ} from './bridgePlan.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import type {Elevation,Point,Road} from './types.ts'

export const spillwayWay=810577360
export const eastPowerhouseId=475603736
export const forebayWay=368431594
export const lockWay=368431593
const crossings=[spillwayWay,forebayWay,lockWay]
export const damWalks=new Set([797316763,797316765])

const spillwayStart=75,spillwayEnd=835,spillwayBays=47

export const damWalkRise=.145
export const damRailInset=.09
export const damMastInset=.27
const mastStart=14,mastStep=31
// July 2014 repaint (ZaBor og14603-og14609): the outer parapet alternates
// yellow and blue, switching at each lamp mast. Section length past one span is
// not measured; 2015-2016 survival is unconfirmed (docs/places/dniprohes.md).
export const damFenceYellow=0xf0b423,damFenceBlue=0x2f78c8

export class DamCrossing extends RiverBridge {
  jointOverhang=0

  containsStation(s:number){
    const start=this.road.id===forebayWay?-this.jointOverhang:0
    const end=this.length+(this.road.id===spillwayWay?this.jointOverhang:0)
    return s>=start&&s<=end
  }

  walk(s:number,side:number){
    return this.pos(s,side*(this.profile.curb+this.profile.half)/2,damWalkRise)
  }

  *masts(){
    for(let s=mastStart;s<this.length-8;s+=mastStep)yield s
  }

  fenceColor(s:number){
    return Math.floor((s-mastStart)/mastStep)&1?damFenceBlue:damFenceYellow
  }

  // Splits [s,u] at the mast stations where the parapet paint changes colour.
  fenceSpans(s:number,u:number):[number,number,number][]{
    const cuts=[s]
    for(let m=mastStart+Math.ceil((s-mastStart)/mastStep)*mastStep;m<u;m+=mastStep)if(m>s)cuts.push(m)
    cuts.push(u)
    return cuts.slice(1).map((b,i)=>[cuts[i],b,this.fenceColor((cuts[i]+b)/2)])
  }

  bulb(s:number){
    return this.pos(s,-this.profile.curb+1.35,7.14)
  }

  override floor(x:number,z:number){
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    if(!this.containsStation(s)||side>this.profile.half)return
    return this.top(Math.min(this.length,Math.max(0,s)))+(side>this.profile.curb?damWalkRise:0)
  }

  override blocked(x:number,z:number,r:number,driving=false){
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    const {curb,half}=this.profile
    if(!this.containsStation(s))return false
    if(side<=half+.25+r&&side>=(driving?curb:half-damRailInset)-r)return true
    const mast=mastStart+Math.round((s-mastStart)/mastStep)*mastStep
    return mast>=mastStart&&mast<this.length-8&&Math.hypot(s-mast,t+half-damMastInset)<r+.09
  }
}

export function indexDamCrossings(roads:Road[],ground:Elevation){
  const bridges=new Map<Road,Point>()
  for(const road of roads)if(road.bridge&&crossings.includes(road.id))
    bridges.set(road,[ground(...road.p[0]),ground(...road.p.at(-1)!)])
  joinHydroDeck(bridges)
  const runs=new Map<number,DamCrossing>()
  for(const [road,ends] of bridges){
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

export function hydroBanks(runs:Map<number,DamCrossing>,ground:Elevation):Elevation{
  const banks=[...runs.values()].flatMap(run=>[false,true].flatMap(end=>{
    if(run.road.id===spillwayWay&&end||run.road.id===forebayWay&&!end)return []
    const station=end?run.length:0
    const [x,y,z]=run.pos(station,0)
    return [{run,end,x,y,z}]
  }))
  return (x,z)=>{
    const base=ground(x,z)
    if(x< -2160||x> -1370||z< -2490||z> -1290)return base
    for(const {run,end,x:u,y,z:v} of banks){
      if(Math.hypot(x-u,z-v)>35)continue
      const {s,t}=run.locate(x,z),inward=end?run.length-s:s
      if(inward>30||inward< -17||Math.abs(t)>run.profile.half+6)continue
      // Flatten the rim at the deck cap and push the terrain grid below
      // the outer sidewalk. Fade onto the dry bank and out to the shore.
      const blend=Math.max(0,(-inward-2)/15,(inward-25)/5,(Math.abs(t)-run.profile.half-1)/5)
      const level=inward>=0?Math.min(base,run.top(s)-.07):y-.07
      const weight=blend*blend*(3-2*blend)
      return level+(base-level)*weight
    }
    return base
  }
}

// The mesh and contact floor use the same triangulation where the curbs meet.
export function forebayPavement(a:DamCrossing,b:DamCrossing,side:number):[XYZ,XYZ,XYZ,XYZ]{
  return [a.pos(a.length,side*a.profile.curb,damWalkRise),b.pos(0,side*b.profile.curb,damWalkRise),
    b.pos(0,side*b.profile.half,damWalkRise),a.pos(a.length,side*a.profile.half,damWalkRise)]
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
