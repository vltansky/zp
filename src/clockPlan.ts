import type {Building,Point} from './types.ts'

export type ClockBank={count:number;pairs:number[];turn?:boolean;streetView?:boolean}
// OSM 92417267 also contains the tower footprint and recessed clock portal.
// Only the street walls and two short returns use the paired pilasters.
// The sequence beyond the views of November 2025 is interpolated.
const banks=new Map<number,ClockBank>([
  [9,{count:29,pairs:[0,4,9,13,18,23,27],streetView:true}],
  [8,{count:4,pairs:[0],turn:true}],
  [6,{count:4,pairs:[2],turn:true}],
  [5,{count:16,pairs:[0,5,10,14]}],
  [4,{count:6,pairs:[3]}]
])

// Index from the clock corner so extending the far end keeps the two
// photographed rows in place. Gaps are windows without a platform.
const enclosed=new Set([1,5,9,15])
const rail=new Set([0,4,10,14])
const lower=new Set([0,5,9,11])
export function balconyState(plan:ClockBank,i:number,j:number){
  const bay=plan.count-1-i
  if(!plan.streetView||bay>15||j<2)return
  if(j===2)return lower.has(bay)?'glass':'window'
  return enclosed.has(bay)?'glass':rail.has(bay)?'rail':'window'
}

export function clockBanks(b:Building,a:Point,end:Point){
  if(b.id!==92417267)return
  const edge=b.p.indexOf(a)
  if(b.p[edge-1]===end)return banks.get(edge)
}
