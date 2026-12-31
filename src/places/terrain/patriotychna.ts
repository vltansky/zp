import type {DeckProfile} from '../../roadOverpasses.ts'
import type {Road} from '../../types.ts'

// The single stair continues the span straight south. The north footway
// has no steps, so meet its existing height with the last four slab panels.
export function patriotychnaDeck(br:Road,ends:[number,number],total:number,roads:Road[],height:(x:number,z:number)=>number):DeckProfile|undefined{
  if(br.id!==222387585||br.p.length!==2)return
  const step=roads.find(r=>r.id===56227923)
  if(!step||step.p.length!==2)return
  const [toe,landing]=step.p,[x,z]=br.p[0]
  if(landing[0]!==x||landing[1]!==z)return
  const len=Math.hypot(x-toe[0],z-toe[1]),run=len-1.75,base=height(...toe)
  // Both tram contacts (6.2 m) run under panels 3–4 of 8. Allow 0.65 m
  // for the slab and extra room for the grade and the wire chords.
  const top=height(x,z)+7.4,grade=(top-ends[1])/(total/2)
  const south=top-grade*total/4,rise=south+.17-base
  if(grade<=0||grade>.28||rise<=0||run<rise/.7)return
  ends[0]=south
  return {ends:[...ends],total,crests:[{s:total*3/8,half:total/8,top,grade}],
    stairs:{end:0,inline:true,flights:[{toe,u:(x-toe[0])/len,v:(z-toe[1])/len,run,width:step.w,base,rise,count:Math.ceil(rise/.18)}]}}
}
