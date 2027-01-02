import {telemetry} from '../telemetry.ts'
import type {Result} from './types.ts'

/** How far people get with the free shift, `zp_use` `shift:<step>`. Each step counts once per page load. */
export function shiftMeter(send:(step:string)=>void){
  const sent=new Set<string>()
  let shifts=0
  const step=(name:string)=>{if(!sent.has(name)){sent.add(name);send(name)}}
  return {
    shown:()=>step('shown'),
    start(){step(shifts++?'again':'start')},
    /** After every stop of the route. */
    served(stops:number,trip:number){
      if(stops>=3)step('three-stops')
      if(trip>=3)step('third-trip')
    },
    /** `quit` is a shift nobody paid for, or one left by a jump on the map. */
    end({takings,walkout}:Pick<Result,'takings'|'walkout'>,jumped=false){
      const how=walkout?'walkout':jumped||!takings?'quit':'finish'
      step(how)
      return how
    }
  }
}
export const shiftSteps=shiftMeter(step=>telemetry?.used('shift',step))
