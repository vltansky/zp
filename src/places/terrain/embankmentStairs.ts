import type {FootFlight} from '../../roadOverpasses.ts'
import type {Point} from '../../types.ts'

// The south-east OSM stair axis terminates in the service street. Keep its
// bearing at the deck, then turn back on the building side of that axis.
export function foldedStairs(id:number,landing:Point,flight:FootFlight,height:(x:number,z:number)=>number){
  if(id!==162975660)return flight
  const {u,v,width}=flight,offset=width+.25,run=6.4
  const back:Point=[landing[0]-u*2.25,landing[1]-v*2.25]
  const toe:Point=[back[0]+v*offset,back[1]-u*offset]
  const base=height(...toe),rise=(flight.base+flight.rise-base)/2,count=Math.ceil(rise/.18)
  return {toe:[back[0]-u*run,back[1]-v*run] as Point,u,v,run,width,base:base+rise,rise,count,
    turn:{depth:1.8,offset,lower:{toe,u:-u,v:-v,run,width,base,rise,count}}}
}
