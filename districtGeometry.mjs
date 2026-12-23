import {size,key} from './src/grid.ts'

// Keep paths, collision proxies and the conducting wire pairs resident.
// Yard and signal planning inspect them across districts, before drawing.
export function splitGeometry(city,add){
  const g=city.surveyIndex?.geometry
  if(!g)return
  const cells=new Map()
  function cell(i,j){
    const k=key(i,j)
    if(!cells.has(k))cells.set(k,{i,j,patch:{}})
    return cells.get(k).patch
  }
  const at=(x,z)=>cell(Math.floor(x/size),Math.floor(z/size))
  g.bulbs.forEach((p,n)=>(at(...p).bulbs??=[]).push([n,p]))
  for(const [i,j,ties] of g.trams)cell(i,j).trams=ties
  for(const [edge,spans] of g.wires.edges)spans.forEach(({poles},span)=>{
    // A mast owns its half of a tie, even when the opposite mast streams
    // separately. Keep exceptional out-of-order platform poles in core.
    if(poles.some((p,n)=>n&&p.t<=poles[n-1].t))return
    for(const pole of poles)(at(pole.x,pole.z).poles??=[]).push([edge,span,pole])
  })
  const remote=new Set(),moved=new Set()
  for(const {i,j,patch} of cells.values()){
    if(!add(i,j,patch))continue
    remote.add(key(i,j))
    for(const [,,pole] of patch.poles??[])moved.add(pole)
  }
  if(!remote.size)return
  for(const [,spans] of g.wires.edges)for(const span of spans)span.poles=span.poles.filter(p=>!moved.has(p))
  g.trams=g.trams.filter(([i,j])=>!remote.has(key(i,j)))
  g.bulbRanks=[]
  g.bulbs=g.bulbs.filter(([x,z],n)=>{
    if(remote.has(key(Math.floor(x/size),Math.floor(z/size))))return false
    g.bulbRanks.push(n)
    return true
  })
}
