import {distance,inArea,nearest,size,type Cell,type World} from './geography.ts'
import {onPaving,pavement} from './pavement.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {parkWalks} from './parkWalks.ts'
import {streetFittings} from './streetFittings.ts'
import type {Point} from './types.ts'

const cache=new WeakMap<Cell,Point[]>()

// The area layer combines pitches and playgrounds. Only detailed
// equipment records distinguish a playground with free space under trees.
export function playTrees(w:World,c:Cell){
  const previous=cache.get(c)
  if(previous)return previous
  const sites:Point[]=[]
  cache.set(c,sites)
  if(!c.crowns||!c.areas.some(a=>a.type==='park'))return sites
  const plots=c.covers.filter(o=>o.kind==='playground'&&!o.estimated&&o.play?.length&&(!o.surface||o.surface==='grass'))
  if(!plots.length)return sites
  const {walks,margins}=pavement(w,c)
  for(const [x,z,h] of decodeCrowns(c.i,c.j,c.crowns)){
    if(h<7||!plots.some(o=>inArea(x,z,{type:'playground',p:o.p})))continue
    if(!c.areas.some(a=>a.type==='park'&&inArea(x,z,a)))continue
    if(c.covers.some(o=>o.kind==='pitch'&&inArea(x,z,{type:'pitch',p:o.p})))continue
    if(c.covers.some(o=>o.play?.some(t=>Math.hypot(x-t.x,z-t.z)<=4+Math.hypot(t.length,t.width)/2)))continue
    const p:Point=[x,z]
    if(w.wall(x,z,Math.max(3,h*.22))||w.wet(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))continue
    if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<=e.r.w/2+1.5))continue
    if(c.items.some(o=>distance(o.p,p)<3))continue
    if(parkWalks(w,c).some(t=>Math.hypot(x-t.x,z-t.z)<3))continue
    if(streetFittings(w,c).some(t=>Math.hypot(x-t.x,z-t.z)<3))continue
    sites.push(p)
  }
  return sites
}

// The 2009, 2013 and 2017 aerial frames show overlapping crowns in this court.
// Trunk positions and dimensions are estimates. Keep them in their streaming
// cells so both detail levels share one placement and collision owner.
const trehubenkaTrees=[
  [-701,-1272,11,9,2],
  [-705,-1279,12,10,0],
  [-690,-1289,11,9,2],
] as const
export function trehubenkaCourtCanopy(c:Cell){
  return c.i===-6&&(c.j===-10||c.j===-11)
    ?trehubenkaTrees.filter(([,z])=>Math.floor(z/size)===c.j)
    :[]
}
