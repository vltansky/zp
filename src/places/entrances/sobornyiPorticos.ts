import type {EntrancePlace,Solid} from '../place.ts'

// Footprints include the plinth. The canopy above keeps the central approach open.
export const club:Solid[]=[-2.1,-.7,.7,2.1].map(x=>[x,Math.abs(x)>1?.73:1,.56,.56])
export const offices:Solid[]=[-5.68,-1.89,1.89,5.68].map(x=>[x,.94,1.04,.94])
export const place:EntrancePlace={
  name:'sobornyi-porticos',
  approaches:[
    [3999289,(_,push)=>{push(4,undefined,club);return true}],
    [163552853,(_,push)=>{push(5,undefined,offices);return true}]
  ]
}
