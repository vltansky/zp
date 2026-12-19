import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,key,size} from '../src/geography.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {frame} from '../src/mapDetail.ts'
import {avenueStreet} from '../src/avenueStreet.ts'
import type {Batch,Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
city.details=JSON.parse(readFileSync('data/details.json','utf8'))
const w=new World(city)
const pages=avenueLayout(w)
const stopIds=new Set(['stop/1748616249','stop/255004934','stop/1747406388','stop/1747406412'])
const stops=[...w.cells.values()].flatMap(c=>c.details.filter(d=>stopIds.has(d.id)))

test('four avenue stops keep the seat back solid and the boarding side free',()=>{
  assert.equal(stops.length,4)
  for(const stop of stops){
    const at=frame(stop)
    assert.ok(stop.stop?.bench&&stop.stop.shelter)
    assert.ok(w.wall(...at(0,-.59),.18))
    assert.ok(!w.wall(...at(0,.62),.3))
  }
})

test('avenue props have a single owner, clear of the boarding strip and traffic',()=>{
  const features=[...pages.values()].flat()
  assert.equal(features.filter(f=>f.kind==='tree').length,37)
  // Later banks and pharmacies leave unnamed fronts; some become cafe bays (cafeBay).
  assert.equal(features.filter(f=>f.kind==='table'&&!f.outdoor).length,22)
  for(const [owner,list] of pages)for(const {p,kind} of list){
    assert.equal(owner,key(Math.floor(p[0]/size),Math.floor(p[1]/size)))
    if(kind!=='tree'&&kind!=='table')continue
    const {d,edge}=w.street(...p,false,true)
    assert.ok(edge&&d>edge.r.w/2+1)
    assert.ok(!w.wall(...p,1))
    assert.ok(stops.every(s=>distance(s.p[0],p)>5.6))
  }
})

test('tables and their seats keep the same footprint across detail levels',()=>{
  const batch={block(){},shadow(){}} as unknown as Batch
  for(const [owner,list] of pages){
    const tables=list.filter(f=>f.kind==='table')
    if(!tables.length)continue
    // Isolate the furniture pass without creating a browser canvas for prints.
    const bounds:Blocker[]=[]
    pages.set(owner,tables)
    try{
      for(const lod of [2,1,0]){
        const current:Blocker[]=[]
        avenueStreet(w,w.cells.get(owner)!,batch,current,lod,()=>{})
        if(lod===2)bounds.push(...current)
        else assert.deepEqual(current,bounds)
      }
    }finally{pages.set(owner,list)}
    assert.equal(bounds.length,tables.length*3)
    for(const {p,angle} of tables){
      assert.ok(bounds.some(([x,z])=>x===p[0]&&z===p[1]))
      for(const side of [-1,1]){
        const x=p[0]-side*Math.sin(angle),z=p[1]+side*Math.cos(angle)
        assert.ok(bounds.every(([u,v,r])=>Math.hypot(u-x,v-z)>r+.31))
      }
    }
  }
})

test('the photographed ad placements stay on the street wall at 133',()=>{
  const media=[...pages.values()].flat().filter(f=>!['tree','table','board','planter','terrace-rail'].includes(f.kind))
  assert.deepEqual(media.map(f=>f.kind).sort(),['optics','travel','ukrtelecom'])
  for(const {p:[x,z]} of media){
    assert.ok(x>=2327&&x<=2455)
    assert.ok(Math.abs((x-2453.84)*.617-(z-1481.3)*.787)<1.1)
  }
})

test('the 190 portico trees and median railing leave the avenue clear',()=>{
  const a=w.steel!
  const trees=[...pages.values()].flat().filter(f=>f.kind==='tree'&&distance(f.p,[a.x,a.z])<20)
  assert.equal(trees.length,2)
  const rails=[...w.cells.values()].flatMap(c=>c.details.filter(r=>r.id==='190/rail'))
  assert.ok(rails.length)
  for(const {p:[from,to]} of rails)for(let i=0;i<=12;i++){
    const x=from[0]+(to[0]-from[0])*i/12,z=from[1]+(to[1]-from[1])*i/12
    const {d,edge}=w.street(x,z,false,true)
    assert.ok(edge&&d>edge.r.w/2+1)
    assert.ok(w.wall(x,z,.12))
  }
})

test('shop trees break the six-bay repeat without expanding a single trunk or shifting a well',()=>{
  const batch={block(){},shadow(){}} as unknown as Batch
  type Profile=[height:number,shape:number,clearance:number,width:number]
  const profiles=new Map<number,Profile>()
  const fronts=new Map<number,number>()
  for(const [owner,list] of pages){
    const trees=list.filter(f=>f.kind==='tree')
    if(!trees.length)continue
    // Keep posters out of this geometry-only pass. Preserve the two individually
    // documented trees at 190 and check the full retail row on every detail level.
    pages.set(owner,trees)
    try{
      for(const lod of [0,1,2,0]){
        const seen=new Set<number>()
        avenueStreet(w,w.cells.get(owner)!,batch,[],lod,(x,z,h,form,clearance,d)=>{
          const item=trees.find(t=>t.p[0]===x&&t.p[1]===z)
          if(!item)return
          assert.ok(!seen.has(item.seed))
          seen.add(item.seed)
          if(item.seed===191||item.seed===193){
            assert.deepEqual([h,d,form,clearance],item.seed===191?[14.67,12.08,0,2.69]:[15.31,11.24,0,2.69])
            return
          }
          // The old height also fixed the collision radius (14 mm per metre).
          assert.ok(h>4&&h<=6.1+item.seed%6*.48)
          assert.ok(clearance>=2&&clearance<h)
          const shape:Profile=[h,form,clearance,d]
          fronts.set(item.seed,item.angle)
          const earlier=profiles.get(item.seed)
          if(earlier)assert.deepEqual(shape,earlier)
          else profiles.set(item.seed,shape)
        })
        assert.equal(seen.size,trees.length)
      }
    }finally{pages.set(owner,list)}
  }
  const samePairs:number[]=[]
  for(const [seed,shape] of profiles){
    const next=profiles.get(seed+6)
    if(next&&fronts.get(seed)===fronts.get(seed+6)&&shape.every((n,i)=>n===next[i]))samePairs.push(seed)
  }
  assert.equal(profiles.size,35)
  assert.deepEqual(samePairs,[])
  const byBanner=profiles.get(60908480)!,byShop=profiles.get(60908481)!
  assert.ok(byBanner[0]>byShop[0]+1.5&&byBanner[3]>byShop[3])
})
