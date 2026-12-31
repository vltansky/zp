import type {EntrancePlace} from '../place.ts'

export const palace=163560005
// Front chord between the two corners. Positive depth is towards the square.
export const piers=[[-20,1],[-14.5,3.5],[-8.7,5.1],[-2.9,5.8],[2.9,5.8],[8.7,5.1],[14.5,3.5],[20,1]] as const
export const pierWidth=(x:number)=>Math.abs(x)<3?1.32:1.08
export const place:EntrancePlace={name:'metalurhiv-palace',interiors:[[palace,({p})=>{
  const [[x,z],,,[endX,endZ]]=p,length=Math.hypot(endX-x,endZ-z),u=(endX-x)/length,v=(endZ-z)/length
  return {
    floor:()=>undefined,ceiling:()=>undefined,
    blocked(px,pz,r){
      const a=(px-x)*u+(pz-z)*v-length/2,d=(pz-z)*u-(px-x)*v
      // Keep the original footprint for vehicles. Walkers can cross the arcade.
      if(d<0||Math.abs(a)>length/2+r||r>.65)return
      return d<=r||piers.some(([s,t])=>Math.abs(a-s)<pierWidth(s)/2+r&&Math.abs(d-t)<.65+r)
    }
  }
}]]}
