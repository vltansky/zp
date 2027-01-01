import {forebayWay,lockWay,spillwayWay} from './dniproHesPlan.ts'
import {damName} from './damba.ts'
import type {World} from './geography.ts'
import {clamp,isDrive} from './planar.ts'
import type {Player} from './motion.ts'
import {weight} from './traffic.ts'
import {tramWeight} from './trams.ts'
import type {Road} from './types.ts'
import type {Vehicle} from './soundScene.ts'

// Traffic excites a bridge deck, and the deck keeps ringing after the
// vehicle has gone. A person feels it standing still; their own steps mask
// it. Sources and guesses: docs/bridge-tremor.md.

// Longest span in metres, where one is known. Others get a common girder.
const spans=new Map([[spillwayWay,13],[31099264,205],[57016216,140],[29499474,228],
  [102420750,89],[102420751,89],[890160610,200]])
const girder=24
const hydro=new Set([spillwayWay,forebayWay,lockWay])
// Turbines and falling water never stop, so the dam is never quite still.
const machinery=.2

// Fundamental frequency from Cantieni's 224 measured road bridges. He had no
// span over about 110 m. There the truck's own 2 Hz bounce is what is felt.
export const deckPitch=(span:number)=>clamp(95.4*span**-.933,2,9)
// Seconds for the ringing to fall to 1/e, at his mean damping of 1.3 %.
export const deckRing=(pitch:number)=>1/(2*Math.PI*pitch*.013)

// `give` fades the shake where the deck rests on the bank.
export type Deck={road:Road;pitch:number;reach:number;hum:number;give:number}
// Where the point falls on the road: distance along, and to the side.
function station(road:Road,x:number,z:number){
  let along=0,best=Infinity,s=0,u=0,v=0
  for(let i=1;i<road.p.length;i++){
    const [ax,az]=road.p[i-1],dx=road.p[i][0]-ax,dz=road.p[i][1]-az,len=Math.hypot(dx,dz)
    if(len<.01)continue
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(len*len),0,1)
    const d=Math.hypot(ax+dx*t-x,az+dz*t-z)
    if(d<best){best=d;s=along+len*t;u=dx/len;v=dz/len}
    along+=len
  }
  return {side:best,s,u,v,length:along}
}
// The pavement, and a tram track or footway mapped beside the carriageway.
const verge=3.5
const underDeck=1.2

// The road bridge under the player's feet, not the one overhead.
export function deckUnder(world:World,x:number,z:number,y:number):Deck|undefined{
  // The dam and the old river bridges know their own pavements.
  const run=world.crossingAt(x,z),at=run?.locate(x,z)
  let road:Road|undefined=run&&at&&Math.abs(at.t)<=run.profile.half&&at.s>=0&&at.s<=run.length&&
    y>run.top(at.s)-underDeck?run.road:undefined
  if(!road){
    let near=Infinity
    for(const e of world.near(x,z).edges){
      const r=e.r
      if(!r.bridge||!isDrive(r)||r.name===damName||e.len<=0||!world.bridges.has(r))continue
      const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len,dx=x-e.a[0],dz=z-e.a[1]
      const along=dx*u+dz*v,side=Math.abs(dz*u-dx*v)
      if(along<0||along>e.len||side>r.w/2+verge||side>=near)continue
      if(y<world.deck(e,along/e.len)-underDeck)continue
      near=side;road=r
    }
  }
  if(!road)return
  const {length,s}=station(road,x,z)
  if(length<12)return// A mapped stub on dry land.
  const span=Math.min(length,spans.get(road.id)??girder),pitch=deckPitch(span)
  return {road,pitch,reach:clamp(span*.6,14,60),hum:hydro.has(road.id)?machinery:0,
    give:clamp(Math.min(s,length-s)/6,0,1)}
}

// Traffic weights are relative to a car. What is felt grows slower than
// the load, so a trolleybus is about six times a car, not eleven.
const load=(c:Vehicle)=>((c.tram?tramWeight:weight(c))/tramWeight)**.75
export function deckLoad(deck:Deck,x:number,z:number,...lists:(readonly Vehicle[])[]){
  const {s}=station(deck.road,x,z)
  let sum=0
  for(const cars of lists)for(const c of cars){
    if(Math.abs(c.x-x)>150||Math.abs(c.z-z)>150||Math.abs(c.speed)<.5)continue
    const at=station(deck.road,c.x,c.z)
    // Traffic crossing below an overpass runs across the deck, not along it.
    if(at.side>deck.road.w/2+verge||c.u!==undefined&&c.v!==undefined&&Math.abs(c.u*at.u+c.v*at.v)<.7)continue
    // Vehicles bounce out of step, so their shares add as squares.
    sum+=(load(c)*Math.min(1,Math.abs(c.speed)/9)*Math.exp(-(((at.s-s)/deck.reach)**2)))**2
  }
  return Math.min(1,Math.sqrt(sum))
}

// `level` is how strongly the deck shakes, 0 to 1, for sound and hands.
// The rest offsets the eye: `y` in metres, `pitch` and `roll` in radians.
export type Tremor={level:number;slow:boolean;y:number;pitch:number;roll:number}
export function deckTremor(world:World){
  const out:Tremor={level:0,slow:false,y:0,pitch:0,roll:0}
  let deck:Deck|undefined,shake=0,phase=0,clock=0,poise=0,lastX=NaN,lastZ=NaN,lastY=0
  return (p:Player,cars:readonly Vehicle[],trams:readonly Vehicle[],metres:number,dt:number)=>{
    if(dt<=0)return out
    const moved=Math.hypot(p.x-lastX,p.z-lastZ)
    if(!(moved<.5&&Math.abs(p.y-lastY)<.5)){
      const next=p.belowStreet?undefined:deckUnder(world,p.x,p.z,p.y)
      // Another bridge, or a jump across the map, starts from rest.
      if(next&&(next.road!==deck?.road||!(moved<6)))shake=poise=0
      deck=next;lastX=p.x;lastZ=p.z;lastY=p.y
    }
    const felt=deck&&!p.drive&&!p.trip&&!p.craft?.active&&p.vertical===0
    if(!deck||!felt){out.level=out.y=out.pitch=out.roll=0;shake=0;return out}
    const target=deckLoad(deck,p.x,p.z,cars,trams)
    shake+=(target-shake)*(1-Math.exp(-dt/(target>shake?.3:deckRing(deck.pitch))))
    // Walking hides about two thirds of it. Standing, it comes back.
    const calm=metres/dt<.15?1:.35
    poise+=(calm-poise)*(1-Math.exp(-dt*(calm>poise?2.2:6)))
    clock+=dt;phase=(phase+dt*deck.pitch)%1000
    const hum=deck.hum*(.8+.2*Math.sin(clock*1.7))
    const level=Math.min(1,Math.hypot(shake,hum))*poise*deck.give
    // A second mode close to the first makes the ringing swell and fade.
    const a=2*Math.PI*phase,wave=.72*Math.sin(a)+.28*Math.sin(a*1.19+1.3)
    out.level=level;out.slow=deck.pitch<4
    out.y=.006*level*wave
    out.pitch=.0022*level*wave
    out.roll=.0011*level*Math.sin(a*.83+.7)
    return out
  }
}
