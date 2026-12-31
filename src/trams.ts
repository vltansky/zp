import {random,type World} from './geography.ts'
import type {Bulk} from './bulk.ts'
import {trackBed} from './tramPlan.ts'
import {TramCalls} from './tramCalls.ts'
import {callsAt,lineFor,onward,trackGraph,tramLines,type Track,type TramLine} from './tramTrack.ts'

// Tatra T3 geometry from assets/tram.glb: bogie pivots 6.4 m apart,
// 14.6 m over the couplers and 2.5 m wide.
export const bogieBase=6.4
export const halfLength=7.3
export const halfWidth=1.25
// Middle of each door along the body, as data/makeTram.mjs cuts them.
export const tramDoors=[5.2,0,-5.2] as const
// Service figures for a city tram, not measured on the Zaporizhzhia network.
// 11 m/s is about 40 km/h. 1.1 m/s² is a smooth service brake, 0.9 m/s² a
// smooth start; lateral comfort caps curves at about 0.9 m/s².
const cruise=11,brake=1.1,accel=.9,lateral=.9
// A tram halts with its front at the stop position, on the bogie 4.1 m behind it.
const nose=halfLength-bogieBase/2
// Arcade weight against the player's garage cars, as weight() in
// traffic.ts. A Tatra T3 is near 17 t; 12 keeps a hard hit visible.
export const tramWeight=12
// Brakes on a pushed tram, m/s².
const hold=1.6
// At the player's hands: about 55 km/h, a brisker start, a service and a
// magnetic rail brake, m/s². Game figures too.
const top=15.3,pull=1.25,service=1.7,rail=3.4,zone=8,boarding=2.5
// Extra power on straight track, up to 60 km/h. The curve and braking
// limits below apply to both power settings.
const fastTop=60/3.6,fastPull=1.7
// gap is measured from the nose. Each doorway reaches the mark a little
// later. Their 8 m boarding windows overlap, from the front to the rear.
const firstDoor=halfLength-tramDoors[0],lastDoor=halfLength-tramDoors[2]
export function tramStopState(gap:number){
  if(gap+firstDoor>zone)return 'ahead'
  if(gap+lastDoor < -zone)return 'past'
  return 'at'
}
// Seconds a door takes, and how long a called tram waits for the player.
const doorTime=1.2,patience=60
// Trams near the player, the ring they enter in and the distance they leave at.
const tramCapacity=12
const enter=[420,760],leave=900
// One tram per this many metres of directed track, on average. Denser than
// the 2015 timetables, so a tram passes within a few minutes of waiting.
const headway=700

// The player, as in Traffic: on foot, driving or riding a bus.
type Observer={ghost?:boolean;x:number;z:number;yaw?:number;drive?:boolean;trip?:unknown;belowStreet?:boolean;bulk?:Bulk}
// Height between a tram on a deck and a body on the street below it.
const levelGap=3
const carDiscs=[0,1.17,-1.17]
type Blocked=(x:number,z:number,r:number)=>boolean
// `gas` from -1, the service brake, to 1. `next` is the stop ahead, null past
// the last one, and `gap` the metres its driver still has. `held` counts the
// seconds with open doors there, `served` the stops made. `cut` tells that the
// tram brakes by itself for an obstacle, `end` that the track leaves the map.
export type TramDriver={
  gas:number;fast:boolean;brake:boolean;open:boolean;served:number;held:number;cut:boolean;end:boolean
  next?:{track:Track;at:number;name:string;gap:number}|null
  event?:{kind:'served'|'missed';name:string}
}
export type Tram={
  tram:true
  model?:'T3'|'T6B5'
  seed:number;line?:TramLine
  // Front bogie: track and distance from its start.
  track:Track;at:number
  // Tracks already passed, oldest first, as far back as the rear bogie needs.
  trail:Track[]
  speed:number;metres:number;braking:boolean
  // Rolling along the rails after a hit, m/s, forward positive. The driver's
  // own speed control leaves it alone until the brakes take it out.
  drift?:number
  // Speed that brings it to a listed place together with the player (src/tramCalls.ts).
  pace?:number
  // Seconds left at the current stop, and the stop last served.
  dwell:number;blocked?:boolean;served?:[Track,number]
  // How far the doors stand open, 0 to 1.
  door:number
  // The player at the controls, see tramDrive.ts.
  driver?:TramDriver
  passenger?:boolean
  // Body centre, heading and the two bogie pivots, refreshed each step,
  // with the rail head height under each pivot.
  x:number;z:number;u:number;v:number
  front:Pivot;rear:Pivot;yFront:number;yRear:number
}
// Turn per metre at the joint of two pieces, spread over the shorter one.
const sharpness=(t:Track,k:Track)=>Math.acos(Math.min(1,k.u*t.u+k.v*t.v))/Math.max(4,Math.min(t.len,k.len))
const bendSpeed=(bend:number)=>Math.max(3.2,Math.sqrt(lateral/bend))
export const curveSpeed=(t:Track,k:Track)=>bendSpeed(sharpness(t,k))
export type Pivot={x:number;z:number;u:number;v:number;track:Track;at:number}

// Step back along the tracks actually travelled.
function behind(trail:Track[],track:Track,at:number,d:number):[Track,number]{
  at-=d
  let i=trail.length
  while(at<0&&i>0){
    track=trail[--i]
    at+=track.len
  }
  return [track,Math.max(0,at)]
}
function pivot(track:Track,at:number):Pivot{
  return {x:track.a[0]+track.u*at,z:track.a[1]+track.v*at,u:track.u,v:track.v,track,at}
}
function setPivot(out:Pivot,track:Track,at:number){
  out.x=track.a[0]+track.u*at;out.z=track.a[1]+track.v*at
  out.u=track.u;out.v=track.v;out.track=track;out.at=at
}
const stopHit={gap:0,track:null! as Track,at:0,name:''}
function tramHit(t:Tram,x:number,z:number,r:number,y?:number){
  if(y!==undefined&&Math.abs((t.yFront+t.yRear)/2-y)>levelGap)return false
  const dx=x-t.x,dz=z-t.z,lim=halfLength+r+1
  if(Math.abs(dx)>lim||Math.abs(dz)>lim)return false
  const along=dx*t.u+dz*t.v,across=Math.abs(dx*t.v-dz*t.u)
  const over=Math.max(0,Math.abs(along)-halfLength)
  const side=Math.max(0,across-halfWidth)
  return over*over+side*side<r*r
}

export class Trams {
  trams:Tram[]=[]
  // Sound sources for the city mix, in the shape the sound scene reads.
  get heard(){return this.trams}
  readonly tracks:Track[]
  private slots:{track:Track;at:number;seed:number}[]=[]
  private clock=0
  private wave=0
  private calls:TramCalls
  private wanted?:{x:number;z:number;sent?:Tram}
  private world:World
  private blocked:Blocked
  constructor(world:World,blocked:Blocked=()=>false){
    this.world=world;this.blocked=blocked
    this.tracks=trackGraph(world.city.roads,world.city.bounds)
    this.calls=new TramCalls(this.tracks)
    const rnd=random(5309)
    // Spawn points, on average one per `headway` metres of directed track,
    // entries included. Most pieces are far shorter than the headway.
    for(const track of this.tracks){
      const at=rnd()*headway,seed=Math.floor(rnd()*1e8)
      if(at<track.len)this.slots.push({track,at,seed})
    }
  }
  reset(p:Observer){
    this.trams=this.trams.filter(t=>t.driver||t.passenger);this.clock=0;this.wave=0
    this.wanted=undefined
    this.calls.reset()
    this.seed(p,true)
    this.call(p,true)
  }
  private place(t:Tram){
    let backTrack=t.track,backAt=t.at-bogieBase,i=t.trail.length
    while(backAt<0&&i>0){
      backTrack=t.trail[--i]
      backAt+=backTrack.len
    }
    setPivot(t.front,t.track,t.at)
    setPivot(t.rear,backTrack,Math.max(0,backAt))
    const dx=t.front.x-t.rear.x,dz=t.front.z-t.rear.z,len=Math.hypot(dx,dz)||1
    t.u=dx/len;t.v=dz/len
    t.x=(t.front.x+t.rear.x)/2;t.z=(t.front.z+t.rear.z)/2
    t.yFront=this.railTop(t.front);t.yRear=this.railTop(t.rear)
  }
  private spawn(track:Track,at:number,seed:number):Tram|undefined{
    // Lay the body back along the track: the rear bogie must have track to stand on.
    const trail:Track[]=[]
    let need=bogieBase+halfLength-at,k=track
    while(need>0){
      const from=k.prev[seed%Math.max(1,k.prev.length)]
      if(!from)return
      trail.unshift(from);need-=from.len;k=from
    }
    const t:Tram={tram:true,seed,line:lineFor(track,seed),track,at,trail,speed:0,metres:0,braking:false,dwell:0,door:0,
      x:0,z:0,u:1,v:0,front:pivot(track,at),rear:pivot(track,at),yFront:0,yRear:0}
    this.place(t)
    return t
  }
  // Start with the front bogie just short of a stop served by this line.
  departures(from:{x:number;z:number}){
    const options=new Map<string,Tram>()
    for(const track of this.tracks){
      if(!track.stops.length||track.exit)continue
      let seed=0
      for(const line of tramLines){
        if(!line.roads.has(track.road.id))continue
        const index=seed++

        const mark=track.stops.findIndex((at,i)=>at>5&&callsAt(track.service[i],line))
        if(mark<0)continue
        const t=this.spawn(track,track.stops[mark]-5,index)
        if(!t)continue
        const chosen=options.get(line.ref)
        if(chosen&&Math.hypot(chosen.x-from.x,chosen.z-from.z)<=Math.hypot(t.x-from.x,t.z-from.z))continue
        if(!this.blockedHull(t))options.set(line.ref,t)
      }
    }
    return options
  }
  // Trams that must pass a listed place for this player. A full network
  // gives up its farthest tram, well out of sight.
  private call(p:Observer,initial:boolean){
    this.calls.update(p,this.trams,this.wave,initial,(track,at,seed)=>{
      const x=track.a[0]+track.u*at,z=track.a[1]+track.v*at
      if(this.trams.some(o=>Math.hypot(o.x-x,o.z-z)<60))return false
      const t=this.spawn(track,at,seed)
      if(!t||this.blockedHull(t))return false
      if(this.trams.length>=tramCapacity){
        const away=(o:Tram)=>Math.hypot(o.x-p.x,o.z-p.z)
        const far=this.trams.reduce((a,b)=>away(a)>away(b)?a:b)
        if(away(far)<enter[0])return false
        this.trams=this.trams.filter(o=>o!==far)
      }
      t.speed=cruise*.8
      this.trams.push(t)
      return true
    })
  }
  private seed(p:Observer,initial:boolean){
    const [near,far]=initial?[0,enter[1]]:enter
    for(const s of this.slots){
      if(this.trams.length>=tramCapacity)break
      const x=s.track.a[0]+s.track.u*s.at,z=s.track.a[1]+s.track.v*s.at
      const dx=p.x-x,dz=p.z-z,r=Math.hypot(dx,dz)
      if(r<near||r>far)continue
      // Later arrivals come in from the edge of the ring, heading inward.
      // Trams pass a slot about every headway/cruise seconds, so a slot
      // releases one tram per minute, at its own second.
      if(!initial&&(dx*s.track.u+dz*s.track.v<r*.3||(s.seed+this.wave)%60!==0))continue
      const seed=s.seed+this.wave*100000000
      let crowded=false
      for(let i=0;i<this.trams.length;i++){
        const o=this.trams[i],odx=o.x-x,odz=o.z-z
        if(odx*odx+odz*odz<6400){crowded=true;break}
      }
      if(crowded)continue
      const t=this.spawn(s.track,s.at,seed)
      if(!t||this.blockedHull(t))continue
      t.speed=initial?0:cruise*.8
      this.trams.push(t)
    }
  }
  private blockedHull(t:Tram){
    for(let d=-halfLength+1.2;d<=halfLength-1.2;d+=2.4){
      if(this.blocked(t.x+t.u*d,t.z+t.v*d,halfWidth))return true
    }
    return false
  }
  // Is the disc at x, z inside a tram body?
  // With `y`, a body on the other level of a deck never touches the tram.
  obstacle=(x:number,z:number,r:number,except?:Tram,only?:Tram,y?:number)=>{
    if(only)return only!==except&&tramHit(only,x,z,r,y)
    const trams=this.trams
    for(let i=0;i<trams.length;i++){
      const t=trams[i]
      if(t!==except&&tramHit(t,x,z,r,y))return true
    }
    return false
  }
  // The player's body: one disc on foot, a row along a car or a bus as in Traffic.
  private player(p:Observer,x:number,z:number){
    const r=halfWidth*.85
    if(!p.drive){
      const dx=p.x-x,dz=p.z-z,lim=r+.5
      return dx*dx+dz*dz<lim*lim
    }
    const sin=Math.sin(p.yaw??0),cos=Math.cos(p.yaw??0),lim=r+(p.bulk?.radius??1),lim2=lim*lim
    for(const d of p.bulk?.discs??carDiscs){
      const dx=p.x+sin*d-x,dz=p.z-cos*d-z
      if(dx*dx+dz*dz<lim2)return true
    }
    return false
  }
  // Rail top under a bogie, as src/tramStreet.ts draws the rail head.
  railTop(p:Pivot){
    const w=this.world,e=p.track.edge
    const t=Math.min(1,Math.max(0,(p.track.reversed?p.track.len-p.at:p.at)/p.track.len))
    const ground=e.r.bridge?Math.max(w.height(p.x,p.z),w.deck(e,t)+.14):w.height(p.x,p.z)
    const bed=trackBed(w,e,p.x,p.z)
    return ground+(bed==='open'?.148:bed==='paved'||bed==='bridge'?.058:.052)+.0185
  }
  // Distance to the next stop ahead of the front bogie, within `reach`.
  private stopAhead(t:Tram,reach:number,hops=40){
    let track=t.track,d=-t.at
    for(let hop=0;hop<hops&&d<reach;hop++){
      for(let i=0;i<track.stops.length;i++){
        if(!callsAt(track.service[i],t.line))continue
        const s=track.stops[i],gap=d+s-nose
        if(gap<-.5||t.served?.[0]===track&&Math.abs(t.served[1]-s)<1)continue
        stopHit.gap=gap;stopHit.track=track;stopHit.at=s;stopHit.name=track.names[i]
        return stopHit
      }
      if(track.exit)break
      d+=track.len
      track=onward(track,t.line)
    }
    return undefined
  }
  // Sharpest heading change per metre over the next `reach` metres.
  private bend(t:Tram,reach:number){
    let track=t.track,d=track.len-t.at,worst=0
    for(let hop=0;hop<40&&d<reach&&!track.exit;hop++){
      const k=onward(track,t.line)
      worst=Math.max(worst,sharpness(track,k))
      d+=k.len;track=k
    }
    return worst
  }
  // Free distance ahead of the nose before a person, car or tram.
  private clearAhead(t:Tram,reach:number,p:Observer){
    const pdx=p.x-t.x,pdz=p.z-t.z,halfLeave=leave/2
    const far=pdx*pdx+pdz*pdz>halfLeave*halfLeave
    const trams=this.trams
    let track=t.track,s=t.at+nose+1
    for(let d=0;d<reach;d+=2,s+=2){
      while(s>track.len){
        // Past a map exit the tram drives on out of the map.
        if(track.exit)return Infinity
        s-=track.len
        track=onward(track,t.line)
      }
      const x=track.a[0]+track.u*s,z=track.a[1]+track.v*s
      // Another tram blocks only on the same track: OSM double tracks can be
      // drawn close enough for the opposite tram to touch the probe.
      for(let i=0;i<trams.length;i++){
        const o=trams[i]
        if(o!==t&&(o.track===track||o.trail.includes(track))&&tramHit(o,x,z,halfWidth*.75))return d
      }
      // Cars and people only live near the player.
      if(!far&&this.blocked(x,z,halfWidth*.85))return d
      if(!p.ghost&&!p.trip&&!p.belowStreet&&this.player(p,x,z))return d
    }
    return Infinity
  }
  // The tram whose body holds the disc at x, z.
  at(x:number,z:number,r:number){
    const trams=this.trams
    for(let i=0;i<trams.length;i++)if(tramHit(trams[i],x,z,r))return trams[i]
    return undefined
  }
  // A velocity change (ix, iz) along a contact normal. The rails take the
  // side load: only the part along the track moves the tram, and the
  // effective mass of a glancing hit grows as 1/cos² (railMass in impact.ts).
  shove=(t:Tram,ix:number,iz:number)=>{
    const along=ix*t.u+iz*t.v,size=ix*ix+iz*iz
    if(Math.abs(along)<1e-6)return
    t.drift=Math.max(-4,Math.min(4,(t.drift??0)+size/along))
  }
  // Move along the travelled track by d metres, forward or back. Returns
  // false when the tram rolled off the map exit.
  private roll(t:Tram,d:number){
    if(d<0){
      let at=t.at+d
      while(at<0&&t.trail.length){t.track=t.trail.pop()!;at+=t.track.len}
      t.at=Math.max(0,at);t.metres+=Math.abs(d)
      this.place(t)
      return true
    }
    let at=t.at+d
    while(at>t.track.len){
      if(t.track.exit)return false
      at-=t.track.len
      t.trail.push(t.track)
      t.track=onward(t.track,t.line)
    }
    t.at=at;t.metres+=d
    this.place(t)
    return true
  }
  // Roll a pushed tram out, stopping short of whatever is ahead or behind.
  private slip(t:Tram,dt:number,p:Observer){
    const v=t.drift!
    const next=Math.sign(v)*Math.max(0,Math.abs(v)-dt*hold)
    t.drift=Math.abs(next)<.02?undefined:next
    t.braking=true
    let d=v*dt
    if(d>0)d=Math.min(d,Math.max(0,this.clearAhead(t,4,p)-.2))
    else{
      // Only as far back as the rear bogie still has travelled track.
      let room=t.at-bogieBase-halfLength
      for(const k of t.trail)room+=k.len
      d=Math.max(d,-Math.max(0,room))
      const [track,s]=behind(t.trail,t.track,t.at,bogieBase+nose-d+.5)
      const x=track.a[0]+track.u*s,z=track.a[1]+track.v*s
      let hit=this.blocked(x,z,halfWidth*.85)
      if(!hit)for(let i=0;i<this.trams.length;i++){
        const o=this.trams[i]
        if(o!==t&&tramHit(o,x,z,halfWidth*.75)){hit=true;break}
      }
      if(hit)d=0
    }
    if(!d){t.drift=undefined;return true}
    return this.roll(t,d)
  }
  // Keep only the tracks the rear bogie and tail still cover.
  private trim(t:Tram){
    let need=bogieBase+halfLength-t.at,keep=0
    for(let i=t.trail.length-1;i>=0&&need>0;i--){need-=t.trail[i].len;keep++}
    if(keep<t.trail.length)t.trail.splice(0,t.trail.length-keep)
  }
  // The most the rails ahead allow: slow enough for each curve when it comes,
  // and a halt before the track leaves the map.
  private allowed(t:Tram,c:TramDriver,reach:number){
    let track=t.track,d=track.len-t.at,most=c.fast?fastTop:top
    for(let hop=0;hop<60&&d<reach;hop++){
      if(track.exit){
        const left=Math.max(0,d-nose-2)
        most=Math.min(most,Math.sqrt(2*service*left))
        c.end=left<3
        break
      }
      const k=onward(track,t.line),bend=sharpness(track,k)
      if(bend>1e-4)most=Math.min(most,Math.sqrt(bendSpeed(bend)**2+2*service*Math.max(0,d)))
      d+=k.len;track=k
    }
    return most
  }
  private driven(t:Tram,c:TramDriver,dt:number,p:Observer){
    if(c.next===undefined){
      const stop=this.stopAhead(t,6000,900)
      c.next=stop?{track:stop.track,at:stop.at,name:stop.name,gap:stop.gap}:null
      c.held=0
    }
    // The bell and the door clips of the street follow this clock.
    t.dwell=c.open?9:0
    c.end=false
    const stopping=t.speed*t.speed/(2*service)
    const clear=this.clearAhead(t,t.speed*t.speed/(2*rail)+8,p)
    let most=t.door>0?0:this.allowed(t,c,stopping+30)
    const safe=clear<Infinity?Math.sqrt(2*rail*.8*Math.max(0,clear-1.2)):Infinity
    c.cut=safe<Math.min(most,t.speed+.5)
    most=Math.min(most,safe)
    const pace=c.brake?-rail:c.gas>0?(c.fast?fastPull:pull)*c.gas:c.gas<0?service*c.gas:-.1
    const wish=t.speed+pace*dt
    t.speed=Math.max(0,wish>most?Math.max(most,t.speed-(c.cut?rail*1.4:service*1.5)*dt):wish)
    t.braking=pace<-.5||wish>most+.3||t.speed===0
    const d=Math.min(t.speed*dt,Math.max(0,clear-.3))
    if(d<t.speed*dt)t.speed=0
    if(d>1e-4){
      if(!this.roll(t,d)){t.speed=0;t.at=t.track.len}
      this.trim(t)
    }
    const stop=c.next
    if(!stop)return
    stop.gap-=d
    const done=(kind:'served'|'missed')=>{
      c.event={kind,name:stop.name}
      t.served=[stop.track,stop.at]
      c.next=undefined
    }
    const state=tramStopState(stop.gap)
    if(state==='at'&&t.door===1){
      c.held+=dt
      if(c.held>=boarding){c.served++;done('served')}
    }else{
      c.held=0
      if(state==='past')done('missed')
    }
  }
  // A tram on its way to the stop at x, z, for a player who wants to drive one.
  // It comes once the player is near, from out of sight, and waits there.
  order(x:number,z:number){this.wanted={x,z}}
  private send(p:Observer){
    const w=this.wanted
    if(!w)return
    if(w.sent){if(!this.trams.includes(w.sent)||w.sent.driver)this.wanted=undefined;return}
    const away=Math.hypot(p.x-w.x,p.z-w.z)
    if(away>1500)this.wanted=undefined
    if(away>350)return
    const goals=this.tracks.flatMap(track=>track.stops.map((at,i)=>({track,at,stop:track.service[i]}))).filter(({track,at})=>
      Math.hypot(track.a[0]+track.u*at-w.x,track.a[1]+track.v*at-w.z)<45)
    for(const goal of goals)for(let seed=0;seed<7;seed++){
      // Back along the track that a tram of this line would come by.
      let track=goal.track,d=goal.at
      for(let hop=0;hop<200&&d<150;hop++){
        const from=track.prev[seed%Math.max(1,track.prev.length)]
        if(!from)break
        track=from;d+=from.len
      }
      if(d<150)continue
      const at=Math.min(track.len,d-150),x=track.a[0]+track.u*at,z=track.a[1]+track.v*at
      if(Math.hypot(p.x-x,p.z-z)<110||this.trams.some(o=>Math.hypot(o.x-x,o.z-z)<45))continue
      const t=this.spawn(track,at,Math.floor(this.wave*7+seed))
      if(!t||!callsAt(goal.stop,t.line)||this.blockedHull(t))continue
      let k=track
      for(let hop=0;hop<220&&k!==goal.track&&!k.exit;hop++)k=onward(k,t.line)
      if(k!==goal.track)continue
      if(this.trams.length>=tramCapacity){
        const far=this.trams.filter(o=>!o.driver&&!o.passenger).reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)>Math.hypot(b.x-p.x,b.z-p.z)?a:b)
        this.trams=this.trams.filter(o=>o!==far)
      }
      t.speed=cruise*.8
      this.trams.push(w.sent=t)
      return
    }
  }
  frame(p:Observer,dt:number){
    this.clock+=dt
    if(this.clock>=1){
      this.clock%=1
      this.trams=this.trams.filter(t=>Math.hypot(p.x-t.x,p.z-t.z)<leave)
      this.wave++
      this.seed(p,false)
      this.call(p,false)
      this.send(p)
    }
    let exited=false
    for(const t of this.trams){
      const open=t.driver?t.driver.open:t.dwell>1.4
      t.door=Math.max(0,Math.min(1,t.door+(open?dt:-dt)/doorTime))
      if(t.drift&&!this.slip(t,dt,p)){t.speed=-1;exited=true;continue}
      if(t.driver){this.driven(t,t.driver,dt,p);continue}
      if(t.dwell>0){
        t.dwell-=dt;t.speed=0;t.braking=true
        continue
      }
      const stopping=t.speed*t.speed/(2*brake)
      const reach=stopping+12
      let target=t.pace??cruise*(.88+.12*((t.seed>>>3)%10)/10)
      const bend=this.bend(t,Math.max(30,reach))
      if(bend>0)target=Math.min(target,bendSpeed(bend))
      let gap=Infinity
      const stop=this.stopAhead(t,reach)
      if(stop)gap=stop.gap
      const clear=this.clearAhead(t,reach,p)
      t.blocked=clear<gap&&clear<10
      gap=Math.min(gap,clear-1.5)
      if(Number.isFinite(gap))target=Math.min(target,Math.sqrt(2*brake*Math.max(0,gap)))
      t.braking=t.speed>target+.3
      t.speed+=Math.max(-dt*brake*2.2,Math.min(dt*accel,target-t.speed))
      t.speed=Math.max(0,t.speed)
      let d=t.speed*dt
      if(stop&&stop.gap>=0&&stop.gap<.4&&t.speed<.6){
        // Arrived: doors open for 12 to 25 s.
        t.speed=0;t.dwell=t===this.wanted?.sent&&Math.hypot(t.x-this.wanted.x,t.z-this.wanted.z)<60?patience:12+13*random(t.seed+t.metres)();t.served=[stop.track,stop.at]
        continue
      }
      if(stop&&stop.gap>=0)d=Math.min(d,stop.gap)
      d=Math.min(d,Math.max(0,clear))
      if(d<1e-4)continue
      if(!this.roll(t,d)){t.speed=-1;exited=true;continue}
      this.trim(t)
    }
    // Past a map exit the tram leaves with the line.
    if(exited)this.trams=this.trams.filter(t=>t.speed>=0)
  }
}
