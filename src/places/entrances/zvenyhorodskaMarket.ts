import type {EntrancePlace} from '../place.ts'
import {arcade,rows} from '../scenery/zvenyhorodskaMarket.ts'

const {length,half,local,at}=rows[0]
export const shades=[[-3.2,0xad8967],[1,0x368fc3]] as const
export const depth=3.6
export const place:EntrancePlace={name:'zvenyhorodska-market',
  approaches:[[rows[6].building.id,(_,push)=>{
    push(2,undefined,shades.map(([s])=>[s,depth,1.6,.8]))
    return true
  }]],
  interiors:[[arcade,(building,height)=>{
    const floor=height(...at(length/2,0))
    return {
      shelters:[{corners:building.p,floor,roof:floor+2.5}],
      floor:()=>undefined,
      ceiling(x,z){
        const [s,d]=local(x,z)
        if(s>=0&&s<=length&&Math.abs(d)<half)return floor+2.45
      },
      blocked(x,z,r){
        const [s,d]=local(x,z)
        return s>-r&&s<length+r&&Math.abs(d)<half+r&&(r>.8||Math.abs(d)>half-1-r)
      }
    }
  }]]
}
