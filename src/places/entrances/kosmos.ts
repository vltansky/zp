import type {EntrancePlace,Solid} from '../place.ts'

// In the frame of the street wall, from its midpoint towards ATB.
// The separate silver booth adjoins the western end of the open shelter.
export const booth:Solid=[-1.5,10.05,4.15,2.4]
export const pharmacySteps={edge:1,center:.32525,landing:1.17,width:2.6,count:4,rise:0,flare:0}
export const place:EntrancePlace={name:'kosmos',toeAligned:[195056869],approaches:[[195056869,(_,push)=>{
  push(1,undefined,[booth])
  push(1,pharmacySteps)
  return true
}]]}
