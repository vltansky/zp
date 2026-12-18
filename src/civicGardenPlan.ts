import type {Point} from './types.ts'

// Festival's mapped fountain is a point. Fit its sides to the square's
// paving axes and leave the outer path clear around the whole rim.
export const festivalHalf=13.8
export const festivalYaw=-Math.atan2(.629,.777)
export const isFestivalBasin=(x:number,z:number)=>Math.hypot(x-2128.81,z-1343.76)<1
export const gardenCenter:Point=[2450,939]
export const gardenRadius=7
const gardenRing=13
export const gardenArcs=Array.from({length:4},(_,i)=>{
  const start=.1+Math.PI*i/2+.145
  const span=Math.PI/2-.29
  return Array.from({length:17},(_,j):Point=>{
    const angle=start+j*span/16
    return [gardenCenter[0]+gardenRing*Math.cos(angle),gardenCenter[1]+gardenRing*Math.sin(angle)]
  })
})

export function insideGardenBed(x:number,z:number){
  const dx=x-gardenCenter[0],dz=z-gardenCenter[1]
  if(Math.abs(dx)>14||Math.abs(dz)>14)return false
  const r=Math.hypot(dx,dz)
  return r<gardenRadius+.4||Math.abs(r-gardenRing)<1.1&&Math.cos(4*(Math.atan2(dz,dx)-.1))<Math.cos(.58)
}
