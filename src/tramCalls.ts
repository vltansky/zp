import {tramCalls} from './places/traffic/tramCalls.ts'
import {callsAt,onward,type Track,type TramLine} from './tramTrack.ts'
import {curveSpeed,type Tram} from './trams.ts'

// Metres from the place at which a player starts to matter, and the distance
// from it at which an approaching player should see the tram go by.
const notice=650,sight=95
// Around here a tram keeps coming even for a player who stands still.
const around=300
// A tram called for a player enters at least this far away from them.
const hidden=320
const reach=640,usual=9.5
// Speeds a tram may take to keep the appointment, m/s.
const slow=2.5,fast=13
// A player held at a light keeps the tram back: its speed and the longest wait, s.
const crawl=.5,patience=40
// Seconds a short halt adds: braking, doors, pulling away.
const halt=15,away=7

type Observer={x:number;z:number}
type Gate={track:Track;at:number}
type Trip={metres:number;seconds:number}
type Start=Gate&Trip
// What lies between the end of a track and the gate. Over the last `left` metres
// of the track itself a tram already runs at `speed` for the curve ahead.
type Leg={gate:Gate;metres:number;extra:number;speed:number;left:number}
type Call={x:number;z:number;legs:Map<Track,Leg>;starts:Start[];last?:number;closing:number;tram?:Tram;rest:number;held:number}
type Spawn=(track:Track,at:number,seed:number)=>boolean

// Metres and seconds from a point of a track to the gate, stopping at stops.
function trip(leg:Leg,track:Track,at:number,served=-1,line?:TramLine):Trip{
  const end=track===leg.gate.track&&leg.metres<0?leg.gate.at:track.len
  const metres=leg.metres+track.len-at
  const halts=track.stops.filter((s,i)=>callsAt(track.service[i],line)&&s>at+4&&s<=end&&Math.abs(s-served)>1).length
  return {metres,seconds:metres/usual+leg.extra+halt*halts+Math.min(track.len-at,leg.left)*(1/leg.speed-1/usual)}
}
// The trip of a live tram, or nothing when its route turns off before the gate.
function coming(legs:Map<Track,Leg>,t:Tram):Trip&{t:Tram}|undefined{
  const leg=legs.get(t.track)
  if(!leg||leg.metres+t.track.len-t.at<0)return
  for(let k=t.track;k!==leg.gate.track;k=onward(k,t.line))if(k.exit||!legs.has(k))return
  const way=trip(leg,t.track,t.at,t.served?.[0]===t.track?t.served[1]:-1,t.line)
  if(t.dwell>0)way.seconds+=away
  return {t,...way}
}

// Keeps a tram on its way to each listed place and matches its pace to an
// approaching player, so that it passes in view and not a minute earlier.
export class TramCalls {
  private calls:Call[]=[]
  constructor(tracks:readonly Track[]){
    for(const {p:[x,z]} of tramCalls){
      const legs=new Map<Track,Leg>(),starts:Start[]=[]
      for(const t of tracks){
        const at=(x-t.a[0])*t.u+(z-t.a[1])*t.v
        if(at>=0&&at<t.len&&Math.abs((x-t.a[0])*t.v-(z-t.a[1])*t.u)<8)
          legs.set(t,{gate:{track:t,at},metres:at-t.len,extra:0,speed:usual,left:0})
      }
      // Back along every track that leads here. A map visits what is added meanwhile.
      for(const [track,leg] of legs){
        const from=leg.metres<0?leg.gate.at:track.len
        for(let at=from-20;at>=0;at-=20)starts.push({track,at,...trip(leg,track,at)})
        const whole=trip(leg,track,0)
        if(whole.metres>reach)continue
        for(const k of track.prev){
          if(legs.has(k))continue
          const curve=Math.min(usual,curveSpeed(k,track)),left=Math.max(0,leg.left-track.len)
          const tight=curve<usual&&(!left||curve<=leg.speed)
          legs.set(k,{gate:leg.gate,metres:whole.metres,extra:whole.seconds-whole.metres/usual,
            speed:tight?curve:left?leg.speed:usual,left:tight?30:left})
        }
      }
      this.calls.push({x,z,legs,starts,closing:0,rest:0,held:0})
    }
  }
  reset(){for(const c of this.calls){c.last=undefined;c.closing=0;c.tram=undefined;c.rest=0;c.held=0}}
  // Once a second. `initial` fills a new scene, where a tram may start in view.
  update(p:Observer,trams:readonly Tram[],seed:number,initial:boolean,spawn:Spawn){
    for(const t of trams)t.pace=undefined
    for(const c of this.calls){
      const d=Math.hypot(p.x-c.x,p.z-c.z)
      const step=c.last===undefined?0:c.last-d
      c.last=d
      if(d>notice){c.closing=0;continue}
      // Follow a stop or a start at once, smooth out the rest.
      c.closing=step>c.closing*.5&&c.closing>3?c.closing*.6+step*.4:step
      const nearing=c.closing>3&&d>sight*.5
      // Seconds until the player has the crossing in view.
      const eta=nearing?Math.max(1,(d-sight)/c.closing):undefined
      const due=trams.map(t=>coming(c.legs,t)).filter(o=>!!o).sort((a,b)=>a.metres-b.metres)
      if(c.rest>0)c.rest--
      if(eta===undefined){
        const expected=due.find(o=>o.t===c.tram)
        if(expected&&d>sight*1.5&&c.held++<patience){
          expected.t.pace=crawl
          if(expected.t.dwell>0)expected.t.dwell=Math.max(expected.t.dwell,3)
        }
        if(d>around||due.length)continue
      }else{
        c.held=0
        // Late by a few seconds still passes in view. An early tram may wait at a stop.
        const early=(o:Trip,pace:number)=>eta-o.seconds+o.metres/usual-o.metres/pace
        const fits=due.filter(o=>early(o,fast)>-4&&(early(o,slow)<0||o.t.dwell>0||eta<12))
          .sort((a,b)=>Math.abs(early(a,usual))-Math.abs(early(b,usual)))
        const fit=due.find(o=>o.t===c.tram&&early(o,fast)>-4)??fits[0]
        if(fit){
          c.tram=fit.t
          fit.t.pace=Math.min(fast,Math.max(slow,fit.metres/Math.max(1,eta-fit.seconds+fit.metres/usual)))
          // Wait out spare time at a stop with the doors open, and leave early when late.
          if(fit.t.dwell>0){
            const spare=early(fit,usual)
            fit.t.dwell=spare>2?Math.min(patience,spare):Math.min(fit.t.dwell,2)
          }
          // Whoever stands ahead of it makes way.
          for(const o of due)if(o.metres<fit.metres)o.t.dwell=Math.min(o.t.dwell,3)
          continue
        }
      }
      if(c.rest>0)continue
      // Seconds a new tram should take to get here, and how far off a start is.
      const wanted=initial?10:eta??30
      const off=(o:Start)=>Math.abs(o.seconds-wanted)
      const order=c.starts.filter(s=>Math.hypot(s.track.a[0]+s.track.u*s.at-p.x,s.track.a[1]+s.track.v*s.at-p.z)>(initial?25:hidden))
        .sort((a,b)=>off(a)-off(b))
      if(order.slice(0,24).some(s=>spawn(s.track,s.at,seed)))c.rest=15
    }
  }
}
