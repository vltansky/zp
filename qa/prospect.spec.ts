import {packedWorld} from './packedWorld.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {streetFittings} from '../src/streetFittings.ts'
import {cafes,cafeKey} from '../src/cafes.ts'

const {world:w}=packedWorld
test('Sobornyi 220 and school 71 retain their own profiles',()=>{
  for(const [id,floors] of [[163553722,7],[164367166,4]]){
    assert.equal(buildingStyle(w.city.buildings.find(b=>b.id===id)!).levels,floors)
  }
})
test('Dumka has two wings of outdoor seating with a clear centre',()=>{
  const tables=[...avenueLayout(w).values()].flat().filter(o=>o.kind==='table'&&distance(o.p,[279,-350])<16)
  assert.ok(tables.length>=4)
  for(const t of tables)assert.ok(!w.wall(...t.p,1))
})
test('courtyard rails and benches reach other neighbourhoods and leave walking space',()=>{
  const ids=new Set<string>()
  let rails=0,seats=0
  for(const c of [...w.cells.values()]){
    for(const r of c.details)if(r.id.startsWith('return/')){
      assert.ok(!ids.has(r.id),r.id)
      ids.add(r.id)
      rails++
      const [a,b]=r.p
      for(const p of [a,b,nearest((a[0]+b[0])/2,(a[1]+b[1])/2,a,b)]){
        assert.ok(w.wall(...p,.05))
        for(const d of w.near(...p).walks)if(d.to)assert.ok(distance(p,nearest(...p,d.p,d.to))>1.3)
      }
    }
    seats+=streetFittings(w,c).filter(o=>o.kind==='seat').length
  }
  console.log({rails,seats})
  assert.ok(rails>100&&seats>250)
})

import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {driveAt,bollards} from '../src/restaurantCourt.ts'
import {carvings} from '../src/lifePlan.ts'
import {schools,civicLabels} from '../src/schoolSites.ts'

test('the lane is open along its centre while the menu, bollards and Life fountain stay solid',()=>{
  const blocked=buildLandmarkObstacles(w.city)
  for(let t=0;t<23;t+=.35){
    assert.ok(!blocked(...driveAt(t,0),.98))
    assert.ok(!w.wall(...driveAt(t,0),.98))
  }
  for(const p of [...bollards,driveAt(12,2.47)])assert.ok(blocked(...p,.32))
  for(const {x,z} of carvings)assert.ok(blocked(1400.34+x,519.45+z,.32))
  assert.ok(blocked(1400.34,519.45,.32))
  assert.ok(!blocked(1414,519.45,.32))
})

test('campus numbers and signs stay separate from street numbers',()=>{
  const labels=civicLabels(w.city).map(([,label])=>label)
  assert.equal(labels.filter(t=>t.startsWith('№')).length,schools.size)
  assert.equal(schools.get(164362734),79)
  assert.equal(schools.get(164367166),71)
  assert.ok(labels.includes('ОРТ Алеф'))
})

test('the culture palace has a walkable raised landing above the pavement',()=>{
  const x=411.875,z=39.52
  assert.ok(w.wall(x-.794*2,z-.609*2,.92))
  assert.ok(!w.wall(x-.794*2,z-.609*2,.32))
  assert.ok(w.ground(x-.794*2,z-.609*2)>w.ground(x-.794*8,z-.609*8)+.5)
})

test('each surveyed outdoor venue has usable seating without blocking a path',()=>{
  const tables=[...avenueLayout(w).values()].flat().filter(f=>f.outdoor)
  const served=new Set(tables.map(f=>f.outdoor))
  const absent=w.city.items.filter(i=>i.node&&[2431416232,12855449784].includes(i.node)&&!served.has(i.node))
  assert.deepEqual(absent.map(i=>i.name),[])
  // Outdoor venues mapped after 2016 (Пурі Чвені, People Cafe,
  // BLAST, Da Vinci, Піца-Сіті, Барбекю №1, Coffee Mood…) are later
  // tenants (src/eraShops.ts), so their terraces are absent from 2015–2016.
  // The cafe at 169 was mapped anonymously in 2016. Its 2026 outdoor seating
  // must not appear in the 2016 forecourt. The dated catalogue seats Loft,
  // Добра Кава, Токи, Тырло, Teplo, Шелест, Фиеста, Вулкан and Рино; Пинта
  // seats its guests in the pavilion on the end of 171 (src/pintaPavilion.ts),
  // Аристократ inside its open colonnade (src/aristokrat.ts).
  const dated=new Set(cafes.map(cafeKey))
  for(const node of served)assert.ok(node<4.6e9||dated.has(node!),String(node))
  assert.ok(!served.has(442489297))
  assert.ok(served.has(622289891),'Корова, Сталеварів 30')
  assert.ok(served.has(cafeKey(cafes.find(c=>c.id==='weekend')!)),'Уик-энд, Сталеварів 32')
  assert.equal(served.size,18)
  for(const {p,outdoor} of tables){
    assert.ok(!w.wall(...p,1.1)&&!w.wet(...p),String(outdoor))
    const c=w.near(...p)
    for(const e of c.edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>=e.r.w/2+1.05,String(outdoor))
    for(const d of c.walks)if(d.to)assert.ok(distance(p,nearest(...p,d.p,d.to))>=1.85,String(outdoor))
  }
})

test('the industrial frontage across from Alef steps up towards the avenue',()=>{
  const floors=(id:number)=>buildingStyle(w.city.buildings.find(b=>b.id===id)!).levels
  assert.ok(floors(162939762)>floors(162939761))
})

test('Yuvileinyi at 111 rises nine storeys beside the two-storey registry',()=>{
  const office=w.city.buildings.find(b=>b.id===5390584)!
  assert.equal(office.number,'111')
  assert.equal(buildingStyle(office).levels,9)
  assert.equal(buildingStyle(w.city.buildings.find(b=>b.id===5390583)!).levels,2)
  assert.ok(!w.wall(3654,2162,.32))
})

test('open-air sites never duplicate a mapped counter or occupy a path',()=>{
  const booths=[...w.cells.values()].flatMap(c=>c.details.filter(d=>d.id.startsWith('terrace/')))
  assert.ok(!booths.some(d=>d.id==='terrace/442489297'))
  const tables=[...avenueLayout(w).values()].flat().filter(f=>f.outdoor)
  for(const {p:[p]} of booths){
    const cell=w.near(...p)
    assert.ok(w.wall(...p,.3))
    assert.equal(cell.covers.filter(d=>d.kind==='kiosk'&&distance(p,d.p[0])<7).length,1)
    assert.ok(tables.every(t=>distance(t.p,p)>3.1))
    assert.ok(cell.edges.every(e=>distance(p,nearest(...p,e.a,e.b))>e.r.w/2+2))
  }
})

test('numbered school pins, direct footprints and the two halls at 21 resolve to classroom blocks',()=>{
  const labels=civicLabels(w.city)
  for(const [id,n] of [[353802200,15],[354789990,52],[379096451,65],[103801283,78],
    [112577405,94],[475669939,39],[378530127,70],[60908526,72]]){
    const b=w.city.buildings.find(b=>b.id===id)!
    assert.equal(schools.get(b.id),n)
    assert.equal(labels.filter(([,label])=>label==='№'+n).length,1)
  }
  // The campus is not a classroom. The photographed gymnasium occupies
  // way 901653413 (docs/city-review.md, location 73 and gymnasium.spec.ts).
  for(const id of [60908546,353798463,718485389,154388619])assert.ok(!schools.has(id))
  assert.equal(schools.get(901653413),50)
  assert.equal(labels.filter(([,label])=>label==='№50').length,1)
  const first=w.city.buildings.find(b=>b.name==='Середня школа №1')!
  assert.equal(first.id,60905951)
  assert.equal(schools.get(first.id),1)
})
