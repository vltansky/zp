import {kosmichnaDeck} from './places/terrain/kosmichna.ts'
import {patriotychnaDeck} from './places/terrain/patriotychna.ts'
import {foldedStairs} from './places/terrain/embankmentStairs.ts'
import {distance,isDrive} from './geography.ts'
import {segCross} from './railOverpasses.ts'
import type {Point,Road} from './types.ts'

// The drive slab in bridgeDeck.ts ends 1.30 m below deckTop, and deckTop is
// World.deck() + 0.14, so the underside of a road bridge is deck - 1.16 m.
export const roadSlab=1.16
// Headroom under a road bridge: 5.2 m target clears buses and trucks with
// margin. Short spans whose abutments the DEM puts at street level keep less:
// a partial crest is kept only when a car still fits under it.
export const roadClear=5.2
const partialClear=3
// Ramp grades either side of a lifted crossing. Ends stay at the surveyed
// abutment heights, so the lift is limited where the span is too short.
const minGrade=.04,maxGrade=.08
// Extra flat deck either side of the crossed carriageway, along the bridge.
const margin=2

type Crest={s:number;half:number;top:number;grade:number}
export type FootFlight={toe:Point;u:number;v:number;run:number;width:number;base:number;rise:number;count:number;turn?:{depth:number;offset:number;lower:FootFlight}}
export type DeckProfile={ends:[number,number];total:number;crests:Crest[];stairs?:{end:number;inline?:boolean;inset?:[number,number];flights:FootFlight[]}}
export const walkSlab=.65 // deck + .14 minus the .79 m concrete section

// At a raised bank the low DEM sample belongs to the ground under the stair
// landing. Only infer a landing when the opposite bank already clears the road
// and the mapped steps are long enough to reach it. A ramp to a street-level
// junction needs a separate survey.
function footProfile(br:Road,ends:[number,number],roads:Road[],height:(x:number,z:number)=>number){
  const end=ends[0]<ends[1]?0:1
  const landing=br.p[end?br.p.length-1:0]
  const steps=roads.filter(r=>r.type==='steps'&&r.p.length===2&&r.p.some(p=>distance(p,landing)<.05))
  if(!steps.length)return
  const crossings=roadCrossings(roads,br)
  // Reserve another half metre for the crossfall and the road edges.
  const top=Math.max(...crossings.map(c=>height(c.x,c.z)+walkSlab+roadClear+.5))
  if(!(top>ends[end]&&top<=ends[1-end]))return
  const flights:FootFlight[]=[]
  for(const step of steps){
    const toe=step.p[distance(step.p[0],landing)<.05?1:0]
    // Seat the final tread 40 cm into the landing so that its outside
    // corner still meets the slab on a skew flight.
    const len=distance(toe,landing),run=len-br.w/2-1.35
    const base=height(...toe),rise=top+.17-base
    if(rise<=0||run<rise/.7)return
    flights.push(foldedStairs(step.id,landing,{toe,u:(landing[0]-toe[0])/len,v:(landing[1]-toe[1])/len,
      run,width:step.w,base,rise,count:Math.ceil(rise/.18)},height))
  }
  ends[end]=top
  return {end,flights}
}

export function stairFloor(f:FootFlight,x:number,z:number):number|undefined{
  const dx=x-f.toe[0],dz=z-f.toe[1],s=dx*f.u+dz*f.v
  const side=dx*f.v-dz*f.u
  if(f.turn){
    if(s>=-f.turn.depth&&s<=0&&side>=-f.width/2&&side<=f.turn.offset+f.width/2)return f.base
    if(side>f.width/2)return stairFloor(f.turn.lower,x,z)
  }
  if(s<0||s>f.run||Math.abs(side)>f.width/2)return
  return f.base+Math.ceil(s/f.run*f.count)*f.rise/f.count
}

export function profileHeight({ends:[a,b],total,crests}:DeckProfile,s:number){
  let y=a+(b-a)*Math.min(1,Math.max(0,s/total))
  for(const c of crests)y=Math.max(y,c.top-c.grade*Math.max(0,Math.abs(s-c.s)-c.half))
  return y
}

// Stations along each drive bridge where it crosses a street at grade level.
// A crossing within 3 m of the street's own end, or at one of its nodes, is
// a junction on the deck, not a street underneath, and is left alone.
type Street={r:Road;x0:number;z0:number;x1:number;z1:number}
// Streets at grade with their bounds, once per road list: every bridge asks.
const streets=new WeakMap<Road[],Street[]>()
function streetsOf(roads:Road[]){
  let list=streets.get(roads)
  if(!list){
    list=[]
    for(const r of roads){
      if(r.bridge||!isDrive(r))continue
      let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
      for(const p of r.p){
        if(p[0]<x0)x0=p[0]
        if(p[0]>x1)x1=p[0]
        if(p[1]<z0)z0=p[1]
        if(p[1]>z1)z1=p[1]
      }
      // Rounding inside segCross must not lose a crossing on the very edge.
      list.push({r,x0:x0-.01,z0:z0-.01,x1:x1+.01,z1:z1+.01})
    }
    streets.set(roads,list)
  }
  return list
}
export function roadCrossings(roads:Road[],bridge:Road){
  const out:{s:number;x:number;z:number;under:Road;sin:number}[]=[]
  const lower=streetsOf(roads)
  let sum=0
  for(let i=1;i<bridge.p.length;i++){
    const a=bridge.p[i-1],b=bridge.p[i],len=distance(a,b)
    if(len<.01)continue
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),z0=Math.min(a[1],b[1]),z1=Math.max(a[1],b[1])
    for(const s of lower)if(s.r!==bridge&&s.x0<=x1&&s.x1>=x0&&s.z0<=z1&&s.z1>=z0)for(let r=s.r,j=1;j<r.p.length;j++){
      const c=r.p[j-1],d=r.p[j],h=segCross(a,b,c,d)
      if(!h)continue
      if(Math.min(distance([h.x,h.z],r.p[0]),distance([h.x,h.z],r.p[r.p.length-1]))<3||
        r.p.some(q=>distance(q,[h.x,h.z])<1))continue
      const dl=distance(c,d)||1,sin=Math.abs(u*(d[1]-c[1])-v*(d[0]-c[0]))/dl
      out.push({s:sum+len*h.t,x:h.x,z:h.z,under:r,sin})
    }
    sum+=len
  }
  return out
}

// Raise drive bridges whose straight abutment-to-abutment deck runs too low
// over a street: a flat crest over the street at roadClear + slab, falling
// back to the straight deck at a ramp grade. Returns one profile per lifted way.
export function* liftRoadOverpasses(
  roads:Road[],
  bridges:Map<Road,[number,number]>,
  height:(x:number,z:number)=>number,
  skip:(r:Road)=>boolean
){
  const profiles=new Map<Road,DeckProfile>()
  for(const br of roads){
    yield
    if(!br.bridge||(!isDrive(br)&&br.type!=='footway')||skip(br))continue
    const ends=bridges.get(br)
    if(!ends)continue
    const total=br.p.reduce((s,p,i)=>i?s+distance(p,br.p[i-1]):0,0)
    if(br.type==='footway'){
      const local=kosmichnaDeck(br,ends,total,height)??patriotychnaDeck(br,ends,total,roads,height)
      if(local){profiles.set(br,local);continue}
      const stairs=footProfile(br,ends,roads,height)
      if(stairs)profiles.set(br,{ends:[...ends],total,crests:[],stairs})
      continue
    }
    const profile:DeckProfile={ends:[...ends],total,crests:[]}
    for(const c of roadCrossings(roads,br)){
      const half=(c.under.w/2+margin)/Math.max(.3,c.sin)
      const road=height(c.x,c.z),want=road+roadClear+roadSlab
      if(profileHeight(profile,c.s)>=want)continue
      // The ramp may not lift the abutments: cap the crest at what the
      // steepest grade reaches from each end before the crossed street.
      const room0=Math.max(0,c.s-half),room1=Math.max(0,total-c.s-half)
      const top=Math.min(want,ends[0]+maxGrade*room0,ends[1]+maxGrade*room1)
      if(top<=profileHeight(profile,c.s)||top-roadSlab-road<partialClear)continue
      const grade=Math.max(minGrade,room0?(top-ends[0])/room0:0,room1?(top-ends[1])/room1:0)
      profile.crests.push({s:c.s,half,top,grade})
    }
    if(profile.crests.length)profiles.set(br,profile)
  }
  return profiles
}

// The DEM merges the Kvitkovyi crossing with the one-way loop underneath.
// Keep the surveyed deck ends and cut the loop below it. Distance follows
// the bend so the climb back out can use both sides of the hairpin.
export function loopCut(roads:Road[],height:(x:number,z:number)=>number){
  const deck=roads.find(r=>r.id===28655213&&r.bridge)
  if(!deck)return height
  const hit=roadCrossings(roads,deck).find(c=>c.under.id===161909861)
  if(!hit)return height
  const {x,z,under}=hit,[a,b]=deck.p
  const top=height(...a)+(height(...b)-height(...a))*hit.s/distance(a,b)
  const depth=height(x,z)+roadClear+roadSlab+.45-top
  if(depth<=0)return height
  let along=0,centre=0
  const spans=under.p.slice(1).map(([bx,bz],i)=>{
    const [ax,az]=under.p[i],len=Math.hypot(bx-ax,bz-az),start=along
    if(Math.abs(Math.hypot(x-ax,z-az)+Math.hypot(x-bx,z-bz)-len)<.001)centre=start+Math.hypot(x-ax,z-az)
    along+=len
    return {ax,az,len,start,u:(bx-ax)/len,v:(bz-az)/len}
  }).filter(e=>e.len>0)
  const ease=(v:number)=>v<=0?1:v>=1?0:1-v*v*(3-2*v)
  return (px:number,pz:number)=>{
    const y=height(px,pz)
    if(Math.abs(px-x)>160||Math.abs(pz-z)>160)return y
    let nearest=18,s=0
    for(const {ax,az,len,start,u,v} of spans){
      const dx=px-ax,dz=pz-az,t=Math.max(0,Math.min(len,dx*u+dz*v))
      const d=Math.hypot(dx-t*u,dz-t*v)
      if(d<nearest){nearest=d;s=start+t}
    }
    return y-depth*ease((nearest-6)/12)*ease((Math.abs(s-centre)-7)/128)
  }
}
