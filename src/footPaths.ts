import {distance,nearest,size,type World,type Edge} from './geography.ts'
import {sidewalkBands} from './pavement.ts'
import {blockSidewalk,courtPaths,gateWalk,insideWalk,unlined} from './paths.ts'
import {neighbourWalks} from './nearby.ts'
import type {Point,Road} from './types.ts'

export type FootEdge=Edge & {source?:'courtyard'|'verge'|'block';chain?:FootEdge[]}
export function publicPath(r:Road){
  return !r.bridge&&r.footway!=='crossing'&&
    (r.type==='footway'||r.type==='pedestrian'||r.type==='path')
}
function strip(p:Point[],w:number,source:FootEdge['source']){
  const total=p.slice(1).reduce((s,b,i)=>s+distance(p[i],b),0)
  if(total<9)return []
  // Keep generated keys local. Neither the OSM graph nor rendered paths
  // should acquire new IDs when a pedestrian changes direction.
  const id=p.flat().reduce((seed,v)=>Math.imul(seed^Math.round(v*100),16777619),-2128831035)
  const r:Road={id,w,p,type:'footway'}
  const chain:FootEdge[]=[]
  let start=0
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],len=distance(a,b)
    if(len<.01)continue
    chain.push({a,b,len,r,start,total,source,chain})
    start+=len
  }
  return chain
}
const yards=new WeakMap<World,FootEdge[]>()
const blocks=new WeakMap<Road,FootEdge[]>()
const kerbs=new WeakMap<Edge,FootEdge[]>()
function sides(world:World,e:Edge){
  let list=kerbs.get(e)
  if(!list){
    list=sidewalkBands(world,e).flatMap(b=>strip([b.a,b.b],b.width,'verge'))
    kerbs.set(e,list)
  }
  return list
}
export function footPaths(world:World,p:Point,radius:number){
  const result:FootEdge[]=[],seen=new Set<Edge>(),local=new Set<Road>()
  for(let i=Math.floor((p[0]-radius)/size);i<=Math.floor((p[0]+radius)/size);i++){
    for(let j=Math.floor((p[1]-radius)/size);j<=Math.floor((p[1]+radius)/size);j++){
      for(const e of world.at(i,j).edges){
        if(seen.has(e))continue
        seen.add(e)
        if(distance(p,nearest(...p,e.a,e.b))>radius+16)continue
        if(publicPath(e.r))result.push(e)
        else if(unlined.has(e.r.id)&&e.r.w>5&&!local.has(e.r)){
          const r=e.r
          local.add(r)
          if(!blocks.has(r))blocks.set(r,[-1,1].flatMap(d=>strip(blockSidewalk(r,d),1.56,'block')))
          result.push(...blocks.get(r)!)
        }else if(e.len>=9)result.push(...sides(world,e))
      }
    }
  }
  if(Math.hypot(...p)<radius+298){
    if(!yards.has(world))yards.set(world,[
      ...[gateWalk,insideWalk,...courtPaths].flatMap(v=>strip(v,1.4,'courtyard')),
      ...neighbourWalks(world).flatMap(v=>strip(v.p,v.width,'courtyard'))
    ])
    result.push(...yards.get(world)!)
  }
  return result
}
