import type {RainDrive} from './rainDrive.ts'
import {clamp} from './planar.ts'
import type {Impact,Scrape} from './impact.ts'

// Final drive times gear ratio, folded into crank rpm per m/s. Taken so
// the upshift points of handling.ts (9, 17, 26 and 38 m/s) land near 4500 rpm.
const rpmPerSpeed=[0,500,265,173,118,91]
export const idleRpm=850,redline=6000

export type EngineInput={
  speed:number;gear:number;throttle:number;shifting:boolean;skid:number;drive:boolean;audible:boolean
  // Heard from behind the car, not from a closed cabin.
  outside?:boolean
  desktop?:boolean;downshift?:boolean;side?:number
  model?:number;surface?:string;wet?:boolean;joints?:number;wheelImpact?:number;wetness?:number
  grade?:number;acceleration?:number;steer?:number;braking?:boolean;handbrake?:boolean
  iron?:boolean;distance?:number;wheelbase?:number;pose?:{x:number;z:number;y:number;roadContact?:{rain:RainDrive}}
  impact?:Impact; scrape?:Scrape
}

// Broadband tread noise and a higher spray layer. Loose surfaces absorb
// most spray. The timbres and levels are estimates for the cabin.
const asphalt=[.033,360,1] as const
const tread=new Map<string,readonly [level:number,band:number,spray:number]>([
  ['concrete',[.04,465,1]],['plates',[.046,405,1]],['pavers',[.064,295,.77]],
  ['bridge',[.043,270,1]],['metal',[.048,710,1]],
  ['gravel',[.064,830,.35]],['compacted',[.055,490,.42]],
  ['earth',[.047,265,.25]],['grass',[.037,560,.16]],['sand',[.042,385,.12]]
])

// Approximate pipe and intake resonances in garage order (2107, 2109,
// Tavria, Nexia, 968, 965, Lanos). The 968 and the 965 have a rougher air-cooled V4.
const profiles=[
  [115,510,.18],[140,660,.12],[165,780,.16],[125,560,.08],[105,880,.32],[98,940,.38],[132,590,.09]
] as const

// Remember a brief lock through release. The first free frame can already
// have full grip, and a held lever alone is not a recovery.
export function gripReturn(){
  let sliding=false
  return (input:EngineInput,active=input.audible)=>{
    if(!active||!input.drive||Math.abs(input.speed)<6)sliding=false
    else if(input.skid>.65)sliding=true
    else if(sliding&&!input.handbrake&&input.skid<.21){
      sliding=false
      return true
    }
    return false
  }
}

// Target levels and frequencies for one frame. Throttle opens the filter
// and lifts the level more than the pitch, which is what reads as load.
export function engineMix({desktop=false,outside=false,speed,gear,throttle,shifting,downshift,side=0,skid,drive,audible,braking,handbrake,model=2,surface,wet,joints=0,wheelImpact=0,grade=0,acceleration=0,wetness=0}:EngineInput,lastJoints=joints){
  const on=drive&&audible
  const [pipe,air,roughness]=profiles[model]??profiles[2]
  const load=clamp(throttle,0,1)
  // A short automatic throttle blip matches the lower gear.
  const blip=shifting&&downshift
  const turning=Math.abs(speed)*(rpmPerSpeed[gear]??rpmPerSpeed[1])*(blip?1.09:shifting?.97:1)
  const rpm=clamp(Math.max(idleRpm+load*650,turning),idleRpm,redline)
  const firing=rpm/30
  const high=clamp((rpm-3000)/1500,0,1)
  const slip=clamp(Math.abs(side)/Math.max(4,Math.abs(speed))/.36,0,1)
  // While engaged, road speed fixes crank pitch. Grade and the smoothed
  // longitudinal acceleration from handling alter cylinder load instead.
  const pull=clamp(Math.sign(speed)*(grade*2.4+.022*acceleration),-.43,.43)
  const effort=blip?.52:shifting?.08:load*(1+pull)
  const coast=shifting?0:(1-load)**2*clamp((rpm-1050)/850,0,1)
  // A closed cabin muffles the slipstream. Keep it below asphalt tyre noise
  // even at top speed, with only a small change in tone as speed rises.
  const airSpeed=on?clamp(Math.abs(speed)/46,0,1):0
  // Behind the car it grows with the square of speed and meets the tyres near
  // 120 km/h. The level is a game choice, not a measurement.
  const wind=outside?.036*clamp(airSpeed*1.38,0,1)**2:(desktop?.0045:.0035)*airSpeed**1.5
  const punch=desktop&&!shifting?1+.24*load:1
  // Bring out the firing pulses under load. Back off at sustained high
  // speed, and leave idle, the shift cut and the overrun recording alone.
  const growl=on&&!shifting?clamp(effort,0,1)*clamp((rpm-1500)/1000,0,1)*(1-.35*airSpeed):0
  const moving=on?clamp(Math.abs(speed)/20,0,1):0
  const [level,band,spray]=tread.get(surface??'')??asphalt
  const water=wet?1:clamp(wetness,0,1)
  // Pad resonance peaks near a stop even when the tread is rolling freely.
  // Cut it at rest so holding the pedal cannot leave a standing whistle.
  const pace=Math.abs(speed)
  const pads=on&&braking&&!handbrake?.12*clamp(pace/1.4,0,1)/(1+(pace/6)**2):0
  const loose=spray<.5
  const brakeBand=loose?230+band*.48+moving*200:620+450*Math.min(Math.abs(speed)/16,1)+water*380
  return {
    rpm,firing,pipe,air,roughness,coast,growl,wind,windBand:outside?380+420*airSpeed:420+140*airSpeed,
    // Older dashboards resonate at idle, then settle above 1400 rpm.
    rattle:on?roughness*.089*clamp((1400-rpm)/550,0,1):0,
    level:on?.041+.014*coast+.064*effort*punch+.014*(rpm-idleRpm)/(redline-idleRpm):0,
    cutoff:580+firing*(3+(10+3*high)*effort),
    intake:on?.012+(.118+.028*high)*effort*punch*Math.min(1,rpm/3000):0,
    roll:level*Math.sqrt(moving),
    rollBand:band+moving*370,
    spray:(handbrake?.042:.024)*spray*moving*water,
    // The shared distance counter may advance several times in a slow
    // frame. Do not replay a backlog of knocks on resuming the game.
    knock:joints>lastJoints?(.27+.085*wheelImpact)*Math.sqrt(moving):0,
    // Brake friction is audible even when the tyres have grip.
    pads,padBand:2280+pipe*3+Math.min(12,pace)*22,
    brakeBand,brake:handbrake?(loose?.067:.095)*Math.sqrt(clamp(moving*2,0,1)):0,
    // Squeal only on a paved slide; handling.ts already sets skid to zero off the road.
    squeal:on?.088*(1-.32*water)*clamp(skid,0,1)**1.16:0,
    squealBand:830+1020*clamp(skid,0,1)+430*slip
  }
}

export function roadWetness(previous:number,rain:number,dt:number){
  return Math.max(rain,previous*Math.exp(-dt/38))
}
