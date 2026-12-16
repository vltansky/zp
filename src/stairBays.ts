// Unplanned facades and their approach masks must agree on the same bay.
// The edge index refers to the original clockwise ring, including short edges.
export const facadeEntry=(count:number,index:number,edge:number)=>count>=5&&index%7===2&&edge%2===0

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
