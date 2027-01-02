import type {EntrancePlace,Solid} from '../place.ts'

export const hall=164434000
export const stair={edge:1,center:.5,width:12,landing:4.05,count:4,rise:0,flare:0}
export const axes=[-5.1,-1.7,1.7,5.1],depth=3.39
export const place:EntrancePlace={name:'peremohy-24',toeAligned:[hall],approaches:[[hall,(b,push)=>{
  if(b.p.length!==4)return false
  push(1,stair,axes.map((x):Solid=>[x,depth,1.28,1.28]))
  return true
}]]}
