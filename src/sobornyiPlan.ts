import type {Building,Point} from './types.ts'
import type {Frontage} from './storefronts.ts'

const office=60908472,forum=6368086,eco=179269646
// Survey endpoints follow the outward face winding, even if the raw
// building ring runs backwards. Both paving and weed exclusion use this list.
function apron(x:number,z:number,endX:number,endZ:number,depth:number){
  const a=Math.atan2(endZ-z,endX-x)
  return [(x+endX-depth*Math.sin(a))/2,(z+endZ+depth*Math.cos(a))/2,Math.hypot(endX-x,endZ-z),depth,a]
}
export const avenuePaving=[
  // Narrow tiled approach visible below the 2015 Tibet frontage.
  apron(765.4,123.3,757.5,117.1,4.4),
  [765.2,114.0,6,2.6,-.905],
  // Narrow paved entrances on the 2015–16 views of 175 and 181.
  apron(-260.9,-715.1,-285.1,-734.9,5.4),
  apron(-241.73,-698.49,-247.48,-703.85,8.3),
  apron(-591.5,-988.8,-620.8,-1013,2.6),
  // The shop walk at 153 is visible in the 2015 view. Its depth is estimated.
  apron(1103.73,403.11,1026.62,340.82,8),
  // Estimated paved strip opposite the Baburka stop. Its extent beyond frame 190 is unknown.
  [-501.31,-831.66,18,6.2,-.88583],
  apron(2543.51,1560.23,2465.6,1496.02,6.5),
  apron(2453.84,1481.3,2327.98,1382.66,6.5),
  apron(2498.51,1450.65,2584.98,1523.46,6.5),
  apron(2395.43,1340.88,2473.61,1403.54,14),
  apron(2341.33,1313.4,2379.77,1342.45,13),
  apron(-410.64,-934.4,-400.26,-925.55,8)
]
const streetEdges=new Map([[60908461,2],[office,2],[112577443,0],[forum,0],[eco,0]])
export const hasRetailWall=(id:number)=>streetEdges.has(id)
export function retailWall(b:Building,a:Point,end:Point){
  const index=streetEdges.get(b.id)
  return index!==undefined&&a===b.p[index]&&Math.abs(end[0]-a[0])>37
}

export interface Unit {sign?:string;x:number;w:number;name?:string;shop?:Frontage}

// Keep each mapped sign on its pin. Split larger gaps into unlabelled
// windows, so an interpolated tenancy never acquires a real shop name.
export function units(id:number,width:number,shops:Frontage[]){
  const anchors:Unit[]=shops.map(shop=>({x:shop.center,w:Math.max(8.9,shop.width),name:shop.name,shop}))
  if(id===forum)anchors.push({x:width*.5,w:14,name:'БІЗНЕС  ФОРУМ  ЦЕНТР'})
  if(id===eco)anchors.push({x:width*.41,w:12,name:'ECO TOWER'})
  anchors.sort((a,b)=>a.x-b.x)
  const row:Unit[]=[]
  let cursor=0
  function gap(end:number){
    const n=Math.max(1,Math.round((end-cursor)/6.7)),w=(end-cursor)/n
    if(w>1.4)for(let i=0;i<n;i++)row.push({x:cursor+(i+.5)*w,w})
  }
  for(const [i,a] of anchors.entries()){
    const left=Math.max(cursor,a.x-a.w/2)
    const right=Math.min(width,a.x+a.w/2,anchors[i+1]?(a.x+anchors[i+1].x)/2:width)
    gap(left)
    row.push({...a,x:(right+left)/2,w:right-left})
    cursor=right
  }
  gap(width)
  // Captions from the June 2017 corner photo decorate the existing bays.
  // Leave the OSM tenant index, doorway offsets and later shop pins intact.
  if(id===office){
    const last=row.at(-1),previous=row.at(-2)
    if(last&&!last.name)last.sign='ЦЕНТР'
    if(previous&&!previous.name)previous.sign='PEGASUS AIRLINES'
  }
  return row
}
