import {RiverBridge,joinHydroDeck,railPaint,type XYZ} from './bridgePlan.ts'
import {lockChannel} from './lockPlan.ts'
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
export const steleStation=spillwayEnd+4

const damMasts={first:14,step:31}
// The western crane where the August 2016 panoramas show it, the other one an
// estimate from the far view.
export const craneStations=[233,787]

// Blue and yellow lengths of the railing. August 2016 panoramas at stations
// 361, 505, 611 and 804: downstream the colour changes at the lamp posts,
// on the reservoir side of the spillway at every pier of the crane runway.
// The western stele keeps the order of deniszp’s July 2015 view.
export function damRailPaint(run:DamCrossing,side:number,station:number){
  const {yellow,blue}=railPaint
  const post=Math.floor((station-damMasts.first)/damMasts.step)
  if(run.road.id===lockWay){
    // Read off two August 2016 panoramas on the island side. The rest repeats
    // the same alternation by lamp post and is an estimate.
    if(side<0)for(const [from,to,color] of [[107,109.8,blue],[109.8,120.5,yellow],[120.5,134,blue],[261,267.8,yellow],[267.8,271,blue],[271,282,yellow]])
      if(station>=from&&station<to)return color
    return post&1?yellow:blue
  }
  if(run.road.id===spillwayWay){
    if(side<0)return post&1?blue:yellow
    if(station>=steleStation)return yellow
    const bay=Math.floor((station-spillwayStart)/(spillwayEnd-spillwayStart)*spillwayBays)
    return bay&1?blue:yellow
  }
  const bend=run.segments[0].end
  if(side>0&&station<bend+7){
    if(station<bend/3)return blue
    if(station<2*bend/3)return yellow
    return station<bend?blue:yellow
  }
  return post&1?yellow:blue
}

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
    for(let s=damMasts.first;s<this.length-8;s+=damMasts.step)yield s
  }

  bulb(s:number){
    return this.pos(s,-this.profile.curb+1.35,7.14)
  }

  // People walk on the quays below the lock viaduct. The other two decks
  // stand in deep water and always carry whoever is there.
  override under(s:number,previous?:number){return this.road.id===lockWay&&super.under(s,previous)}

  override floor(x:number,z:number,previous?:number){
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    if(!this.containsStation(s)||side>this.profile.half||this.under(s,previous))return
    return this.top(Math.min(this.length,Math.max(0,s)))+(side>this.profile.curb?damWalkRise:0)
  }

  override blocked(x:number,z:number,r:number,driving=false,previous?:number){
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    const {curb,half}=this.profile
    if(!this.containsStation(s)||this.under(s,previous))return false
    if(side<=half+.25+r&&side>=(driving?curb:half-damRailInset)-r)return true
    const mast=14+Math.round((s-14)/31)*31
    return mast>=14&&mast<this.length-8&&Math.hypot(s-mast,t+half-damMastInset)<r+.09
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

// Keep lifted gates and discharge in sync. The wake shares a single
// coordinate across the open span so internal seams never fade out.
export function spillwayFlow(bay:number):[number,number]|undefined{
  const first=25,count=7
  const i=bay-first
  if(i>=0&&i<count)return [i/count,(i+1)/count]
}

// Even spans, except that no support may stand in a lock or its canal.
export function approachPiers(run:DamCrossing,spans:number){
  const {half}=run.profile
  const stands=(s:number)=>![-half*.52,0,half*.52].some(t=>{
    const [x,,z]=run.pos(s,t)
    return lockChannel(x,z,2.4)
  })
  return Array.from({length:spans+1},(_,i)=>{
    const s=2+(run.length-4)/spans*i
    if(!i||i===spans)return s
    for(let d=0;d<30;d+=.5)for(const side of [-1,1])if(stands(s+side*d))return s+side*d
    return s
  })
}
