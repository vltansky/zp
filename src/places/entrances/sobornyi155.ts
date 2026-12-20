import {sobornyi155} from '../../quarter20.ts'
import type {EntrancePlace} from '../place.ts'

// Along Myru from the avenue corner, just past the five-storey section.
export const shopStart=16,shopWidth=18,shopDepth=3.15
export const place:EntrancePlace={
  name:'sobornyi-155',
  approaches:[[sobornyi155,({p},push)=>{
    const half=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1])/2
    push(0,undefined,[[shopStart+shopWidth/2-half,shopDepth/2,shopWidth,shopDepth]])
    return false
  }]]
}
