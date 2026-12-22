import type {MapDetail} from './mapDetail.ts'
import {Species} from './treeSurvey.ts'
import type {Point} from './types.ts'

type Planter = {p:Point; radius:number; height:number; tree:number}
export const collegePlanters:Planter[]=[
  {p:[934.6,176.3],radius:2.65,height:.42,tree:10.8},
  {p:[947.7,188],radius:2.2,height:.36,tree:8.5},
  {p:[967.6,205.45],radius:2.6,height:.41,tree:10.2},
  {p:[989.7,216.3],radius:2.92,height:.46,tree:11.4},
]

// The apron meets the pavilion landing and the service bend. Long walks
// leave the grass between the path, the mapped lane and the laboratory wall.
export const collegeWalks:Point[][]=[
  [[993.4,154.3],[1001.8,161.3],[1009.2,152.4],[1000.8,145.4]],
  [[987.5,150.7],[1006.55,166.55],[1007.6,165.3],[988.55,149.45]],
  [[974.4,140.2],[1047.6,49.6],[1049.55,51.15],[976.42,141.87]],
  [[1010.5,157.9],[1012.8,155.25],[1016.75,158.32],[1014.68,160.8]],
  [[1033.2,99.4],[1047.85,81.4],[1063.1,93.9],[1048.58,111.9]],
]

// Canopy groups are traced from the aerial view. The spring photographs
// establish the presence of birches, not the identity of each crown: the
// narrow crowns draw as birch, the broad ones as oak.
const {birch}=Species
export const collegeYardTrees:[number,number,number,number,number][]=[
  [984.6,135.1,9,birch,3.1],[993.3,125.3,9.7,birch,3.8],[1000,117.1,10.6,birch,3.4],
  [1006.7,108.4,8.5,birch,3],[1015.7,97.1,10.1,birch,3.7],[1022.9,88.2,9.2,birch,3.3],
  [1030.35,79,10.6,birch,3.6],[1040.3,67.25,8.1,birch,2.8],[1046.4,60,7.8,birch,3],
  [1013.9,137.8,10.9,0,4],[1021.35,140,11.9,0,4.25],[1033,130.6,9.5,birch,3.7],
  [1043.7,120.6,9.4,birch,3.75],[1054.95,110.6,11.7,0,4.1],
  [1023.9,158.8,10.1,0,3.4],[1032.3,167.25,12.8,0,4.1],
]

// Collision uses the outer rim at every detail level, including before its
// rendering cell loads. Ground sampling and arrows can still see the plaza.
export function collegePlanterAt(x:number,z:number,r=0){
  if(x<930-r||x>994+r||z<172-r||z>221+r)return
  return collegePlanters.find(b=>(x-b.p[0])**2+(z-b.p[1])**2<(b.radius+r)**2)
}

// The clean-up photos confirm planting by the rear walk. The bed edges
// are estimates inside its grass margin, clear of the mapped service lane.
export const collegeRearBeds:Point[][]=[
  [[1006.9,141.7],[1009.1,139.1],[1012.1,141.6],[1009.9,144.2]],
  [[1035.1,121.2],[1038.4,117.1],[1040.25,118.65],[1036.9,122.7]],
]

// OSM node 12531549876 is filtered out by access=no. Keep the mapped
// fence ends as hinges and fold the leaves inward along the service road.
// The same segments feed collision and every detail level.
export function collegeGate(details:MapDetail[]){
  const left=details.find(d=>d.id==='osm/w1354160776#0')?.p.at(-1)
  const right=details.find(d=>d.id==='osm/w1354160776#1')?.p[0]
  if(!left||!right||details.some(d=>d.id==='osm/n12531549876'||d.id==='college/gate/0'))return details
  const dx=(left[1]-right[1])/2,dz=(right[0]-left[0])/2
  return [...details,...[left,right].map((p,i):MapDetail=>({
    id:'college/gate/'+i,kind:'fence',fenceType:'metal_bars',height:1.9,
    p:[p,[p[0]-dx,p[1]-dz]]
  }))]
}
