import type {City,Point} from './types.ts'

type GateLeaf=[hinge:Point,tip:Point]
interface Gate {
  anchor:Point
  center:Point
  posts:[Point,Point]
  leaves:[GateLeaf,GateLeaf]
  half:number
}

// OSM gate nodes 4253355782, 4253359291 and 4253359292 are also
// vertices of the palisade survey. Widths and door poses are estimates.
const mapped:[anchor:Point,half:number,open:boolean][]=[
  [[-2609.23,-748.29],2.1,true],
  [[-2710.36,-874.68],1.65,true],
  [[-2692.32,-892.18],1.35,false]
]
export const gatePostRadius=.2
export const gateLeafRadius=.095

export function sichGateSites(city:City):Gate[]{
  const ring=city.areas.find(a=>a.type==='palisade')?.p
  if(!ring)return []
  return mapped.flatMap(([anchor,half,open])=>{
    const [x,z]=anchor
    const i=ring.findIndex(([a,b])=>a===x&&b===z)
    if(i<0)return []
    const offset=([a,b]:Point):Point=>{
      const scale=half/Math.hypot(a-x,b-z)
      return [x+(a-x)*scale,z+(b-z)*scale]
    }
    const posts:[Point,Point]=[offset(ring.at(i-1)!),offset(ring[(i+1)%ring.length])]
    const center:Point=[(posts[0][0]+posts[1][0])/2,(posts[0][1]+posts[1][1])/2]
    const leaf=(hinge:Point,swing:number):GateLeaf=>{
      // Fold the leaves alongside the wall with room between their planks and
      // the palisade. The northern path ends at the gate, so its leaves meet.
      if(!open)return [hinge,center]
      const dx=hinge[0]-center[0],dz=hinge[1]-center[1]
      const angle=Math.atan2(dz,dx)+swing,span=Math.hypot(dx,dz)
      return [hinge,[hinge[0]+Math.cos(angle)*span,hinge[1]+Math.sin(angle)*span]]
    }
    return [{anchor,center,posts,leaves:[leaf(posts[0],.38),leaf(posts[1],-.38)],half}]
  })
}
