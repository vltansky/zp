import {platform,underCanopy} from '../src/platforms.ts'
import {frame,kioskSize} from '../src/mapDetail.ts'
import type {Point} from '../src/types.ts'
import {kioskAtlas} from '../src/kioskAtlas.ts'
import {round} from '../src/detailPlay.ts'
import {hospitalWalk,kioskPlans} from '../src/kioskPlans.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {packedCity} from './packedCity.ts'
import {World,distance,inside,isDrive,nearest} from '../src/geography.ts'
import {drawKiosk,kioskSetting} from '../src/kiosk.ts'
import {kioskType,shawarmaKiosks,type KioskType} from '../src/kioskTypes.ts'
import type {Batch,Blocker} from '../src/street.ts'
import {hospitalSheet} from '../src/hospitalKiosks.ts'
import {hospitalRow,hospitalUnits} from '../src/hospitalRow.ts'

const w=new World(packedCity())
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
    if(setting.row>=2&&!hospitalRow.has(d.id))assert.ok(!['press','coffee','legacy'].includes(type),d.id)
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

test('dated fast-food pins retain the reviewed counter types',()=>{
  const pins=w.city.items.filter(i=>i.type==='shop'&&i.retail==='fast_food'&&i.node!==undefined)
  let matched=0
  for(const i of pins){
    const near=booths.filter(({d})=>distance(d.p[0],i.p)<9)
    if(!near.length)continue
    const [{c,d}]=near.sort((a,b)=>distance(a.d.p[0],i.p)-distance(b.d.p[0],i.p))
    if(i.node===622289923){
      assert.equal(d.id,'osm/n622289923')
      assert.equal(kioskType(d,kioskSetting(w,c,d)),'grocery')
      continue
    }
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

test('photo rows at 151, 190 and 222 leave a continuous sidewalk and boarding lane',()=>{
  const g=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  const rows:[number,number,string[]][]=[
    [622289923,664585093,['osm/n622289923','sobornyi/151/awning','sobornyi/151/drinks']],
    [622289924,677624828,['sobornyi/190/left','sobornyi/190/right']],
    [4281115356,1436222617,['sobornyi/222/press','sobornyi/222/stall']]
  ]
  const batch={block(){},rod(){},stamp(){},shadow(){}} as unknown as Batch
  for(const [node,way,ids] of rows){
    const pin=w.city.items.find(i=>i.node===node)!
    const row=booths.filter(({d})=>distance(pin.p,d.p[0])<15)
    assert.deepEqual(row.map(({d})=>d.id).sort(),ids)
    const extras:Blocker[]=[]
    for(const {d,c} of row){
      assert.ok(w.wall(...d.p[0],.3))
      assert.equal(kioskSetting(w,c,d).row,ids.length-1)
      drawKiosk(batch,d,w,c,0,extras)
    }
    if(node===622289923)assert.equal(extras.length,2,'both parasol posts')
    const stop=w.near(...pin.p).covers.find(d=>d.id==='stop/'+node)
    if(pin.type==='bus_stop'){
      assert.ok(stop?.stop?.shelter)
      for(let u=-4;u<=4;u+=.25)assert.ok(!w.wall(...frame(stop)(u,.8),.35))
    }
    const edge=w.near(...pin.p).edges.filter(e=>e.r.id===way)
      .sort((a,b)=>distance(pin.p,nearest(...pin.p,a.a,a.b))-distance(pin.p,nearest(...pin.p,b.a,b.b)))[0]
    const ux=(edge.b[0]-edge.a[0])/edge.len,uz=(edge.b[1]-edge.a[1])/edge.len
    const offsets=row.map(({d})=>(d.p[0][0]-edge.a[0])*ux+(d.p[0][1]-edge.a[1])*uz)
    for(let t=Math.min(...offsets)-2;t<=Math.max(...offsets)+2;t+=.2)for(const side of [-.55,0,.55]){
      const p:Point=[edge.a[0]+t*ux-side*uz,edge.a[1]+t*uz+side*ux]
      assert.ok(!w.wall(...p,.32)&&extras.every(([x,z,r])=>distance(p,[x,z])>r+.32),way+' at '+p)
    }
  }
})

test('Heroiv Krut kiosk leaves the walk, service lane and crossing open',()=>{
  const matches=booths.filter(({d})=>distance(d.p[0],[-159.83,-142.94])<3)
  assert.equal(matches.length,1)
  const {d,c}=matches[0],at=frame(d)
  assert.equal(d.id,'krut/patriotychna')
  assert.equal(kioskType(d,kioskSetting(w,c,d)),'legacy')
  assert.ok(w.wall(...d.p[0],.3))
  for(let u=-4;u<=4;u+=.25){
    for(const v of [1.6,2.5,3.5])assert.ok(!w.wall(...at(u,v),.31))
  }
  for(const p of kioskPlans(w.cells.values()).get(d.id)!){
    for(const e of c.edges)if(isDrive(e.r))
      assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+1.5)
  }
  assert.ok(!w.wall(-155.35,-127.96,.31))
})

test('only one newsstand remains between the sixth hospital counters and the shelter',()=>{
  const local=booths.filter(({d})=>distance(d.p[0],[650,1045])<75)
  assert.deepEqual(local.filter(({c,d})=>kioskType(d,kioskSetting(w,c,d))==='press').map(({d})=>d.id),['ts/1284'])
  for(const id of ['osm/n1296268817','osm/n1296268886']){
    const {d,c}=local.find(({d})=>d.id===id)!
    assert.equal(kioskType(d,kioskSetting(w,c,d)),'grocery')
  }
  for(const id of [1749758929,1749758933])assert.ok([...w.cells.values()].some(c=>
    c.details.some(d=>d.id==='stop/'+id&&d.stop?.shelter&&d.stop.bench)))
})

test('the sixth hospital row has the fourteen fronts and names of the August 2016 panoramas',()=>{
  const g=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  const row=booths.filter(({d})=>hospitalRow.has(d.id))
  assert.equal(row.length,14)
  assert.equal(booths.filter(({d})=>distance(d.p[0],[619,1035])<34&&!hospitalRow.has(d.id)).length,0)
  // Fronts never overlap, and the walk to the hospital stays open.
  const ends=hospitalUnits.map(u=>[u.from,u.to]).sort((a,b)=>a[0]-b[0])
  for(let i=1;i<ends.length;i++)assert.ok(ends[i][0]>=ends[i-1][1])
  assert.ok(ends.some(([from],i)=>i&&from-ends[i-1][1]>1.8))
  const near=(node:number,id:string)=>{
    const pin=w.city.items.find(i=>i.node===node)!,d=row.find(b=>b.d.id===id)!.d,{width,depth}=kioskSize(d)
    const a=d.angle!,x=pin.p[0]-d.p[0][0],z=pin.p[1]-d.p[0][1]
    assert.ok(Math.abs(x*Math.cos(a)+z*Math.sin(a))<width/2+1&&Math.abs(z*Math.cos(a)-x*Math.sin(a))<depth/2+3.5,`${node} ${id}`)
  }
  near(622289887,'ts/1301');near(622289888,'ts/1346');near(622289896,'ts/1259')
  for(const {c,d} of row){
    const unit=hospitalRow.get(d.id)!,at=frame(d),v=kioskSize(d).depth/2
    for(const lod of [0,1,2]){
      let titles=0
      const batch={
        block(){},shadow(){},rod(){},
        stamp(geo:unknown){if(unit.sign&&geo===hospitalSheet().sign.get(unit.sign))titles++}
      }
      const blocks:Blocker[]=[]
      drawKiosk(batch as unknown as Batch,d,w,c,lod,blocks)
      assert.equal(titles>0,!!unit.sign,d.id+' sign LOD '+lod)
      if(lod<2&&['ts/1324','hospital/snack'].includes(d.id))assert.equal(blocks.length,1,d.id+' fridge')
      for(const step of [1,1.5,2,2.5]){
        const [x,z]=at(0,v+step)
        assert.ok(inside(x,z,hospitalWalk)&&!w.wall(x,z,.32)&&!w.wet(x,z),d.id+' '+step)
        assert.ok(blocks.every(([a,b,r])=>Math.hypot(a-x,b-z)>r+.32),d.id+' '+step)
      }
    }
  }
})

test('August 2016 Sobornyi shops keep one footprint, a clear counter and their own signs',()=>{
  const g=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  const fronts=[
    ['ts/1100','grass'],['sobornyi/mayakovskoho/services','services'],['sobornyi/151/awning','mayak'],
    ['osm/n4287997928','mall'],['sobornyi/147/circus','mall'],
    ['sobornyi/147/west','mall'],['sobornyi/147/east','mall']
  ] as const
  for(const [id,sign] of fronts){
    const row=booths.filter(({d})=>d.id===id)
    assert.equal(row.length,1,id)
    const [{d,c}]=row,at=frame(d)
    const depth=kioskSize(d).depth
    assert.ok(!w.wall(...at(0,depth/2+.5),.29),id)
    for(const lod of sign==='mayak'?[0,1,2]:[0,1]){
      let signs=0,letterHeight=0
      const batch={block(){},rod(){},shadow(){},stamp(geo:unknown,_mat:unknown,_x:number,y:number){
        if(geo===kioskAtlas().sign.get(sign)){signs++;letterHeight=y-w.height(...d.p[0])}
      }} as unknown as Batch
      const extras:Blocker[]=[]
      drawKiosk(batch,d,w,c,lod,extras)
      if(sign==='mayak'){
        assert.equal(signs,1,'one sign on the street-facing pitch')
        assert.ok(letterHeight>2.8&&letterHeight<3.3)
      }else assert.equal(signs,3,id+' front and two returns')
      assert.deepEqual(extras,[],id)
    }
  }
  const [{c,d}]=booths.filter(({d})=>d.id==='sobornyi/147/tent')
  const [x,z]=d.p[0],at=frame(d)
  assert.ok(distance([x,z],[1639.5,829])<.5)
  for(const side of [-1,1])for(let t=-3;t<=3;t+=.3){
    assert.ok(!w.wall(...at(t,side*2.46),.3))
    assert.ok(!w.wall(...at(side*2.8,t),.3))
  }
  for(const lod of [0,1,2]){
    let peak=false
    const batch={block(_x:number,y:number){if(y>w.height(x,z)+6)peak=true},rod(){},shadow(){}} as unknown as Batch
    drawKiosk(batch,d,w,c,lod,[])
    assert.ok(peak,'tent peak at LOD '+lod)
  }
})

test('only the two Ukraina platforms extend their yellow fascias over the counters',()=>{
  const platforms=[...w.cells.values()].flatMap(c=>c.details).filter(d=>platform(d.id)?.counterEnd)
  assert.deepEqual(platforms.map(d=>d.id).sort(),['stop/1054380481','stop/1054380500'])
  for(const stop of platforms){
    const at=frame(stop)
    assert.equal(platform(stop.id)?.style,'lemon')
    const end=platform(stop.id)!.counterEnd!
    assert.ok(underCanopy(stop,...at(end-.1,0)))
    assert.ok(!underCanopy(stop,...at(end+1,0)))
    for(let u=-2;u<=4;u+=.25)assert.ok(!w.wall(...at(u,.8),.3),stop.id)
    for(let u=-6;u<12;u+=.25)assert.ok(!w.wall(...at(u,stop.id==='stop/1054380481'?-4.55:-2.64),.3),stop.id)
  }
})

test('Stalevariv stop retains its two steel booths with distinct food signs',()=>{
  const g=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  for(const [side,food] of [['left','shawarma'],['right','bistro']] as const){
    const {c,d}=booths.find(({d})=>d.id==='sobornyi/190/'+side)!
    assert.equal(kioskType(d,kioskSetting(w,c,d)),'legacy')
    for(const lod of [0,1,2]){
      const tiles=new Set()
      const batch={block(){},rod(){},stamp(geo:unknown){tiles.add(geo)},shadow(){}} as unknown as Batch
      drawKiosk(batch,d,w,c,lod,[])
      assert.ok(tiles.has(kioskAtlas().sign.get(food)))
    }
  }
})

test('the park kiosk faces the walk and clears the Sobornyi stop line and both roads',()=>{
  const local=booths.filter(({d})=>distance(d.p[0],[718,56])<19)
  assert.equal(local.length,1)
  const [{d,c}]=local
  assert.equal(d.id,'sobornyi/pivdennoukrainska/booth')
  assert.equal(kioskType(d,kioskSetting(w,c,d)),'legacy')
  assert.ok(w.wall(...d.p[0],.32))
  const at=frame(d),plans=kioskPlans(w.cells.values()).get(d.id)!
  for(const p of plans)for(const e of c.edges)if(isDrive(e.r)||e.r.type==='footway'){
    const gap=distance(p,nearest(...p,e.a,e.b))-e.r.w/2
    assert.ok(gap>.65,d.id+' '+e.r.id+' '+gap)
  }
  for(let u=-2;u<=2;u+=.25)for(const v of [1.95,3,4.5]){
    const [x,z]=at(u,v)
    assert.ok(!w.wall(x,z,.34)&&!w.wet(x,z))
  }
  assert.ok(!w.wall(718,56,.94))
})
