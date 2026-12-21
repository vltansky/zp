import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {visibleFronts,shopfronts} from '../src/storefronts.ts'
import {displayKind,fascia,frontageTop,interiors,kinds,retailStyle} from '../src/retail.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const shops=world.city.buildings.flatMap(b=>[...shopfronts.get(b)?.values()??[]].flat())

test('retail keeps mapped names and categories at existing addresses',()=>{
  // Both indoor pins at 214 belong to the square frontage. A nearest-wall
  // match can shift the bank onto the gallery or Laura into the courtyard.
  const wing=world.city.buildings.find(b=>b.id===87150230)!
  const front=shopfronts.get(wing)?.get(wing.p[0])??[]
  for(const node of [1072820579,4320217706]){
    assert.equal(front.filter(s=>'node' in s.source&&s.source.node===node).length,1)
  }
  // Includes named retail buildings without a mapped tenant and the dated
  // 2015–2016 shop and cafe catalogue, which leaves later tenants unsigned
  // (src/eraShops.ts, src/cafeCatalogue.ts). Pass 3 signs bars, pubs, post
  // offices, clinics, hotels, unnamed tenants and outline tenants, and hides
  // later cafés, banks, pharmacies and shops across the map (611 before).
  // Кинотеатр «Байда» signs the detached part 9298377.
  // Пинта's sign belongs to its pavilion model, not to a generated shopfront
  // (src/pintaPavilion.ts), and «Аристократ»'s name is on its frieze (src/aristokrat.ts).
  // Moving the two named tenants to their actual entrance at 214
  // displaces the generic bank sign on the same bay.
  assert.ok(!front.some(s=>s.name==='Банк'))
  // The reviewed 2016 ruins restore the mapped Епіцентр К storefront.
  // Українка 162885475 has only party walls long enough for a sign; its
  // 3.1 m street edge is below the wall minimum, so it stays unsigned.
  // Galaktika adds one unit. Korova and Red Room reuse two unnamed cafés.
  // Divan, Espressio and the previously anonymous Slavutych add three signs.
  // Four Sobornyi bays keep their glass without unverified tenant names.
  // At 226 the 2015 electronics store and bank occupy all three later bays.
  // January photos identify La Rose and the dentist. The coffee booth is freestanding.
  // Two shops and Уик-энд replace seven undated shop labels on Stalevariv.
  // The shop at Heroiv Krut 5 adds one frontage without a tenant name.
  // Fifteen photographed Sobornyi shops replace three later tenants in the EVA wing.
  assert.equal(shops.length,875)
  assert.equal(interiors[retailStyle(shops.find(s=>s.name==='ARISTA')!.source,31).index],'jewelry')
  for(const [name,kind] of [['ПЛЯЦКИ','bake'],['Стоматологія','studio'],['Бар','cafe'],['Щасливі ніжки','studio'],['Coffee Life','cafe'],['Шара','pharmacy'],['ZEPHYR STORE - Інтернет-магазин','clothes'],['Сільпо','market']]){
    const r=shops.find(s=>s.name===name)!
    assert.equal(displayKind(r.source),kind,name)
  }
  assert.equal(displayKind({type:'shop',p:[1,1],name:'Аптека'}),'general')
  assert.equal(displayKind({type:'retail',id:1,p:[],shop:'bakery'}),'bake')
  for(const shop of shops){
    const style=retailStyle(shop.source,207)
    assert.ok(style.index>=0&&style.index<interiors.length)
    assert.equal(style.index,retailStyle(shop.source,302).index)
  }
})

test('interior displays use mapped product types independently of the sign palette',()=>{
  for(const [retail,layout] of [
    ['mobile_phone','devices'],['computer','devices'],['mobile_phone_accessories','devices'],
    ['pawnshop','general'],['pawnbroker','office'],['travel_agency','office'],['copyshop','office'],
    ['jewelry','jewelry'],['furniture','showroom'],['general','general']
  ]){
    const style=retailStyle({type:'shop',p:[1,1],name:'Shop',retail},22)
    assert.equal(style.kind,'general')
    assert.equal(interiors[style.index],layout,retail)
  }
  assert.deepEqual(interiors.slice(0,kinds.length),kinds)
  assert.equal(new Set(interiors).size,interiors.length)
  assert.equal(interiors.length,12)
})

test('Sobornyi 149 bank keeps its full entrance clear on the uphill wall',()=>{
  const b=world.city.buildings.find(b=>b.id===60908477)!
  const shop=[...shopfronts.get(b)!.values()].flat().find(s=>'node' in s.source&&s.source.node===432499680)!
  const grade=world.height(1440.86,664.84)
  const second=b.p.reduce((sum,p)=>sum+world.height(...p),0)/b.p.length+3.05
  const bands=[{...shop,grade}]
  const ceiling=frontageTop(bands,shop.center-shop.width/2-.8,3.04,second)
  assert.ok(ceiling>second+.24&&ceiling<second+3.05)
  assert.ok(ceiling>=grade+2.76)
  assert.equal(frontageTop(bands,shop.center+shop.width/2+2,3.04,second),-Infinity)
})

test('a rising sidewalk cannot hide the fascia behind the next balcony',()=>{
  const b=world.city.buildings.find(b=>b.id===118587482)!
  const y=b.p.reduce((sum,p)=>sum+world.height(...p),0)/b.p.length
  const ground=world.height(149,-178)
  const available=y+3.05+.1-ground
  const low=fascia(available)
  assert.ok(low.projection>1.12)
  assert.ok(low.base>=2.2)
  assert.ok(fascia(4.25).projection<.7)
})

test('the two documented Sobornyi 196 displays share one uninterrupted footway',async()=>{
  const {pavedRuns}=await import('../src/retail.ts')
  const b=world.city.buildings.find(b=>b.id===47497952)!
  const front=visibleFronts(b)!.get(b.p[0])!
  const snapshot=front.map(r=>r.center)
  const runs=pavedRuns(front)
  assert.equal(runs.length,1)
  assert.ok(runs[0][0]<61&&runs[0][1]>72)
  assert.deepEqual(front.map(r=>r.center),snapshot)
  assert.deepEqual(pavedRuns(front.slice(0,1)),[])
  assert.deepEqual(pavedRuns([front[0],front[2]]),[])
})

test('unverified Sobornyi occupants leave glass on their original bays without signing another wall',()=>{
  const expected=new Map([
    [14175391650,[47497952,0]],[14175391651,[47497952,0]],
    [11435610417,[430218954,2]],[13039027934,[516064592,0]]
  ])
  const seen:number[]=[]
  for(const b of world.city.buildings){
    for(const [a,row] of visibleFronts(b)??[])for(const shop of row){
      const node='node' in shop.source?shop.source.node:undefined
      if(node===undefined||!expected.has(node))continue
      assert.deepEqual([b.id,b.p.indexOf(a)],expected.get(node))
      assert.equal(shop.source.type,'frontage')
      assert.equal(shop.name,'')
      assert.ok(!shopfronts.get(b)?.get(a)?.includes(shop))
      seen.push(node)
    }
  }
  assert.deepEqual(seen.sort(),[...expected.keys()].sort())
  for(const node of [14189004473,5763923953]){
    assert.ok(shops.some(s=>'node' in s.source&&s.source.node===node&&s.name))
  }
})

test('Stalevariv keeps glazing for unsigned premises without adding a tenant',()=>{
  const expected=new Map([[1328912591,3],[47497168,1],[47497162,1],[47497164,3],[194517341,2],[47497172,3]])
  const seen=new Set<number>()
  for(const b of world.city.buildings){
    const edge=expected.get(b.id)
    if(edge===undefined)continue
    const a=b.p[edge]
    const row=visibleFronts(b)?.get(a)??[]
    if(b.id===47497172)assert.ok(row.some(s=>s.name==='Славутич'))
    assert.equal(row.filter(s=>!s.name).length,b.id===47497172||b.id===47497168?0:b.id===47497162?2:1,String(b.id))
    assert.deepEqual(row.filter(s=>s.name),shopfronts.get(b)?.get(a)??[])
    for(const s of row)for(const t of row)if(s!==t)assert.ok(Math.abs(s.center-t.center)>(s.width+t.width)/2)
    seen.add(b.id)
  }
  assert.equal(seen.size,expected.size)
})

test('the two January 2015 photos keep a single business per opening on Stalevariv',()=>{
  for(const [id,edge,label] of [[47497168,1,'СТОМАТОЛОГИЯ'],[47497172,3,'La Rose']] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    const row=visibleFronts(b)?.get(b.p[edge])??[]
    assert.equal(row.filter(f=>f.name===label).length,1,label)
    assert.ok(row.every(f=>f.name))
    const sorted=row.slice().sort((a,b)=>a.center-b.center)
    for(let i=1;i<sorted.length;i++)assert.ok(sorted[i].center-sorted[i-1].center>(sorted[i].width+sorted[i-1].width)/2)
    if(id===47497168)assert.deepEqual(sorted.map(s=>s.name),['Espressio',label])
  }
})

test('the two sides of Stalevariv retain distinct dated entrances and unsigned displays',()=>{
  const rows=[
    [1297695760,5,['','Грация','Одиссей']],[164367186,5,['']],[312042987,7,['']],
    [47497171,1,['']],[47497172,2,['']],[47497173,2,['']],
    [47497173,3,['Карсі Хоровац','Уик-энд','Red Room']],
    [47497162,1,['Кафе','','Азия','']],[842567043,3,['BORODA BAR']]
  ] as const
  for(const [key,edge,labels] of rows){
    const b=world.city.buildings.find(b=>b.id===key)!
    const list=[...visibleFronts(b)?.get(b.p[edge])??[]].sort((a,b)=>a.center-b.center)
    assert.deepEqual(list.map(s=>s.name),labels,String(key))
    for(let i=1;i<list.length;i++)assert.ok(list[i].center-list[i-1].center>(list[i].width+list[i-1].width)/2)
  }
})

test('both Stalevariv rows retain their wall axes and street-facing displays',async()=>{
  const {blocks}=await import('../src/stalevarivBlocks.ts')
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const {walls}=await import('../src/storefronts.ts')
  const houses=['7','11','12','14-А','15','18','21','23','24','25','26','30','32']
  const seen=new Set<string>()
  for(const [id,plan] of blocks){
    const b=world.city.buildings.find(b=>b.id===id)!
    seen.add(b.number!)
    const wall=walls(b).find(w=>w.a===b.p[plan.edge])!
    const fronts=visibleFronts(b)?.get(wall.a)
    assert.ok(fronts?.length,String(id))
    assert.ok(fronts.every(f=>f.center>f.width/2&&f.center+f.width/2<wall.length))
    const style=buildingStyle(b)
    assert.equal(style.brick,plan.brick)
    assert.equal(style.tint,plan.wall)
    for(const at of plan.balconies)assert.ok(at>0&&at<1)
  }
  assert.deepEqual(seen,new Set(houses))
})

test('outer Stalevariv balcony rows face the street and preserve the market stalls',async()=>{
  const {streetBlocks,blocks}=await import('../src/stalevarivBlocks.ts')
  const {walls}=await import('../src/storefronts.ts')
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const expected=new Set(['1/30','3','8','22','31-А','36','38'])
  const street=city.roads.filter(r=>r.name==='вулиця Сталеварів').flatMap(r=>r.p)
  assert.ok(street.length)
  for(const [id,plan] of streetBlocks){
    if(blocks.has(id))continue
    const b=city.buildings.find(b=>b.id===id)!
    assert.ok(expected.delete(b.number!),String(id))
    const {a,end,length}=walls(b).find(w=>w.a===b.p[plan.edge])!
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    const x=(end[0]+a[0])/2,z=(end[1]+a[1])/2
    const near=street.reduce((p,q)=>Math.hypot(q[0]-x,q[1]-z)<Math.hypot(p[0]-x,p[1]-z)?q:p)
    assert.ok((near[1]-z)*u-(near[0]-x)*v>0,String(id))
    assert.ok(buildingStyle(b).domesticBalconies)
    if(b.number==='38')assert.equal(plan.balconies.length,0)
    else assert.ok(plan.balconies.length>=4)
  }
  assert.equal(expected.size,0)
})
