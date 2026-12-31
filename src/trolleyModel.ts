import type {Service} from './busNetwork.ts'

// Both three-door bodies worked line 3 in 2015. The mix is representative,
// not a timetable. Use the low bit shared by local and replicated seeds.
export const dniproT103=(s:Pick<Service,'line'|'trolleybus'>,seed:number)=>
  !!s.trolleybus&&s.line.ref==='3'&&(seed&1)===0
