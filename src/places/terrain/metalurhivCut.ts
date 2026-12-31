import {distSegSq,type World} from '../../geography.ts'
import type {Point,Road} from '../../types.ts'

// The through rail and the eastbound carriageway share a node in the
// planar map. Both road decks retain their surveyed bank elevations.
// See docs/places/metalurhiv-cut.md for the historical account and estimates.
const joint:Point=[79,-1525.09]

// On the mapped approaches the paths pass outside the narrow road meshes.
// Carry each across on the outer pavement, clear of both rows of guard rails.
// Preserve the endpoints where these paths join the surrounding street graph.
export function metalurhivWalk(r:Road):Road{
  if(r.id===1436222638&&r.p.length===7){
    const [a,b,c]=r.p
    return {...r,p:[a,b,c,[57.43,-1520.34],[92.17,-1569.26],r.p[6]]}
  }
  if(r.id===1444721766&&r.p.length===2){
    const [a,b]=r.p
    return {...r,p:[a,[94.58,-1538.05],[82.38,-1522.43],[71.62,-1509.03],b]}
  }
  return r
}

// The navigation line continues over the rail. Its middle section already
// has a concrete walkway on the deck, so stamp only the paths on land.
export function bankPaths(r:Road){
  if(r.id===1436222638&&r.p.length===6)return [r.p.slice(0,4),r.p.slice(4)]
  if(r.id===1444721766&&r.p.length===5)return [r.p.slice(0,2),r.p.slice(3)]
}

const rail=(r:Road)=>r.type==='rail'&&(r.id===36901556||r.id===965219127)
const range2=(x:number,z:number)=>(x-joint[0])**2+(z-joint[1])**2

// Canopy peaks on the bank were producing trunks through the bridge.
// Clear both decks and the rail bed on either side of the bend.
export function onMetalurhivBed(w:World,x:number,z:number){
  if(Math.abs(z-joint[1])>=200||Math.abs(x-joint[0])>=140)return false
  const range=range2(x,z)
  if(range>=200*200)return false
  const width=range<35*35?13:5.3
  return w.near(x,z).edges.some(e=>rail(e.r)&&distSegSq(x,z,e.a,e.b)<width*width)
}

const smooth=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)

export function metalurhivCut(roads:Road[],base:(x:number,z:number)=>number){
  const tracks=roads.filter(rail)
  if(!tracks.length||!roads.some(r=>r.id===965219126&&r.bridge))return base
  const spans=tracks.flatMap(r=>r.p.slice(1).map((b,i)=>({a:r.p[i],b})))
    .filter(s=>distSegSq(...joint,s.a,s.b)<200*200)
  const floor=base(...joint)-6.8
  return (x:number,z:number)=>{
    const y=base(x,z)
    if(Math.abs(z-joint[1])>=200||Math.abs(x-joint[0])>=140)return y
    // The two long approaches fade back into the original grade clear of
    // any other road. Keep the ballast flat through the bend, including
    // the four-metre terrain triangles straddling both rail heads.
    const range=Math.sqrt(range2(x,z))
    if(range>=200)return y
    let nearest=13*13
    for(const s of spans)nearest=Math.min(nearest,distSegSq(x,z,s.a,s.b))
    if(nearest>=13*13)return y
    return y+Math.min(0,floor-y)*smooth((13-Math.sqrt(nearest))/8)*smooth((200-range)/172)
  }
}
