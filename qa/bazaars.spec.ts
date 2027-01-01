import test from 'node:test'
import assert from 'node:assert/strict'
import {bazaars,bazaarAt,coveredHallId,marketPavilion,marketTerritoryId,within} from '../src/bazaarGrounds.ts'
import {mapBlocker,planAll,planBazaar} from '../src/bazaarPlan.ts'
import {signNames} from '../src/bazaarAtlas.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {estimatedFloors} from '../src/residential.ts'
import {resolvedOutlines} from '../src/outlines.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const raw:City=surveyCity
const city={...raw,buildings:resolvedOutlines(raw.buildings)}
const byId=(id:number)=>raw.buildings.find(b=>b.id===id)!
const plans=planAll(city)
const unsigned=new Set(['w98977350','w98944323','w99145206','w82487561'])

test('mapped marketplaces retain their registry coverage and known survey gaps',()=>{
  const ids=new Set(bazaars.map(b=>b.osm))
  const mapped=[...(raw.campuses??[]).filter(c=>c.type==='marketplace').map(c=>c.id),
    ...raw.buildings.filter(b=>b.amenity==='marketplace').map(b=>'w'+b.id)]
  assert.ok(mapped.length>=7)
  // Preserve the unmapped layouts in the outer districts until
  // period evidence supports stalls and gates inside the imported footprints.
  assert.deepEqual(mapped.filter(id=>!ids.has(id)).sort(),[
    'w112050329','w112605947','w117334640','w119505691','w199366025','w409852145',
    'w430635632','w430636075','w440123015','w440123016','w50884870',
    'w697411071','w831778506','w890627375'
  ])
  assert.equal(ids.size,bazaars.length)
  // A copied ground must stay identical to the imported outline.
  for(const c of raw.campuses??[]){
    const b=bazaars.find(q=>q.osm===c.id)
    if(b)assert.deepEqual(b.ground,c.p,c.id)
  }
  const [l,t,r,d]=raw.bounds
  for(const b of bazaars)for(const [x,z] of b.ground)assert.ok(x>l&&x<r&&z>t&&z<d,b.id)
})

test('the market block no longer stands as one slab, the hall stays',()=>{
  assert.ok(raw.buildings.some(b=>b.id===marketTerritoryId))
  assert.ok(!city.buildings.some(b=>b.id===marketTerritoryId))
  assert.ok(city.buildings.some(b=>b.id===coveredHallId))
  const hall=buildingStyle(byId(coveredHallId))
  assert.equal(hall.levels,1)
  assert.ok(hall.hall&&hall.flat&&hall.rise>6)
})

test('mapped trading rows become one-storey pavilions, housing does not',()=>{
  const rows=city.buildings.filter(marketPavilion)
  assert.ok(rows.filter(b=>buildingStyle(b).stall).length>=40,`${rows.length} rows`)
  for(const b of rows){
    const s=buildingStyle(b)
    // A surveyed heritage facade or a housing register reading keeps its storeys.
    if(s.heritage||s.profile||estimatedFloors(b)!=null){assert.ok(!s.stall,String(b.id));continue}
    assert.deepEqual([s.levels,s.stall,s.domesticBalconies],[1,true,false],String(b.id))
  }
  // Three storeys on Velykyi bazaar and the four-storey blocks by the hall keep their tags.
  for(const id of [353742112,91234924,91234927])assert.ok(!marketPavilion(byId(id)),String(id))
  assert.ok(!marketPavilion(byId(coveredHallId)))
  assert.ok(raw.buildings.filter(b=>b.type==='apartments').every(b=>!marketPavilion(b)))
})

test('the trading row beside ATB on Makovskoho has no residential floors',()=>{
  const row=byId(476436599)
  const s=buildingStyle(row)
  assert.deepEqual([s.levels,s.stall,s.flat,s.domesticBalconies],[1,true,true,false])
  assert.ok(!marketPavilion(byId(378128355)))
  assert.ok(!marketPavilion(byId(378127279)))
  assert.ok(!marketPavilion({...row,levels:2}))
  assert.ok(!marketPavilion({...row,type:'apartments'}))
})

test('stalls stand inside their ground, clear of walls, roads and each other',()=>{
  for(const {bazaar:b,stalls,gate} of plans){
    assert.ok(stalls.length>=Math.min(b.limit,12),`${b.id}: ${stalls.length}`)
    assert.ok(stalls.length<=b.limit)
    if(unsigned.has(b.osm))assert.equal(gate,undefined)
    else assert.ok(gate,`${b.id} has an entrance arch`)
    const blocked=mapBlocker(city,b.ground)
    for(const s of stalls){
      const c=Math.cos(s.angle),n=Math.sin(s.angle)
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const x=s.x+u*s.width/2*c-v*s.depth/2*n,z=s.z+u*s.width/2*n+v*s.depth/2*c
        assert.ok(within(x,z,b.ground),`${b.id} corner outside`)
        assert.ok(!blocked(x,z,.3),`${b.id} corner at ${x.toFixed(1)},${z.toFixed(1)} meets a wall or road`)
      }
      assert.equal(bazaarAt(s.x,s.z),b)
    }
    // All rows of one market share an axis, so footprints compare as boxes.
    for(const [i,s] of stalls.entries())for(const q of stalls.slice(i+1)){
      const c=Math.cos(s.angle),n=Math.sin(s.angle),dx=q.x-s.x,dz=q.z-s.z
      const du=Math.abs(dx*c+dz*n),dv=Math.abs(dz*c-dx*n)
      assert.ok(du>=(s.width+q.width)/2-.01||dv>=(s.depth+q.depth)/2-.01,`${b.id} stalls overlap`)
    }
  }
})

test('layout is deterministic and every sign is painted',()=>{
  const again=planAll(city)
  assert.deepEqual(again.map(p=>p.stalls),plans.map(p=>p.stalls))
  const names=new Set(signNames)
  for(const {bazaar,stalls,gate} of plans){
    if(unsigned.has(bazaar.osm))assert.ok(stalls.every(s=>s.sign===undefined))
    else assert.ok(names.has(gate!.sign),bazaar.id)
    for(const s of stalls)if(s.sign)assert.ok(names.has(s.sign),s.sign)
  }
  const trades=new Set(plans.flatMap(p=>p.stalls.map(s=>s.trade)))
  for(const t of ['produce','fruit','flowers','meat','clothes','shoes','pets','secondhand','parts'])assert.ok(trades.has(t as never),t)
  assert.ok(plans.flatMap(p=>p.stalls).some(s=>s.sign))
})

test('a blocked ground yields no stalls and no gate',()=>{
  const plan=planBazaar(bazaars[0],()=>true)
  assert.deepEqual([plan.stalls.length,plan.gate],[0,undefined])
})

test('shoppers get clear aisles in front of the stalls',()=>{
  for(const {bazaar:b,aisles,stalls} of plans){
    if(stalls.length>=20)assert.ok(aisles.length>=1,b.id)
    const blocked=mapBlocker(city,b.ground)
    for(const [p,q] of aisles){
      assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>=9)
      for(let t=0;t<=1;t+=.05){
        const x=p[0]+(q[0]-p[0])*t,z=p[1]+(q[1]-p[1])*t
        assert.ok(within(x,z,b.ground)&&!blocked(x,z,.3),`${b.id} aisle crosses a wall`)
        // Stall counters keep at least a shoulder's width from the walking line.
        for(const s of stalls)assert.ok(Math.hypot(s.x-x,s.z-z)>Math.min(s.depth,s.width)/2+.6,`${b.id} aisle runs through a stall`)
      }
    }
  }
})

test('Krytyi keeps shops and covered rows on both reported sides of the hall',()=>{
  const {stalls}=plans.find(p=>p.bazaar.osm==='w89948267')!
  const west=stalls.filter(s=>s.x<1240&&s.z<65)
  assert.ok(west.filter(s=>s.style==='shed').length>=20)
  assert.ok(west.filter(s=>s.style==='lockup').length>=10)
  assert.ok(stalls.filter(s=>s.style==='lockup'&&s.z>90&&s.x<1290).length>=10)
  assert.ok(stalls.some(s=>s.style==='lockup'&&s.z<0))
  assert.ok(stalls.some(s=>s.style==='lockup'&&s.x>1390))
})

test('the clothing market on Tenisna retains all three mapped buildings and the eastern entrance',()=>{
  const {bazaar,gate,stalls}=plans.find(p=>p.bazaar.osm==='w697411070')!
  assert.equal(gate?.sign,'rechovyi')
  assert.ok(gate&&Math.hypot(gate.x-2758,gate.z+5212)<1)
  assert.equal(stalls.length,26)
  assert.ok(stalls.every(s=>s.style==='rack'&&s.trade==='clothes'))
  assert.ok(bazaar.fittingPads)
  const secondHand=byId(311086441)
  assert.equal(secondHand.shop,'second_hand')
  assert.ok(!marketPavilion(secondHand))
  for(const id of [311086714,311086723]){
    assert.ok(marketPavilion(byId(id)))
    assert.equal(buildingStyle(byId(id)).levels,1)
  }
})

test('Voznesenivskyi keeps the Peremohy gate and reaches the parking end by the river within its stall budget',()=>{
  const {stalls,gate,aisles}=plans.find(p=>p.bazaar.osm==='w162824582')!
  assert.equal(stalls.length,340)
  assert.ok(gate&&Math.hypot(gate.x-1440,gate.z-1905)<5)
  for(let z=1900;z<2200;z+=50)assert.ok(stalls.filter(s=>s.z>=z&&s.z<z+50).length>=20,String(z))
  assert.ok(stalls.some(s=>s.z>2200&&s.x<1340))
  assert.ok(aisles.some(([a,b])=>Math.min(a[1],b[1])<2000&&Math.max(a[1],b[1])>2180))
})

test('Malyi keeps trading rows at the Zaporizka end and across the eastern square, separate from the animal market',()=>{
  const {bazaar,stalls,gate,aisles}=plans.find(p=>p.bazaar.osm==='w179278321')!
  assert.equal(stalls.length,110)
  assert.equal(gate?.sign,'maly')
  for(const [x,z] of [[3951,2893],[3990,2830],[4070,2830],[4102,2814]]){
    assert.ok(stalls.filter(s=>Math.hypot(s.x-x,s.z-z)<28).length>=6)
    assert.ok(aisles.some(l=>l.some(([u,v])=>Math.hypot(u-x,v-z)<31)))
  }
  assert.ok(stalls.filter(s=>Math.hypot(s.x-4102,s.z-2814)<12).length>=10)
  assert.ok(aisles.some(l=>l.some(([x,z])=>Math.hypot(x-4116,z-2791)<18)))
  assert.ok(!stalls.some(s=>s.trade==='pets'))
  assert.equal(bazaarAt(4070,2830),bazaar)
})

test('Zavodskyi market opens only the territory and keeps its southern neighbour',()=>{
  const site=byId(82487561)
  assert.equal(site.amenity,'marketplace')
  assert.ok(!city.buildings.includes(site))
  assert.ok(city.buildings.includes(byId(311086686)))
  const surveyed={...site,levels:1}
  assert.deepEqual(resolvedOutlines([surveyed]),[surveyed])
  const {stalls}=plans.find(p=>p.bazaar.osm==='w82487561')!
  assert.equal(stalls.length,110)
  assert.ok(stalls.some(s=>s.style==='shed'))
})
