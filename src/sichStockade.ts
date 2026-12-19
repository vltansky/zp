import {distance,nearest} from './geography.ts'
import {sichGateSites} from './sichGatePlan.ts'
import type {City,Point} from './types.ts'

// OSM wall 109161124, mapped palisade gates and tower approaches. Visual posts
// and physics share the same openings around both gates and tunnels.
const towerWays=[763037597,763037599]

export function sichStockade(city:City){
  const ring=city.areas.find(a=>a.type==='palisade')?.p
  const posts:Point[]=[], spans:[Point,Point][]=[]
  if(!ring)return {posts,spans}
  const approaches=city.roads.filter(r=>towerWays.includes(r.id))
  const gates=sichGateSites(city)
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    const n=Math.ceil(distance(a,b)/.29)
    let run:[Point,Point]|undefined
    for(let j=0;j<n;j++){
      const f=j/n,p:Point=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
      const gap=gates.some(({anchor,half})=>distance(anchor,p)<half+.12)||
        approaches.some(({p:[u,v]})=>distance(p,nearest(...p,u,v))<1.56)
      if(gap){run=undefined;continue}
      posts.push(p)
      // Adjacent posts overlap. Merge straight runs for physics and
      // start a new span at every opening and corner.
      if(run)run[1]=p
      else spans.push(run=[p,p])
    }
  }
  return {posts,spans}
}
