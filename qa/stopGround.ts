import {World,distance,size} from '../src/geography.ts'
import type {Cell} from '../src/geography.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import {stopWalks} from '../src/stopWalks.ts'
import {paint} from '../src/groundGrid.ts'
import {looseRoad} from '../src/roadFinish.ts'
import type {Point,City} from '../src/types.ts'

export function inspect(input:City){
  const w=new World(input),flow=new FootTraffic(w)
  const stops=[...w.cells.values()].flatMap(c=>c.details).filter(s=>s.kind==='bus_stop')
  const paths:{id:string;seed:number;points:Point[]}[]=[]
  for(const s of stops){
    const [x,z]=s.p[0],yaw=s.angle!
    flow.reset({x:x+17*Math.cos(yaw),z:z+17*Math.sin(yaw),yaw,drive:false})
    for(const walker of flow.people){
      if(walker.stop!==Number(s.id.slice(5)))continue
      const points:Point[]=[[walker.x,walker.z]]
      let e=walker.edge
      while(e.access){points.push(e.b);e=e.access.edge}
      if(!looseRoad(e.r))paths.push({id:s.id,seed:walker.seed,points})
    }
  }
  // Standalone shelters have no simulated boarding queue. Check their
  // approach paint separately so it cannot inflate passenger coverage.
  const routes=paths.length
  for(const c of w.cells.values())for(const s of c.details){
    if(s.kind!=='shelter')continue
    const links=stopWalks(w,c).filter(b=>distance(b.a,s.p[0])<5)
    for(const [seed,{a,b}] of links.entries())paths.push({id:s.id,seed,points:[a,b]})
  }
  const canvas=new OffscreenCanvas(1,1)
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  return [8,3,1].map((res,lod)=>{
    let active:Cell|undefined
    const gaps=[]
    for(const {id,seed,points} of paths){
      let bare=0,longest=0
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],d=distance(a,b),n=Math.ceil(d/.14)
        for(let k=0;k<n;k++){
          const x=a[0]+(b[0]-a[0])*(k+.5)/n,z=a[1]+(b[1]-a[1])*(k+.5)/n
          const c=w.near(x,z)
          if(active!==c){paint(w,c,lod,canvas);active=c}
          // The mask has a one metre gutter on all sides. Ignore mixed
          // pixels at the joins and measure consecutive bare soil in metres.
          const u=Math.floor((x-c.i*size+1)*res),v=Math.floor((z-c.j*size+1)*res)
          const [r,g,blue]=ctx.getImageData(u,v,1,1).data
          bare=r>75&&g+blue<80?bare+d/n:0
          longest=Math.max(longest,bare)
        }
      }
      if(longest>=.7)gaps.push({id,seed,longest})
    }
    return {lod,stops:stops.length,paths:routes,approaches:paths.length-routes,gaps}
  })
}
