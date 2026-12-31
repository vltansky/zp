import {metalurhivBus} from './places/traffic/bus38.ts'
import type {Service} from './busNetwork.ts'

// What changes when the player drives something bigger than a car. The discs
// are those traffic.ts tests for the same body, so a gap the driver of the
// street could not use stays closed to the player too.
//   pull, stop: share of a car's engine and brakes. top: m/s, about 100, 80 and 60 km/h.
//   half: from the middle to the last disc. boom, lift: the chase camera.
export type Bulk={
  wheelbase:number;pull:number;stop:number;lock:number;top:number;mass:number;inertia:number
  discs:readonly number[];radius:number;half:number;boom:number;lift:number
}
export const shuttleDiscs=[-1.96,-.98,0,.98,1.96],coachDiscs=[-2.48,-1.24,0,1.24,2.48]
// ZiU-682: 11.84 m by 2.50 m, nine discs from bumper to bumper.
export const trolleyDiscs=[-4.67,-3.5,-2.33,-1.17,0,1.17,2.33,3.5,4.67]
export const shuttleRadius=1.01,coachRadius=1.17,trolleyRadius=1.25
// How they pull, stop and turn is a game choice, not a measurement.
const shuttle:Bulk={wheelbase:3.56,pull:.72,stop:.8,lock:1,top:28,mass:3,inertia:3.3,
  discs:shuttleDiscs,radius:shuttleRadius,half:1.96,boom:9.2,lift:1.9}
const coach:Bulk={wheelbase:3.52,pull:.5,stop:.66,lock:1,top:22,mass:9,inertia:12.5,
  discs:coachDiscs,radius:coachRadius,half:2.48,boom:10.6,lift:2.1}
const trolley:Bulk={wheelbase:6,pull:.44,stop:.6,lock:1.1,top:17,mass:11,inertia:12.2,
  discs:trolleyDiscs,radius:trolleyRadius,half:4.67,boom:14.5,lift:2.4}
// Local line -38 has a three-door diesel bus. Its route ID survives NPC
// snapshots as a regular coach, with no electric motor or overhead contact.
type Body=Pick<Service,'coach'|'trolleybus'>&{line?:{id:number}}
export const cityBus=(s:Body)=>s.coach&&s.line?.id===metalurhivBus.id
export const longBody=(s?:Body)=>s&&(s.trolleybus||cityBus(s))
export const bulkOf=(s:Body)=>longBody(s)?trolley:s.coach?coach:shuttle
