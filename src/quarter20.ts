import type {Building,City,Point,Road} from './types.ts'

export const lyceum79=164362734
export const lyceum79Campus='w164362735'
export const lyceum79Gate:Point=[784.17,427.155]
export const lyceum79Stair={edge:7,center:.094,width:3.28,landing:1.42,count:5,rise:0}

// The left bay in the street photo is offset from the central gate. The
// separate courtyard route passes the northwest wing instead of the stairs.
export const lyceum79FrontWalk:Point[]=[[782.62,429.1],lyceum79Gate,[786.8,423.9],[775.7,413.7],[776.1,400]]
export const lyceum79YardWalk:Point[]=[[775.7,413.7],[768.7,399.5],[777.1,379.7],[798.2,366.4]]
export const lyceum79Court:Point[]=[
  [789.7,369],[804.6,349],[811,337.7],[826.6,331],[846.4,334.2],
  [858.4,350.4],[865.1,361.6],[842.8,384.3],[826.5,395.2],[801.5,380.4]
]
export const lyceum79RearPad:Point[]=[
  [795.5,384],[805.2,381.4],[827.8,395],[832.3,406.5],[815,411.2],[796.5,396.3]
]
export const lyceum79Spruces:[x:number,z:number,height:number,diameter:number][]=[
  [793.8,419.9,10.4,6.0],[801.3,425.7,10.8,6.2],[808.3,431.2,10.5,6.3],
  [815.4,436.8,9.5,5.9],[821.6,441.8,9.1,5.7]
]
export const lyceum79Annexes=[-1643627341,-1643627342]

// Both low roofs are visible in the 2013 aerial and from the yard in 2019.
// Their outer walls are fitted back from the visible eaves.
const annexes:Building[]=[
  {id:lyceum79Annexes[0],type:'yes',levels:1,roof:'hipped',
    p:[[787.15,379.72],[791.22,374.61],[804.42,385.14],[800.41,390.34]]},
  {id:lyceum79Annexes[1],type:'yes',levels:1,roof:'hipped',
    p:[[817.2,403.72],[821.47,398.35],[834.68,408.92],[830.4,414.3]]}
]

const firstWalk=-1643627280
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Fit the exposed courtyard-side runs to both flights. Close the small
// gaps under the canopy without extending the walks through a parcel line.
const walks=[
  walk(0,2.1,[[872.2,281],[887,262.3],[897.1,249],[916,264.3],[934,278.7]]),
  walk(1,2.35,[[934,278.7],[922.1,295],[909.3,310],[896.8,322.9],[890,326.5]]),
  walk(2,1.95,[[872.2,281],[860.5,298.8],[865.7,310]])
]
export const sobornyi155Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [887.5,277.1,8.5,7.0],[898,266.2,9.9,7.4],[901.7,289.9,10.2,7.6],
  [879,296.7,9.4,7.6],[872.7,310.4,9.5,7.4],[887.4,314.9,8.1,6.2],
  [860,345.6,8.7,6.7],[870.2,357.3,8.9,7.2],[876.7,367.8,9.1,7.1]
]

export function addQuarter20(city:City):City{
  return {...city,
    buildings:city.buildings.some(b=>b.id===lyceum79)&&!city.buildings.some(b=>b.id===lyceum79Annexes[0])
      ?[...city.buildings,...annexes]:city.buildings,
    roads:city.buildings.some(b=>b.id===164362728)&&!city.roads.some(r=>r.id===firstWalk)
      ?[...city.roads,...walks]:city.roads}
}
