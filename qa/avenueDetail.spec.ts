import {along,across,damContact,midline,outside} from '../src/damba.ts'
import {lampSite} from '../src/trolleySupports.ts'
import {avenueAdvertising} from '../src/avenueAdvertising.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,key,size,nearest,isDrive} from '../src/geography.ts'
import {inCrossing} from '../src/crossings.ts'
import {nearVergeTree} from '../src/vergeCrowns.ts'
import {sobornyiTrees} from '../src/sobornyiTrees.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {frame} from '../src/mapDetail.ts'
import {roadsideAds} from '../src/roadsideAds.ts'
import {avenueStreet} from '../src/avenueStreet.ts'
import type {Batch,Blocker} from '../src/street.ts'
import type {City,Point} from '../src/types.ts'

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
  // Shops read on the 2016 panoramas at 129 and 156 open where three trees stood.
  assert.equal(features.filter(f=>f.kind==='tree').length,34)
  // Later banks and pharmacies leave unnamed fronts; some become cafe bays (cafeBay).
  // The 2016 shops at 129 and 156 replaced two of those bays.
  assert.equal(features.filter(f=>f.kind==='table'&&!f.outdoor).length,20)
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
          assert.equal(silhouette.length,tables.reduce((n,t)=>n+1+(t.plan.style?0:6*t.plan.chairs.length),0))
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
        const d=plan.chairs.length===4?1.51:1
        const x=p[0]-side*d*Math.sin(angle),z=p[1]+side*d*Math.cos(angle)
        assert.ok(bounds.every(([u,v,r])=>Math.hypot(u-x,v-z)>r+.31))
      }
    }
  }
})

test('the photographed ad placements stay on the street wall at 133',()=>{
  const media=[...pages.values()].flat().filter(f=>!['tree','table','board','planter','terrace-rail','bench','citylight','advert'].includes(f.kind))
  assert.deepEqual(media.map(f=>f.kind).sort(),['optics','travel','ukrtelecom'])
  for(const {p:[x,z]} of media){
    assert.ok(x>=2327&&x<=2455)
    assert.ok(Math.abs((x-2453.84)*.617-(z-1481.3)*.787)<1.1)
  }
})

test('the 190 portico retains the two photographed trees',()=>{
  const a=w.steel!
  const trees=[...pages.values()].flat().filter(f=>f.kind==='tree'&&distance(f.p,[a.x,a.z])<20)
  assert.equal(trees.length,2)
})

test('photographed median spans keep the crossings and boarding zones clear',()=>{
  const ids=['145-178/rail','190/rail','192/rail']
  const rails=[...w.cells.values()].flatMap(c=>c.details.filter(r=>ids.includes(r.id)))
  assert.deepEqual(new Set(rails.map(r=>r.id)),new Set(ids))
  assert.ok(rails.filter(r=>r.id==='190/rail').reduce((n,r)=>n+distance(r.p[0],r.p[1]),0)>100)
  const cells=[...w.cells.values()]
  const stops=city.items.filter(i=>i.type==='bus_stop').map(i=>i.p)
  for(const c of cells)for(const d of c.details)if(d.kind==='bus_stop')stops.push(d.p[0])
  const crossings=new Set(cells.flatMap(c=>c.crossings))
  const paths=city.roads.filter(r=>r.footway==='crossing')
    .flatMap(r=>r.p.slice(1).map((b,i)=>({a:r.p[i],b})))
  assert.ok(stops.length&&crossings.size&&paths.length)
  for(const {id,p:[from,to]} of rails){
    // A stop or skewed crossing can be nearest to the middle of a panel.
    // Test the whole indexed segment, including across tile boundaries.
    const gap=(p:Point)=>distance(p,nearest(...p,from,to))
    for(const p of stops)assert.ok(gap(p)>12,id+' stop '+p)
    for(const {center,half,skew} of crossings){
      const side=half+1.5
      assert.ok(gap(center)>Math.hypot(side,3.65+side*Math.abs(skew)),id+' crossing '+center)
    }
    // At most 1 m between samples. The extra half metre guarantees
    // at least 4 m to every point of a mapped pedestrian crossing.
    const n=Math.ceil(distance(from,to))
    for(let i=0;i<=n;i++){
      const x=from[0]+(to[0]-from[0])*i/n,z=from[1]+(to[1]-from[1])*i/n
      const {d,edge}=w.street(x,z,false,true)
      assert.ok(edge&&d>edge.r.w/2+1)
      assert.ok(w.wall(x,z,.12))
      assert.ok(paths.every(({a,b})=>distance([x,z],nearest(x,z,a,b))>4.5),id+' path')
    }
  }
  // Mylenko's September 2015 frontal view shows the fence directly
  // opposite the cinema doors. Its ends are outside the frame.
  const [a,b]=city.buildings.find(b=>b.id===60908465)!.p.slice(1,3)
  const middle:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2]
  const along=(p:Point)=>(p[0]-middle[0])*(b[0]-a[0])+(p[1]-middle[1])*(b[1]-a[1])
  const cinema=rails.filter(r=>r.id==='145-178/rail')
  assert.ok(cinema.some(r=>along(r.p[0])*along(r.p[1])<=0))
  // The adjacent trolleybus view shows the railing approaching the
  // traffic light. Leave the crossing open between the carriageways.
  const [east,west]=[12529900048,12529900049].map(id=>city.items.find(i=>i.node===id)!.p)
  const refuge:Point=[(east[0]+west[0])/2,(east[1]+west[1])/2]
  const opening=Math.min(...cinema.map(({p})=>distance(refuge,nearest(...refuge,p[0],p[1]))))
  assert.ok(opening>5&&opening<10)
  assert.ok(!w.wall(...refuge,.4))
  // The May 2016 report shows panels at the Stalevariv stop,
  // with the arched bays of 192 behind them.
  const stop=city.items.find(i=>i.node===442086694)!.p
  assert.ok(rails.some(({id,p})=>id==='192/rail'&&distance(stop,nearest(...stop,p[0],p[1]))<25))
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
  assert.equal(profiles.size,32)
  assert.deepEqual(samePairs,[])
  const byBanner=profiles.get(60908480)!,byShop=profiles.get(60908481)!
  assert.ok(byBanner[0]>byShop[0]+1.5&&byBanner[3]>byShop[3])
})

test('170, 172 and 222 carry median lightboxes, 230 has two benches beside the walk',()=>{
  const fixtures=[...pages.values()].flat().filter(t=>t.kind==='bench'||t.kind==='citylight')
  assert.deepEqual(fixtures.map(i=>i.seed).sort(),[170,172,222,230,230])
  const trees=[...sobornyiTrees(w).values()].flat()
  for(const {p,kind} of fixtures){
    const cell=w.near(...p)
    assert.ok(!nearVergeTree(...p,1.3)&&trees.every(t=>distance(t,p)>1.3))
    assert.ok(!w.wall(...p,.7)&&!cell.crossings.some(t=>inCrossing(t,...p,2)))
    for(const e of cell.edges){
      const d=distance(p,nearest(...p,e.a,e.b))
      if(isDrive(e.r))assert.ok(d>e.r.w/2+.65)
      if(kind==='bench'&&e.r.type==='footway')assert.ok(d>1.45)
    }
  }
})

test('a lightbox retains both prints and the full collision width at every detail level',()=>{
  const ctx=new Proxy({},{get:()=>()=>{}})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>ctx})}})
  try{
    for(const [owner,list] of pages){
      const lights=list.filter(f=>f.kind==='citylight')
      if(!lights.length)continue
      pages.set(owner,lights)
      try{
        for(const lod of [0,1,2]){
          const blocks:Blocker[]=[]
          let faces=0
          const batch={block(){},shadow(){},stamp(){faces++}} as unknown as Batch
          avenueStreet(w,w.cells.get(owner)!,batch,blocks,lod,()=>{})
          assert.equal(faces,lights.length*2)
          for(const {p,angle} of lights)for(const d of [-.6,0,.6]){
            assert.ok(blocks.some(([x,z,r])=>Math.hypot(x-p[0]-d*Math.cos(angle),z-p[1]-d*Math.sin(angle))<=r))
          }
        }
      }finally{pages.set(owner,list)}
    }
  }finally{Reflect.deleteProperty(globalThis,'document')}
})

test('only the eight Dumka tables use linen runners and pairs of sofas',()=>{
  let runners=0,backs=0,pots=0
  const batch={
    block(...args:Parameters<Batch['block']>){
      if(args[8]?.name==='sofa-back')backs++
      if(args[8]?.type==='LatheGeometry')pots++
    },
    stamp(...args:Parameters<Batch['stamp']>){
      if(args[0].name==='woven-runner')runners++
    },
    shadow(){}
  } as unknown as Batch
  let count=0
  for(const [owner,list] of pages){
    for(const t of list){
      if(t.kind!=='table')continue
      const local=t.outdoor===4178423391
      if(local)count++
      pages.set(owner,[t])
      try{
        for(const lod of [0,1,2]){
          runners=backs=pots=0
          avenueStreet(w,w.cells.get(owner)!,batch,[],lod,()=>{})
          assert.equal(backs,local?2:0)
          assert.equal(runners,local?1:0)
          assert.equal(pots,!local&&lod<2?1:0)
        }
      }finally{pages.set(owner,list)}
    }
  }
  assert.equal(count,8)
})

test('Sobornyi advertising stays on its surveyed side with solid bases across LODs',()=>{
  const ads=[...pages.values()].flat().filter(f=>f.kind==='advert')
  const batch={block(){},shadow(){}} as unknown as Batch
  const sides:string[][]=[[],[]]
  const totals={bracket:0,median:0,span:0,pole:0,billboard:0,ukravto:0}
  const poles=[...new Set([...w.cells.values()].flatMap(c=>c.edges))]
    .filter(e=>e.r.name==='Соборний проспект').flatMap(e=>e.wires?.flatMap(s=>s.poles)??[])
  const placements=new Set<string>()
  for(const {p,angle,ad} of ads){
    // Rows of roadsideAds are checked in roadsideAdvertising.spec.ts.
    if(roadsideAds.some(q=>q.ad===ad))continue
    const [x,z]=p
    const bounds:Blocker[]=[]
    for(const lod of [2,1,0]){
      const current:Blocker[]=[]
      avenueAdvertising(batch,current,ad,p,angle,w.ground,lod)
      if(lod===2)bounds.push(...current)
      else assert.deepEqual(current,bounds)
    }
    if(typeof ad!=='string'){
      totals[ad.form as keyof typeof totals]++
      assert.ok(!placements.has(p.join(',')))
      placements.add(p.join(','))
      if(ad.form==='bracket'){
        assert.deepEqual(bounds,[])
        assert.ok(poles.some(m=>Math.hypot(m.x-x,m.z-z)<.015&&lampSite(w,m.x,m.z)))
        continue
      }
      if(ad.form==='span'){
        assert.deepEqual(bounds,[])
        for(const side of [-1,1]){
          const u=x+side*ad.wire*.5*Math.cos(angle),v=z+side*ad.wire*.5*Math.sin(angle)
          assert.ok(poles.some(m=>Math.hypot(m.x-u,m.z-v)<.015),'missing banner support '+p)
        }
        continue
      }
      if(ad.form==='pole'){
        assert.deepEqual(bounds,[])
        const s=along(x,z),d=across(x,z)
        assert.ok(Math.abs((s-damContact.first)/damContact.step-Math.round((s-damContact.first)/damContact.step))<.001)
        assert.ok(Math.abs(d-outside(s,ad.side)+ad.side*.28)<.01)
        assert.ok(Math.abs(d-midline(s))-6.46>damContact.offset+damContact.half)
        continue
      }
      assert.equal(bounds.length,ad.form==='median'?3:1)
      for(const [u,v,r] of bounds){
        assert.ok(!w.wall(u,v,r)&&!w.wet(u,v)&&!nearVergeTree(u,v,r+.4),ad.form+' '+p)
        const cell=w.near(u,v)
        assert.ok(!cell.crossings.some(q=>inCrossing(q,u,v,r+1)))
        for(const e of cell.edges)if(isDrive(e.r)||e.r.type==='tram'){
          assert.ok(distance([u,v],nearest(u,v,e.a,e.b))>e.r.w/2+r,ad.form+' '+p)
        }
      }
      continue
    }
    if(ad==='banner'){
      assert.deepEqual(bounds,[])
      continue
    }
    assert.equal(bounds.length,1)
    const [[u,v,r]]=bounds
    assert.deepEqual([u,v],p)
    assert.ok(!w.wall(x,z,r)&&!w.wet(x,z)&&!nearVergeTree(x,z,r+.4),ad+' '+p)
    const c=w.near(x,z)
    assert.ok(!c.crossings.some(q=>inCrossing(q,x,z,r)),ad+' '+p)
    for(const e of c.edges)if(isDrive(e.r))assert.ok(distance(p,nearest(x,z,e.a,e.b))>e.r.w/2+r,ad+' '+p)
    sides[(z-.81*x)*.777 < -418?0:1].push(ad)
  }
  assert.deepEqual(totals,{bracket:2,median:44,span:19,pole:12,billboard:4,ukravto:1})
  assert.equal(ads.filter(a=>a.ad==='banner').length,1)
  assert.deepEqual(sides[0].sort(),['bank','demos','demos','demos','demos','demos','drum','landscape','landscape','landscape','miraton'])
  assert.deepEqual(sides[1].sort(),['demos','demos','demos','demos','drum','landscape','landscape','plain-demos','welcome'])
})
