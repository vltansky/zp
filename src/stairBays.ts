import type {Point} from './types.ts'

// Unplanned facades and their approach masks must agree on the same bay.
// The edge index refers to the original clockwise ring, including short edges.
export const facadeEntry=(count:number,index:number,edge:number)=>count>=5&&index%7===2&&edge%2===0

// Only unpinned openings can be discarded. The broad circle encloses the
// walking strip and saves repeated wall queries on an unobstructed facade.
export function clearThreshold(x:number,z:number,u:number,v:number,blocked?:(x:number,z:number,r:number)=>boolean){
  if(!blocked)return true
  const near=.46,far=1.77,radius=.32,mid=(near+far)/2
  if(!blocked(x-v*mid,z+u*mid,(far-near)/2+radius))return true
  const n=Math.ceil((far-near)/.1)
  for(let i=0;i<=n;i++){
    const d=near+i*(far-near)/n
    if(blocked(x-v*d,z+u*d,radius))return false
  }
  return true
}

// Use a half-open span so a shared corner belongs to only one wall.
export function entryOffsets(f:{x:number;z:number;u:number;v:number;length:number},openings?:Point[]){
  return (openings??[]).flatMap(([x,z])=>{
    const u=(x-f.x)*f.u+(z-f.z)*f.v
    return Math.abs((x-f.x)*f.v-(z-f.z)*f.u)<.29&&u>=0&&u<f.length?[u]:[]
  })
}

type Bay={x:number;span:number;entry:boolean}

// The landing surround and canopy are 2.49 m wide. Keep the door on the
// approach axis and distribute the remaining windows between stair strips.
export function stairBays(width:number,count:number,positions:number[]):Bay[]|undefined{
  if(!positions.length)return
  const pitch=width/count
  const half=1.4
  const bays:Bay[]=[]
  let start=0
  function fill(end:number){
    const length=end-start
    if(length<2.46)return
    const n=Math.max(1,Math.round(length/pitch))
    const span=length/n
    for(let i=0;i<n;i++)bays.push({x:start+(i+.5)*span,span,entry:false})
  }
  // OSM ring order is unrelated to the local wall axis. Narrow corners
  // and paired shop doors retain their original renderer.
  for(const x of positions.slice().sort((a,b)=>a-b)){
    if(x-half<start||x+half>width)return
    fill(x-half)
    bays.push({x,span:2*half,entry:true})
    start=x+half
  }
  fill(width)
  return bays
}
