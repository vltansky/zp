import {distance,isDrive,isRail,nearest,type World} from './geography.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {inCrossing} from './crossings.ts'
import {platform} from './platforms.ts'
import {pavilionFrame,pavilionWalls,poliakMarker,stopFixtures} from './stopFixtures.ts'
import type {Item,Point} from './types.ts'

function usable(w:World,stop:MapDetail){
  const at=frame(stop),[center]=stop.p
  const cell=w.near(...center)
  if(cell.covers.some(d=>['shelter','bus_stop','gate','signal'].includes(d.kind)&&distance(d.p[0],center)<5.7))return false
  if(w.city.places.some(p=>distance(center,nearest(...center,p.p,p.target))<3.5))return false
  const clear=(point:Point,r:number)=>{
    const [x,z]=point
    if(w.wall(x,z,r)||w.wet(x,z))return false
    if(cell.crossings.some(c=>inCrossing(c,x,z,r)))return false
    return !cell.edges.some(e=>(isDrive(e.r)||isRail(e.r))&&distance(point,nearest(x,z,e.a,e.b))<e.r.w/2+r)
  }
  if(!clear(center,.54))return false
  for(const {u,v,radius} of stopFixtures(stop)){
    if(!clear(at(u,v),radius+.22))return false
  }
  if(stop.stop?.shelter||stop.stop?.bench){
    for(const u of [-1.65,0,1.65])if(!clear(at(u,-.4),.67))return false
  }
  return true
}

// A player can get caught between the pole and the front shelter post
// when both straddle the same footway. Keep the photographed marker at
// Poliaka and change only the offset of estimated poles, never the stop.
function clearSign(w:World,stop:MapDetail){
  if(!stop.stop?.shelter||poliakMarker(stop))return stop
  const post=pavilionWalls(stop).find(f=>f.u>0&&f.v===pavilionFrame.front)
  if(!post)return stop
  const sign=stopFixtures(stop).find(f=>f.kind==='sign')
  if(!sign)return stop
  const at=frame(stop),front=at(post.u,post.v),p=at(sign.u,sign.v)
  if(distance(front,p)>=.64+post.radius+sign.radius)return stop
  const walks=w.near(...p).edges.filter(e=>!e.r.bridge&&['footway','pedestrian','path'].includes(e.r.type))
  if(!walks.some(e=>distance(p,nearest(...p,e.a,e.b))<.32+sign.radius&&
    distance(front,nearest(...front,e.a,e.b))<.32+post.radius))return stop
  const q=at(sign.u,pavilionFrame.back),inset={...stop,insetSign:true}
  if(walks.some(e=>distance(q,nearest(...q,e.a,e.b))<.32+sign.radius))return stop
  return usable(w,inset)?inset:stop
}

// Reviewed alternatives for obstructed platforms, in metres from the
// normal setback. Pin them to the surveyed way so a remap cannot reuse
// them on another street. The two M-18 nodes mark vehicles, not poles.
const alternatives=new Map<number,[way:number,extra:number,shift?:number,side?:1|-1]>([
  [1461011200,[522825404,0,0,1]],
  [3901484928,[905903501,0,0,-1]],
  [1735563374,[23545404,-.5]],
  [3048499378,[47895650,-3.5]],
  [3048499380,[47895658,-2.5]],
  [13153140565,[82377617,.5]],
  [13252537198,[1444303324,4,-5.5,1]],
  [13690495083,[1226933680,2,-4.5]],
  [13695258539,[1226951299,-3.5]],
])

export function planStop(w:World,node:Item,stops:Item[]):MapDetail|undefined {
  const {edge,d,q}=w.street(...node.p,false,true)
  if(!edge||edge.r.bridge||d>edge.r.w/2+20)return
  const [x,z]=node.p
  const dx=(edge.b[0]-edge.a[0])/edge.len,dz=(edge.b[1]-edge.a[1])/edge.len
  // Use a named companion or a reviewed local reconstruction only if
  // equipment is unknown. An explicit no always wins.
  const paired=!!node.name&&stops.some(n=>n!==node&&n.name===node.name&&n.stop?.shelter&&distance(n.p,node.p)<165)
  const shelter=node.stop?.shelter??(paired||!!platform('stop/'+node.node))
  const stop={...node.stop,shelter,bench:node.stop?.bench??shelter}
  const setback=stop.shelter?2.28:stop.bench?1.68:1.12
  const offset=Math.max(0,edge.r.w/2+setback-d)
  // Some OSM platforms are vertices of a wide one-way road. Rounding
  // leaves centimetres of noise, which cannot determine the boarding side.
  // prepare.py normalises reversed ways. In south-positive Z, right is +1.
  const onAxis=edge.r.oneway&&d<.05&&offset>6&&node.stop?.shelter
  const alt=node.node===undefined?undefined:alternatives.get(node.node)
  const reviewed=alt?.[0]===edge.r.id?alt:undefined
  const side=reviewed?.[3]??(onAxis||(z-q[1])*dx-(x-q[0])*dz>0?1:-1)
  const angle=Math.atan2(-side*dz,-side*dx)
  // Prefer the surveyed location. A short search along the verge handles
  // platforms inside an estimated road width without changing the mapped side.
  // For an axial marker only the along-kerb shift is an adjustment.
  // Crossing the half-width of the carriageway is mandatory.
  const shifts=onAxis?[0,1.8,-1.8,3.6,-3.6,5.4,-5.4]:[0,1.8,-1.8,3.6,-3.6]
  const attempts=shifts.map(shift=>({shift,move:offset,fallback:false}))
  if(reviewed&&d+offset+reviewed[1]>=edge.r.w/2+setback-.001)
    attempts.push({shift:reviewed[2]??0,move:offset+reviewed[1],fallback:true})
  for(const {shift,move,fallback} of attempts){
    const p:Point=[x-side*dz*move+shift*dx,z+side*dx*move+shift*dz]
    if(!fallback&&!onAxis&&distance(p,node.p)>6)continue
    const detail:MapDetail={kind:'bus_stop',id:'stop/'+node.node,p:[p],angle,name:node.name,surface:stop.surface,stop}
    if(!usable(w,detail))continue
    // The longer search may put the roof beside a kiosk. Keep a gap
    // along the entire short edge, including the unsupported corners.
    if(onAxis||(fallback&&shelter)){
      const at=frame(detail)
      if([-2.3,2.3].some(u=>[-.8,0,.8].some(v=>w.wall(...at(u,v),.46))))continue
    }
    return clearSign(w,detail)
  }
}

// A pole alone is not evidence of concrete. Keep a dirt shoulder only
// when neither a structure nor a nearby public path implies an apron.
export function earthShoulder(world:World,s:MapDetail){
  if(s.kind!=='bus_stop'||s.stop?.shelter||s.stop?.bench||s.surface)return false
  const p=s.p[0],road=world.street(...p,false,true).edge?.r
  if(road?.surface!=='ground'&&road?.surface!=='dirt')return false
  return !world.near(...p).edges.some(e=>!e.r.bridge&&
    (e.r.type==='footway'||e.r.type==='pedestrian'||e.r.type==='path')&&
    distance(p,nearest(...p,e.a,e.b))<10)
}

// Ground paint and vegetation share the narrow apron extension. Longer
// gaps can reach another road, so they stay under the pedestrian plan.
export function kerbGap(w:World,r:MapDetail,depth:number){
  if(r.portal||r.kind==='waste_disposal')return 0
  const {d,edge}=w.street(...r.p[0],false,true)
  const gap=d-(edge?.r.w??0)/2
  return gap>depth/2&&gap<8?gap:0
}
