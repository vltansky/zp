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
  const furniture:number[][]=[]
  const batch={
    block(...args:Parameters<Batch['block']>){
      // Keep the tabletop, seats, backs and legs, excluding cups and plants.
      if([.064,.07,.28,.816,.44].includes(args[4]))furniture.push(args.slice(0,8) as number[])
    },
    stamp(...args:Parameters<Batch['stamp']>){
      if(args[6]===.064)furniture.push(args.slice(2,8) as number[])
    },
    shadow(){}
  } as unknown as Batch
  for(const [owner,list] of pages){
    const tables=list.filter(f=>f.kind==='table')
    if(!tables.length)continue
    // Isolate the furniture pass without creating a browser canvas for prints.
    const bounds:Blocker[]=[],silhouette:number[][]=[]
    pages.set(owner,tables)
    try{
      for(const lod of [2,1,0]){
        const current:Blocker[]=[]
        furniture.length=0
        avenueStreet(w,w.cells.get(owner)!,batch,current,lod,()=>{})
        if(lod===2){
          bounds.push(...current)
          silhouette.push(...furniture)
          assert.equal(silhouette.length,tables.reduce((n,t)=>n+1+6*t.plan.chairs.length,0))
        }else{
          assert.deepEqual(current,bounds)
          assert.deepEqual(furniture,silhouette)
        }
      }
    }finally{pages.set(owner,list)}
    assert.equal(bounds.length,tables.reduce((n,t)=>n+t.plan.chairs.length+t.plan.supports.length,0))
    for(const {p,angle,plan} of tables){
      for(const {u,v} of plan.chairs){
        const x=p[0]+u*Math.cos(angle)-v*Math.sin(angle),z=p[1]+u*Math.sin(angle)+v*Math.cos(angle)
        assert.ok(bounds.some(([a,b,r])=>r===.32&&Math.hypot(a-x,b-z)<1e-6))
      }
      assert.ok(bounds.some(([x,z])=>x===p[0]&&z===p[1]))
      for(const side of [-1,1]){
        const d=plan.chairs.length===6?1.28:1
        const x=p[0]-side*d*Math.sin(angle),z=p[1]+side*d*Math.cos(angle)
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
  const batch={block(){},stamp(){},shadow(){}} as unknown as Batch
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
