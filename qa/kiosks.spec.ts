import {kioskAtlas} from '../src/kioskAtlas.ts'
import {round} from '../src/detailPlay.ts'
import {kioskPlans} from '../src/kioskPlans.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,isDrive,nearest} from '../src/geography.ts'
import {drawKiosk,kioskSetting} from '../src/kiosk.ts'
import {kioskType,shawarmaKiosks,type KioskType} from '../src/kioskTypes.ts'
import type {Batch,Blocker} from '../src/street.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const booths=[...w.cells.values()].flatMap(c=>c.details.filter(d=>d.kind==='kiosk').map(d=>({c,d})))

test('kiosk trades follow size, stops and rows and stay stable',()=>{
  const seen=new Map<KioskType,number>()
  for(const {c,d} of booths){
    const setting=kioskSetting(w,c,d),type=kioskType(d,setting),area=d.area??8
    assert.equal(kioskType(d,setting),type)
    seen.set(type,(seen.get(type)??0)+1)
    if(d.id.startsWith('terrace/'))assert.ok(['coffee','tobacco'].includes(type),d.id)
    if(area<6.5)assert.ok(!['pavilion','grocery','shawarma'].includes(type),d.id)
    if(area>=17)assert.ok(['pavilion','grocery','shawarma'].includes(type),d.id)
    if(setting.row>=2)assert.ok(!['press','coffee','legacy'].includes(type),d.id)
  }
  assert.ok(booths.length>250)
  assert.ok(seen.size>=8,[...seen].join())
  for(const n of seen.values())assert.ok(n<booths.length*.4)
})

test('kiosk extras have blockers off roads and match between near levels',()=>{
  const g=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  const batch={block(){},rod(){},stamp(){},shadow(){}} as unknown as Batch
  const extras=(lod:number)=>booths.map(({c,d})=>{
    const blocks:Blocker[]=[]
    drawKiosk(batch,d,w,c,lod,blocks)
    return blocks
  })
  for(const {c,d} of booths){
    for(const lod of [0,1,2]){
      let parts=0
      drawKiosk({...batch,block(){parts++},stamp(){parts++}} as unknown as Batch,d,w,c,lod,[])
      assert.ok(parts>0,d.id+' LOD '+lod)
    }
  }
  const near=extras(0)
  assert.deepEqual(extras(1),near)
  assert.ok(near.flat().length>30)
  for(const [x,z,r] of near.flat()){
    assert.ok(w.near(x,z).edges.every(e=>!isDrive(e.r)||distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+r))
    assert.ok(!w.wall(x,z,Math.min(r,.1)),`${x},${z}`)
  }
})

test('kiosk review cameras stand free and face their kiosk',()=>{
  const views=JSON.parse(readFileSync(new URL('kioskViews.json',import.meta.url),'utf8'))
  for(const v of views){
    const booth=booths.find(b=>b.d.id===v.ref)
    assert.ok(booth,v.ref)
    const [x,z]=booth.d.p[0]
    assert.ok(!w.wall(v.x,v.z,.3),v.id)
    assert.ok(distance([v.x,v.z],[x,z])<15,v.id)
    assert.ok(Math.abs(Math.atan2(x-v.x,v.z-z)-v.yaw)<.3,v.id)
  }
})

test('reviewed free-standing stalls occupy one cell and keep the boarding platform',()=>{
  const reviewed=['ts/459','ts/460','ts/466','ts/496','ts/855','ts/1271','osm/n1515188502','osm/n4287997928']
  for(const id of reviewed){
    const matches=booths.filter(({d})=>d.id===id)
    assert.equal(matches.length,1,id)
    const {c,d}=matches[0]
    assert.ok(w.wall(...d.p[0],.3),id)
    if(id.startsWith('ts/'))assert.equal(kioskType(d,kioskSetting(w,c,d)),'pavilion')
    if(id==='osm/n1515188502')assert.equal(kioskType(d,kioskSetting(w,c,d)),'press')
  }
  assert.ok(!w.wall(1603.57788,741.08513,.35),'Circus stair landing remains accessible')
  assert.ok(!w.wall(5125.89,3181.505,.32),'gap between ts/459 and ts/460')
  for(let i=0;i<=40;i++){
    const t=i/40
    assert.ok(!w.wall(1602.86+12.46*t,738.38+9.39*t,.32),'footway behind Ukraina')
  }
  assert.ok([...w.cells.values()].some(c=>c.details.some(d=>d.id==='stop/1054380500')))
})

test('the map and mini-map share one footprint per booth including the two authored shells',()=>{
  const plans=kioskPlans(w.cells.values())
  assert.equal(plans.size,booths.length+2)
  for(const {d} of booths){
    const p=plans.get(d.id)!
    assert.equal(p.length,4)
    assert.ok(Math.abs(distance(p[0],p[1])*distance(p[1],p[2])-(d.area??8))<1e-6)
    for(const corner of p)assert.ok(w.wall(...corner,.03),d.id)
  }
})

test('the dated shawarma pin owns one counter clear of the University Square routes',()=>{
  const source=JSON.parse(readFileSync(new URL('gapAuditOsm.json',import.meta.url),'utf8')).features
  const pins=source.filter((r:{tags:{name?:string}})=>r.tags.name==='Шаурма')
  assert.equal(pins.length,1)
  for(const {id,x,z} of pins){
    const nearby=booths.filter(({d})=>distance(d.p[0],[x,z])<10)
    assert.equal(nearby.length,1,id)
    const [{c,d}]=nearby
    assert.equal(d.id,'osm/'+id)
    assert.equal(kioskType(d,kioskSetting(w,c,d)),'shawarma')
    const plan=kioskPlans(w.cells.values()).get(d.id)!
    assert.ok(w.wall(x,z,.32))
    for(const p of plan)for(const {a,b,r} of w.near(...p).edges)
      assert.ok(distance(p,nearest(...p,a,b))>r.w/2+.36,String(r.id))
    const angle=d.angle!
    for(const step of [1.8,2.4,3,3.5])assert.ok(!w.wall(x-step*Math.sin(angle),z+step*Math.cos(angle),.32))
    const g=new Proxy({},{get:()=>()=>({addColorStop(){}})})
    Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
    for(const lod of [0,1,2]){
      let parts=0,letters=0,slices=0
      const batch={
        block(...args:Parameters<Batch['block']>){parts++;if(args[8]===round)slices++},
        stamp(geo:unknown){parts++;if(geo===kioskAtlas().sign.get('shawarma'))letters++},
        shadow(){parts++},rod(){parts++}
      }
      const blocks:Blocker[]=[]
      drawKiosk(batch as unknown as Batch,d,w,c,lod,blocks)
      assert.deepEqual(blocks,[])
      assert.equal(letters,lod===2?1:3)
      assert.equal(slices,[7,3,0][lod])
      assert.ok(parts<=[55,40,8][lod],lod+' emitted '+parts)
    }
    const neighbour=booths.find(({d})=>d.id==='ts/495')!
    assert.equal(kioskType(neighbour.d,kioskSetting(w,neighbour.c,neighbour.d)),'grocery')
  }
})

test('every booth under a dated fast-food pin sells shawarma',()=>{
  // Найкращий гриль (6423522086) was mapped in 2019 as Best Grill: a later
  // tenant of the press booth ts/1284, not a 2015-2016 counter.
  const later=new Set([6423522086])
  const pins=w.city.items.filter(i=>i.type==='shop'&&i.retail==='fast_food'&&i.node!==undefined)
  let matched=0
  for(const i of pins){
    const near=booths.filter(({d})=>distance(d.p[0],i.p)<9)
    if(!near.length)continue
    const [{c,d}]=near.sort((a,b)=>distance(a.d.p[0],i.p)-distance(b.d.p[0],i.p))
    if(later.has(i.node!)){assert.ok(!shawarmaKiosks.has(d.id),d.id);continue}
    assert.equal(shawarmaKiosks.get(d.id),i.node,`${d.id} under fast food ${i.node}`)
    assert.equal(kioskType(d,kioskSetting(w,c,d)),'shawarma',d.id)
    matched++
  }
  assert.equal(matched,shawarmaKiosks.size)
})

test('the July coffee booth has one solid footprint and a clear counter',()=>{
  const matches=booths.filter(({d})=>d.id==='osm/n14189004472')
  assert.equal(matches.length,1)
  const [{c,d}]=matches
  assert.equal(kioskType(d,kioskSetting(w,c,d)),'coffee')
  assert.ok(w.wall(...d.p[0],.28))
  const [x,z]=d.p[0],a=d.angle!
  assert.ok(!w.wall(x-1.8*Math.sin(a),z+1.8*Math.cos(a),.28))
})
