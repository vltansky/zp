import type {Service} from './busNetwork.ts'

// Dated route photographs are listed in docs/trolleybuses.md. Alternate
// with the older body on every eligible line, using a bit shared by local
// traffic and replicated seeds. The mix does not reconstruct a timetable.
export function trolleyModel(s:Pick<Service,'line'|'trolleybus'>,seed:number){
  if(s.trolleybus){
    if(s.line.ref==='3'&&(seed&1)===0)return 'dnipro'
    if(s.line.ref==='8'&&(seed&1)===0)return 't2'
    if(s.line.ref==='14'&&(seed&1)===1)return 'laz'
  }
  return 'high'
}
