import type {Point} from './types.ts'

// The clear patch by No. 58 appears in both summer frames. Its pale
// shoulder narrows toward the small building, with a grassy strip above it.
export const damYards58Court:Point[]=[
  [756,-149],[762,-157],[772,-154],[774,-146],[784,-146],[792,-139],
  [789,-133],[789,-121],[784,-116],[779,-121],[780,-133],[773,-138],[762,-138],
]

// The hotel was being rebuilt during the game period. Keep the shared
// extent of exposed ground without guessing at equipment or site boundaries.
export const damYards202Soil:Point[]=[
  [697,-65],[706,-72],[718,-71],[729,-66],[741,-64],[751,-58],
  [750,-47],[747,-36],[739,-33],[729,-41],[719,-49],[706,-57],
]

// Both summer photographs show the same warm, sloped roof on this low block.
export const damYards17Roofs=new Map([[312042967,0xb45c3c]])

// Positions and sizes approximate persistent crown groups on the archive
// frames. Existing walks retain priority when placing the stems.
const crowns=[
  [734,-169,12,10,2],[747,-129,11,9,0],[751,-121,12,9,2],
  [798,-145,12,10,2],[808,-124,13,10,0],[795,-103,12,9,2],
  [777,-61,12,10,2],[719,-83,12,10,0],
] as const

export function damYards17Trees({i,j}:{i:number,j:number}){
  if(i<5||i>6||j< -2||j> -1)return []
  return crowns.filter(([x,z])=>Math.floor(x/128)===i&&Math.floor(z/128)===j)
}

export const zelinskoho5=117691342
export const zelinskohoPierRadius=.32

const streetFences=new Set(['osm/w117691349#0','osm/w117691350#2'])

// The 2016 panorama shows stone piers in the two street-facing spans.
// Keep the existing fence centrelines and leave other branches as mapped.
export function zelinskohoFence(id:string,[a,b]:Point[]){
  if(!streetFences.has(id))return
  const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3.9)
  return Array.from({length:count+1},(_,i):Point=>[
    a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count,
  ])
}

export function zelinskohoOwnsPier(id:string,index:number,count:number){
  // Both OSM spans meet at one pier. Only the southern span starts there.
  return id!=='osm/w117691350#2'||index<count-1
}
