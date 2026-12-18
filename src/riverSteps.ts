import type {Building,Point} from './types.ts'

export const gagarinaId=119892507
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
}
