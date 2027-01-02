import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inArea,isDrive,nearest,distance,key,World,type Cell} from '../src/geography.ts'
import {withTownSquares} from '../src/places/towns/squares.ts'
import {longest,onTownFront,paintTownFronts,townFronts} from '../src/townFrontage.ts'
import {onTownWalk,paintTownWalks,paintTownWear,townTrails} from '../src/townWear.ts'
import {plantTown} from '../src/townPlanting.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import type {City} from '../src/types.ts'

const ids=['dnipro','kharkiv','kherson','mariupol','mykolaiv']
const worlds=new Map(ids.map(id=>{
  const map:City=JSON.parse(readFileSync(new URL(`../data/towns/${id}.json`,import.meta.url),'utf8'))
  map.trees=plantTown(map)
  return [id,World.precompute(map).world] as const
}))
const centre=(w:World,reach=2)=>{
  const [x,z]=w.city.places[0].p,c=w.near(x,z),cells:Cell[]=[]
  for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
    const n=w.cells.get(key(c.i+i,c.j+j))
    if(n)cells.push(n)
  }
  return cells
}
const canvas=()=>{
  let strokes=0
  const g=new Proxy({},{get:(_,name)=>()=>{if(name==='fill'||name==='stroke'||name==='fillRect')strokes++},set:()=>true}) as CanvasRenderingContext2D
  return {g,drawn:()=>strokes}
}

test('town ground rules leave Запоріжжя alone',()=>{
  const {city,world}=surveyWorld,{g,drawn}=canvas()
  assert.equal(withTownSquares(city),city)
  for(const c of centre(world)){
    assert.equal(townFronts(world,c).length,0)
    assert.equal(townTrails(world,c).length,0)
    paintTownFronts(g,world,c);paintTownWalks(g,world,c);paintTownWear(g,world,c)
  }
  assert.equal(drawn(),0)
})

test('a dense centre is paved from the kerb to the wall',()=>{
  for(const [id,w] of worlds){
    const fronts=new Set(centre(w,6).flatMap(c=>townFronts(w,c)))
    assert.ok(fronts.size>40,id+' '+fronts.size)
    let lawn=0
    for(const {p} of fronts){
      const [a,,,d]=p
      assert.ok(distance(a,d)<longest+1,id)
      const x=p.reduce((s,q)=>s+q[0]/4,0),z=p.reduce((s,q)=>s+q[1]/4,0)
      assert.ok(!w.wet(x,z),id)
if(w.near(x,z).areas.some(s=>(s.type==='park'||s.type==='grass'||s.type==='pitch')&&inArea(x,z,s)))lawn++
    }
    // The gap is sampled every three metres, so a mapped corner may be clipped.
    assert.ok(lawn<=fronts.size*.01,`${id} ${lawn}/${fronts.size}`)
  }
})

test('both pages beside a seam pave the same strip',()=>{
  let shared=0
  for(const [id,w] of worlds)for(const c of centre(w,1)){
    const next=w.cells.get(key(c.i+1,c.j)),x=(c.i+1)*128
    if(!next)continue
    const other=new Set(townFronts(w,next))
    for(const f of townFronts(w,c))if(f.p.some(q=>q[0]<x)&&f.p.some(q=>q[0]>x)){
      assert.ok(other.has(f),id);shared++
    }
  }
  assert.ok(shared>0)
})

test('a paved walk passes clear of trunks, walls and water',()=>{
  for(const [id,w] of worlds){
    let walks=0
    for(const c of centre(w,3)){
      const paved=townTrails(w,c).filter(t=>t.paved)
      walks+=paved.length
      for(const {p} of paved)for(const [x,z] of p.slice(1,-1)){
        assert.ok(!w.wall(x,z,.8),`${id} ${x},${z}`)
        assert.ok(!w.wet(x,z),`${id} ${x},${z}`)
      }
      if(c.crowns)for(const [x,z] of decodeCrowns(c.i,c.j,c.crowns))
        assert.ok(!onTownWalk(paved,x,z),`${id} trunk ${x},${z}`)
    }
    assert.ok(walks>10,id+' '+walks)
  }
})

test('the town squares stay off the streets for cars',()=>{
  for(const id of ['kherson','kharkiv']){
    const w=worlds.get(id)!,own=withTownSquares({town:id,areas:[] as City['areas']} as City).areas
    assert.ok(own.length)
    for(const s of own)for(const [x,z] of s.p){
      assert.ok(!w.near(x,z).edges.some(e=>isDrive(e.r)&&e.r.type!=='service'&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w*.5-1),`${id} ${x},${z}`)
    }
  }
})
