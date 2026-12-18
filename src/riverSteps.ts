import type {Building,Point} from './types.ts'

export const gagarinaId=119892507
const riverStepsId=164447514
export const tileRed=0x8f3e42
export function riverSteps({id,p,levels}:Building){
  if(id===gagarinaId&&p.length===4&&levels===16){
    const [a,b,c,d]=p
    const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    // The archive fixes the high corner. The two rear setbacks are
    // estimates within the surveyed way, without a speculative new wing.
    const cuts=[0,.41,.69,1].map(t=>t===0?[a,d]:t===1?[b,c]:[mix(a,b,t),mix(d,c,t)])
    const counts=[10,13,16]
    return counts.map((floors,i)=>{
      const [l,r]=cuts[i],[u,v]=cuts[i+1]
      const party=new Map<Point,number>()
      if(i)party.set(l,counts[i-1])
      if(i<2)party.set(v,counts[i+1])
      return {ring:[r,v,u,l],floors,tone:0xdbcbb2,peak:mix(l,v,.5),pitch:0,party}
    })
  }
  if(id!==riverStepsId||p.length!==12||levels!==20)return
  // No. 78 is one OSM way. The re-entrant corners delimit the three
  // stepped volumes while preserving the entire collision footprint.
  const plans:[number[],number,number,number][]=[
    [[11,10,2,1,0],14,0xeadcae,2.75],
    [[10,9,8,4,3,2],17,0xe9d9ad,3.15],
    [[8,7,6,5,4],20,0xe6dcd2,3.3]
  ]
  return plans.map(([indices,floors,tone,pitch],section)=>{
    const ring=indices.map(i=>p[i])
    const peak:Point=[0,0]
    for(const [x,z] of ring){peak[0]+=x/ring.length;peak[1]+=z/ring.length}
    // Only the taller side draws the shared wall above the adjacent roof.
    const party=new Map<Point,number>()
    if(section!==2)party.set(p[section?8:10],floors+3)
    if(section!==0)party.set(p[section===1?2:4],floors-3)
    return {ring,floors,tone,peak,pitch,party}
  })
}
