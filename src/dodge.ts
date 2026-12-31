import type {Point} from './types.ts'

// How a driver in traffic reacts to a player's car on a collision course:
// steers aside for one coming head-on or from behind, brakes for one cutting
// across. Pure geometry; traffic.ts moves the car. See docs/traffic.md.
export type Threat={x:number;z:number;vx:number;vz:number;braking?:boolean}
type Road={a:Point;u:number;v:number;len:number;road:{w:number;oneway?:boolean|number}}
type Car={x:number;z:number;u:number;v:number;speed:number;seed:number;lane:Road}
// `act` is when the driver has understood, `again` when they may think again.
export type Dodge={
  act:number;again:number;until:number;front:boolean
  // Metres right of the axis to steer for, and how far to roll before stopping.
  way?:number;stop?:{x:number;z:number}
}
// Slower than this towards the car, a player is only manoeuvring.
const approach=5,closing=5
// Bumpers meet this much before the centres do.
const nose=4.3
// Centre lines closer than this will touch.
const contact=2.3
// Room a driver would like beside the player, and the most they swing out.
const berth=2.45,swing=3.2
const kerb=1.05
const share=(seed:number,k:number)=>Math.abs(Math.sin(seed*.0137+k)*43758.5453)%1
// Seconds before the crash at which this driver notices. Some look elsewhere.
const notice=(seed:number)=>share(seed,1)<.12?.7:1.4+share(seed,2)*.9
export const reaction=(seed:number)=>.1+share(seed,3)*.2

// Seconds until the player hits this car if neither turns, or undefined.
export function danger(c:Car,p:Threat){
  const rx=p.x-c.x,rz=p.z-c.z,far=rx*rx+rz*rz
  if(far>90*90)return
  // Coming up behind a slower player is the car's own business.
  const towards=-(rx*p.vx+rz*p.vz)
  if(towards<=0||towards*towards<approach*approach*far)return
  const wx=p.vx-c.u*c.speed,wz=p.vz-c.v*c.speed,w=wx*wx+wz*wz
  if(w<closing*closing)return
  const t=-(rx*wx+rz*wz)/w
  if(t<=0||t-nose/Math.sqrt(w)>notice(c.seed)*(p.braking?.5:1))return
  const mx=rx+wx*t,mz=rz+wz*t,across=Math.abs(p.vx*c.v-p.vz*c.u)/Math.hypot(p.vx,p.vz)
  const reach=contact+.9*across
  return mx*mx+mz*mz<reach*reach?t:undefined
}

// `free` tells whether the car could drive along that line, metres right of the axis.
export function choose(c:Car,p:Threat,t:number,usual:number,now:number,steers:boolean,free:(way:number,front:boolean)=>boolean):Dodge{
  const {a,u,v,road}=c.lane,pace=Math.hypot(p.vx,p.vz)
  const along=p.vx*u+p.vz*v,side=p.vz*u-p.vx*v,facing=along/pace
  const own=(c.z-a[1])*u-(c.x-a[0])*v,at=(p.z-a[1])*u-(p.x-a[0])*v
  const d:Dodge={act:now,again:now+.45,until:now+Math.max(.8,t+.35),front:facing<0}
  if(Math.abs(facing)<.6){
    // Cutting across: stop short if there is still room, else drive on out of it.
    const wait=(own-at)/side
    const ahead=(p.x-c.x)*u+(p.z-c.z)*v+along*wait-4.6
    if(ahead>c.speed*c.speed/15)d.stop={x:c.x+u*ahead,z:c.z+v*ahead}
    return d
  }
  if(!steers)return d
  const half=road.w/2,meet=at+side*t,need=berth+1.2*Math.sqrt(1-facing*facing)
  const right=Math.max(usual,half-kerb),left=Math.min(usual,road.oneway?kerb-half:1)
  // Over the centre line only when the player comes along the kerb.
  const over=!road.oneway&&d.front?Math.min(left,kerb-half):left
  const value=(way:number)=>Math.min(need,Math.abs(way-meet))-.12*Math.abs(way-own)-(way<left-.01?.5:0)
  let best=value(own)+.3
  for(const wish of [meet+need,meet-need,left,right]){
    const way=Math.max(over,usual-swing,Math.min(right,usual+swing,wish)),worth=value(way)
    if(worth>best&&free(way,d.front)){best=worth;d.way=way}
  }
  return d
}
