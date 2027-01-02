// Ground floors painted over grooved render, usually below bare brick. Read on the
// August 2016 street panoramas, one block at a time: docs/block-walls.md
// Edges count the original footprint. The side facing the street was seen; the
// short ends beside it are assumed to carry the same coat, the yards keep their original finish.
// Tones are read by eye from shaded pictures.
export type GroundCoat={edges:readonly number[];tone:number;base:number;grooved:boolean}
// The Honcharenka side of Zhabotynskoho 25/17 is grey, its street side green.
const honcharenka:GroundCoat={edges:[0],tone:0x8b919a,base:0x7c8086,grooved:true}
const painted=new Map<number,GroundCoat>([
  [112577456,{edges:[2],tone:0x999996,base:0x696966,grooved:true}], // Honcharenka 10-А, below grey render
  [164362731,{edges:[7,6],tone:0x8ba191,base:0x6f8c7b,grooved:true}], // Zhabotynskoho 25/17
  [164362733,{edges:[7,0,6],tone:0x9da1a4,base:0x85868a,grooved:true}], // 27
  [60908585,{edges:[3,0,2],tone:0x946f66,base:0xab958b,grooved:true}], // 29
  [312042791,{edges:[5,0],tone:0x796c62,base:0x734b46,grooved:true}], // 33
  [164367210,{edges:[4,5,3],tone:0x796c62,base:0x734b46,grooved:true}], // Prymachenko 6
  [60908485,{edges:[3,2],tone:0x919494,base:0x6c4a45,grooved:true}], // Zhabotynskoho 35
  [60908555,{edges:[0,1,3],tone:0x727984,base:0x55575b,grooved:true}], // Prymachenko 3
  [60908538,{edges:[2,1,3],tone:0x87655a,base:0x6c4d47,grooved:true}], // Prymachenko 4
  [514250550,{edges:[0,5],tone:0x896157,base:0x77544c,grooved:true}], // Stalevariv 49
  [1486400478,{edges:[0,1,3],tone:0x6a5450,base:0x5b413c,grooved:true}], // Pivdennoukrainska 3
  [60908589,{edges:[0,1,3],tone:0xb5a694,base:0xa19383,grooved:false}] // Myru 5
])
// Only the plinth is painted.
const plinths=new Map([
  [162939759,0x6e514b], // Myru 20
  [164356359,0x724d47], // Prymachenko 10
  [1381090118,0x987568], // Prymachenko 5
  [47497165,0x9c9272], // Patriotychna 40
  [722316047,0xa89a75] // Zhabotynskoho 39
])
export const groundCoats:ReadonlyMap<number,GroundCoat>=painted
export function groundCoat(id:number,edge:number){
  if(id===164362731&&edge===0)return honcharenka
  const coat=painted.get(id)
  return coat?.edges.includes(edge)?coat:undefined
}
// Paint stops at the surveyed corner. See docs/places/baburka-panels.md.
const streetBases=new Map<number,readonly [edge:number,tone:number]>([
  [112260616,[4,0x636d77]],[200241930,[3,0x983f32]],[1541094823,[1,0x366488]]
])
export const paintedPlinth=(id:number,edge:number)=>{
  const side=streetBases.get(id)
  return side?.[0]===edge?side[1]:groundCoat(id,edge)?.base??plinths.get(id)
}
