import type {EntrancePlace,Solid} from '../place.ts'

export const theatre=164033407
export const stair={edge:0,center:.5,width:22,landing:3.2,count:6,rise:0,flare:0}
export const portico={axes:[-9.65,-5.79,-1.93,1.93,5.79,9.65],depth:1.85,base:1.1}
export const side={axes:[-6.6,-2.2,2.2,6.6],depth:.81,base:.91,center:25.4}
export const place:EntrancePlace={name:'youth-theatre',toeAligned:[theatre],approaches:[[theatre,(b,push)=>{
  const [x,z]=b.p[2],[a,c]=b.p[1],w=Math.hypot(a-x,c-z)
  push(0,stair,portico.axes.map((x):Solid=>[x,portico.depth,portico.base,portico.base]))
  push(1,undefined,side.axes.map((x):Solid=>[side.center-w/2+x,side.depth,side.base,side.base]))
  return true
}]]}
