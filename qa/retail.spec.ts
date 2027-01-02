import {importSource} from './mount.mjs'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {Player} from '../src/motion.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {chainFor} from '../src/chains.ts'
import {visibleFronts,shopDoor,shopfronts} from '../src/storefronts.ts'
import {displayKind,fascia,frontageTop,interiors,kinds,retailStyle} from '../src/retail.ts'
import {surveyWorld} from './surveyWorld.ts'

const {city,world}=surveyWorld
const shops=world.city.buildings.flatMap(b=>[...shopfronts.get(b)?.values()??[]].flat())

test('Charivna 163 has one street-facing supermarket with a clear approach',()=>{
  const block=world.city.buildings.find(b=>b.id===158438474)!
  const shop=visibleFronts(block)?.get(block.p[11])?.find(f=>'node' in f.source&&f.source.node===795660170)
  assert.ok(shop)
  assert.equal(shop.name,'Торговий Центр')
  assert.equal(shops.filter(f=>'node' in f.source&&f.source.node===795660170).length,1)
  const [x,z]=block.p[11],[u,v]=block.p[10],length=Math.hypot(u-x,v-z),door=shopDoor(shop)
  for(let d=.6;d<10;d+=.25)
    assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
})

test('Avramenka 5 has one salon facing the end approach, not the courtyard',()=>{
  const block=world.city.buildings.find(b=>b.id===378794710)!
  const end=visibleFronts(block)?.get(block.p[6])??[]
  const salon=end.find(f=>'node' in f.source&&f.source.node===4319752295)
  assert.equal(salon?.name,'Модна цирюльня')
  assert.equal(shops.filter(f=>'node' in f.source&&f.source.node===4319752295).length,1)
})

test('the Khortytsia restaurant occupies one hall with an entrance towards the west path',()=>{
  const b=world.city.buildings.find(b=>b.id===553318911)!
  const style=buildingStyle(b)
  assert.ok(style.publicHall&&!style.domesticBalconies)
  const fronts=visibleFronts(b)!
  assert.deepEqual([...fronts.keys()],[b.p[0]])
  const [shop]=fronts.get(b.p[0])!
  assert.equal(shop.name,'Запорізька Січ')
  assert.equal(shops.filter(f=>f.name===shop.name).length,1)
  assert.equal(displayKind(shop.source),'cafe')
  const [x,z]=b.p[0],[u,v]=b.p[11],length=Math.hypot(u-x,v-z),door=shopDoor(shop)
  for(let d=.6;d<12;d+=.25)
    assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
  assert.ok(!world.wall(-3479,-1013,.32))
})

test('Radystiv 54 has a single auto parts storefront on the recessed street wall',()=>{
  const block=world.city.buildings.find(b=>b.id===378838349)!
  const shop=visibleFronts(block)?.get(block.p[4])?.find(f=>f.name==='DETALI.ZP.UA')
  assert.ok(shop)
  assert.equal(shops.filter(f=>f.name===shop.name).length,1)
  assert.equal(interiors[retailStyle(shop.source,31).index],'auto')
  const [x,z]=block.p[4],[u,v]=block.p[3],length=Math.hypot(u-x,v-z)
  const door=shopDoor(shop)
  for(let d=.6;d<8;d+=.25){
    assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
  }
})

for(const [building,from,to,chain] of [
  [295806833,7,6,'atb'],[293586308,3,2,'eva'],[296930077,5,4,'silpo'], // Charivna
  [112049990,1,0,'atb'], // Budivelnykiv, west side
  [293584022,9,8,'atb'], // Charivna 145-Б
  [1159882933,1,0,'atb'], // Motorobudivnykiv 62-А
  [164033378,1,0,'atb'], // Zaporizka 4
] as const)
test(`Building ${building} has one ${chain} entrance on its surveyed street bay`,()=>{
  const hall=world.city.buildings.find(b=>b.id===building)!
  const fronts=visibleFronts(hall)!
  assert.deepEqual([...fronts.keys()],[hall.p[from]])
  const shops=fronts.get(hall.p[from])!
  assert.equal(shops.length,1)
  assert.equal(chainFor(shops[0].source)?.id,chain)
  const [x,z]=hall.p[from],[u,v]=hall.p[to],length=Math.hypot(u-x,v-z)
  const door=shopDoor(shops[0])
  for(let d=.6;d<10;d+=.25){
    assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
  }
})

for(const [building,from,to,name] of [[840153305,3,2,'Кафе'],[516995484,4,3,'Гюлістан'],[476436605,1,0,'Перевал']] as const)
test(`Charivna cafe ${building} has one shopfront facing the pavement`,()=>{
  const cafe=world.city.buildings.find(b=>b.id===building)!
  const fronts=visibleFronts(cafe)!
  assert.deepEqual([...fronts.keys()],[cafe.p[from]])
  assert.deepEqual(fronts.get(cafe.p[from])!.map(s=>s.name),[name])
  const [x,z]=cafe.p[from],[u,v]=cafe.p[to],length=Math.hypot(u-x,v-z)
  const door=shopDoor(fronts.get(cafe.p[from])![0])
  for(let d=.6;d<6;d+=.25)assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
})

test('the grocery at Chumachenka 124 keeps the pavement and the gap behind it clear',()=>{
  const grocery=world.city.buildings.find(b=>b.id===-4407407394)!
  const pin=shops.filter(s=>'node' in s.source&&s.source.node===4407407394)
  assert.equal(pin.length,1)
  assert.equal(pin[0].name,'Копійка')
  assert.ok(!chainFor(pin[0].source))
  assert.deepEqual([...visibleFronts(grocery)!.keys()],[grocery.p[0]])
  assert.ok(world.wall(8978,7077,.32))
  const [[x,z],[u,v]]=grocery.p,length=Math.hypot(u-x,v-z),door=shopDoor(pin[0])
  for(let d=.6;d<6;d+=.25)assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
  const [[a,b],[c,e]]=world.city.roads.find(r=>r.id===890252960)!.p
  for(let i=7069;i<=7085;i++){
    assert.ok(!world.wall(a+(c-a)*(i-b)/(e-b),i,.9))
    assert.ok(!world.wall(8984-.21*(i-7077),i,1.1))
  }
})

test('Nova Poshta 28 reuses its 2016 pin on the street return of Zaporizka 2',()=>{
  const block=world.city.buildings.find(b=>b.id===164033365)!
  const branch=shops.filter(s=>'node' in s.source&&s.source.node===4550935208)
  assert.equal(branch.length,1)
  assert.equal(branch[0].name,'Нова Пошта №28')
  assert.ok(visibleFronts(block)?.get(block.p[3])?.includes(branch[0]))
  const [x,z]=block.p[3],[u,v]=block.p[2],length=Math.hypot(u-x,v-z)
  const door=shopDoor(branch[0])
  for(let d=.6;d<10;d+=.25)assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
})

test('the west-side supermarket reuses the mapped ATB node and keeps the tower next door',()=>{
  const hall=world.city.buildings.find(b=>b.id===112049990)!
  assert.equal(hall.type,'retail')
  assert.equal(hall.shop,'supermarket')
  assert.equal(hall.levels,1)
  const bay=visibleFronts(hall)!.get(hall.p[1])![0]
  assert.ok('node' in bay.source&&bay.source.node===1277150132)
  assert.deepEqual(world.city.items.filter(o=>o.node===1277150132),[bay.source])
  const tower=world.city.buildings.find(b=>b.id===112067844)!
  assert.equal(tower.type,'apartments')
  assert.equal(tower.levels,16)
})

test('the 2015 ATB outline fills the gap at Charivna 145-Б without blocking its drive',()=>{
  const buildings=world.city.buildings.filter(b=>b.id===293584022)
  assert.equal(buildings.length,1)
  assert.equal(buildings[0].levels,1)
  assert.ok(world.wall(8355,1070,.32))
  assert.equal(withSingleStoreyServices(world.city).buildings.filter(b=>b.id===293584022).length,1)
  const road=world.city.roads.find(r=>r.id===293584418)!
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],[u,v]=road.p[i]
    for(let n=0;n<=20;n++)assert.ok(!world.wall(x+(u-x)*n/20,z+(v-z)*n/20,1.1))
  }
})

test('the Nasosna shop opens at the middle mapped door beside the tram',()=>{
  const row=world.city.buildings.find(b=>b.id===311086789)!
  assert.equal(row.levels,1)
  assert.equal(row.type,'retail')
  const shops=visibleFronts(row)?.get(row.p[0])??[]
  assert.equal(shops.length,1)
  assert.equal(shops[0].name,'Крамниця')
  const [x,z]=row.p[0],[u,v]=row.p[12],length=Math.hypot(u-x,v-z)
  const door=shopDoor(shops[0]),[a,b]=row.entrances![1]
  assert.ok(Math.abs(door-Math.hypot(a-x,b-z))<.1)
  for(let d=.6;d<4;d+=.25)assert.ok(!world.wall(a-(v-z)*d/length,b+(u-x)*d/length,.32))
})

test('Charivna 44 has its own Zolota Osin on the low street row ahead of the flats',()=>{
  const row=world.city.buildings.find(b=>b.id===476437850)!
  const front=visibleFronts(row)?.get(row.p[2])??[]
  const shop=front.find(f=>f.name==='Золота Осінь')
  assert.ok(shop)
  assert.ok(Math.abs(shop.center-10)<.01)
  for(const id of [476437853,476437854,476437852]){
    const tower=world.city.buildings.find(b=>b.id===id)!
    assert.ok(![...visibleFronts(tower)?.values()??[]].flat().some(f=>f.name===shop.name))
  }
})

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
  // The dedicated Galaktika sign replaces a generated unit. PROSTOR adds one. Korova and Red Room reuse two unnamed cafés.
  // Divan, Espressio and the previously anonymous Slavutych add three signs.
  // Four Sobornyi bays keep their glass without unverified tenant names.
  // At 226 the 2015 electronics store and bank occupy all three later bays.
  // January photos identify La Rose and the dentist. The coffee booth is freestanding.
  // Two shops and Уик-энд replace seven undated shop labels on Stalevariv.
  // The shop at Heroiv Krut 5 adds one frontage without a tenant name.
  // Fifteen photographed Sobornyi shops replace three later tenants in the EVA wing.
  // Eight September 2015 frontages supplement seven existing shop pins.
  // The arch at 169 replaces the generic bar generated from pub 442085471.
  // Signs read on the August 2016 panoramas outnumber the later brands they replace by four.
  // Three more stand on the corner of Перемоги and Сталеварів, issue #128.
  // «НАВИТЕЛ», a later pin with a Russian brand, lost its name (docs/no-russian-content.md).
  // Two unverified tenants at Павлокічкаська 25 retain unsigned glass (#353).
  // The pharmacy and optician at Hlazovoho 12 replace two modern labels (#351).
  // Istorychna 22 regains the supermarket named on its outline in 2016 (#305).
  // The later Аврора pin on Tenisna becomes unsigned glazing (#282).
  // Symchycha 57 restores the pharmacy beside the bank under its own arch (#272).
  // Dental surgery on Metalurhiv 5, inspection plan of November 2016 (#334).
  // Ivanova 1A regains the supermarket that moved to a separate pin (#386).
  // Ten shops on the corner of Sobornyi and Metalurhiv, panorama of 2016 (#395).
  // Золота Осінь on Чарівна, 44 (#625).
  // DETALI.ZP.UA opened its warehouse shop on Radystiv in April 2016 (#693).
  // ATB by the restaurant at Zaporizka 4 (#840).
  // One-storey shop on the Nasosna corner (#790).
  // ATB on Charivna 145-Б, missing building tag (#863).
  // Nova Poshta 28 on Zaporizka 2 (#841).
  // One bar on Persha Lyvarna, seen from three player positions.
  // Cafe on Charivna 145-В (#865).
  // Cafe on Charivna 52-А (#894).
  // Grocery next to Chumachenka 124 (#836).
  // Cashier at Charivna 54 (#895).
  // Single-storey ATB west of 14 Zhovtnia (#493).
  // ATB on Motorobudivnykiv 62-А (#606).
  // Pereval on Charivna 64 (#868).
  // Khortytsia restaurant facing the west path (#480).
  // Four shops on Charivna 56 and six along the Zavodska market entrance.
  // Four shopfronts on Charivna 145-Г.
  // The recessed supermarket pin on Charivna 163 now faces the street.
  // Coffeelab at Myru 14 reused the current pin but was already open in February 2016.
  assert.equal(shops.filter(s=>s.name==='Coffeelab').length,1)
  assert.ok(!shops.some(s=>'id' in s.source&&s.source.id===82487561))
  assert.equal(shops.filter(s=>s.name==='ТЦ «Рекордний»').length,1)
  assert.deepEqual(shops.filter(s=>['Dnipro-M','Rozetka','Hop Hey'].includes(s.name)).map(s=>s.name),[])
  assert.ok(!shops.some(s=>'node' in s.source&&[12105418276,12105418257].includes(s.source.node)))
  // Preobrazhenskoho 1-А has a blue cornice and a solid cashier beside the open canopy.
  assert.ok(!shops.some(s=>'node' in s.source&&[5869034290,14102660403].includes(s.source.node)))
  assert.equal(shops.filter(s=>s.name==='AFRICANA').length,1)
  // The covered rows at Oleksandrivskyi market replaced the one house whose walls
  // carried an unnamed pharmacy and cafe (#1104).
  assert.equal(shops.length,1264)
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
  // Four furnished rooms and twelve trades with goods of their own.
  assert.equal(interiors.length,24)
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
    [13039027934,[516064592,0]]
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
  for(const node of [5763923953]){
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
    [47497171,1,['']],[47497172,2,['']],[47497173,2,['PROSTOR']],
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
    // The game club now faces Zhabotynskoho, leaving the long wall residential.
    if(id===1434479416)assert.equal(fronts,undefined)
    else{
      assert.ok(fronts?.length,String(id))
      assert.ok(fronts.every(f=>f.center>f.width/2&&f.center+f.width/2<wall.length))
    }
    const style=buildingStyle(b)
    assert.equal(style.brick,plan.brick)
    assert.equal(style.tint,plan.wall)
    if(id===47497164){
      const red=style.tint>>16,green=style.tint>>8&255,blue=style.tint&255
      assert.ok(red>140&&red<green&&green<blue,'the street wall at Stalevariv 26 is light blue')
    }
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

test('the two March 2016 signs at 216 share one tenant and leave the side staircase open',async()=>{
  const building=world.city.buildings.find(b=>b.id===113812710)!
  const p=building.p,fronts=shopfronts.get(building)!
  const shop=fronts.get(p[0])!.find(s=>s.name==='Пижама всем')!
  assert.equal(shop.width,6.4)
  assert.equal(shops.filter(s=>s.name===shop.name).length,1)
  assert.ok(![...fronts.values()].flat().some(s=>s.name==='KRISTEL'))
  const {place,batches,Face,index}=await importSource(`
    export {place} from './src/places/sobornyi216.ts'
    export {batches,Face} from './src/masonry.ts'
    export {shopfronts as index} from './src/storefronts.ts'`)
  const [[id,{facade}]]=place.buildings
  assert.equal(id,building.id)
  index.set(building,fronts)
  const elevation=world.height.bind(world)
  const y=p.reduce((sum,a)=>sum+elevation(...a),0)/p.length
  const player=new Player(world),side=new Face(p[1],p[0],batches())
  for(let d=0;d<2.5;d+=.1){
    const along=side.length*.72+d
    assert.ok(player.free(side.x+side.u*along-side.v*.8,side.z+side.v*along+side.u*.8,false))
  }
  for(const lod of [0,1,2]){
    const b=batches(),expected=batches()
    assert.equal(facade({building,b,y,lod,elevation}),false)
    const f=new Face(p[1],p[0],expected)
    f.text(shop.name,0,0,1,0,0xfff6e5,true)
    if(lod<2)f.text('НОТАРІУС',0,0,1,0)
    assert.deepEqual(b.sign.uvs,expected.sign.uvs)
    const pos=b.sign.positions
    for(let i=0;i<120;i+=3){
      const along=(pos[i]-side.x)*side.u+(pos[i+2]-side.z)*side.v
      assert.ok(along>side.length-6&&along<side.length)
      assert.ok(pos[i+1]>elevation(...p[0])+2.1)
    }
  }
})

test('the unnamed grocery on Stalevariv 25 has a solid projecting bay and a clear walk',async()=>{
  const {groceryBay:g}=await import('../src/places/entrances/stalevariv25.ts')
  const b=world.city.buildings.find(b=>b.id===g.host)!
  const shops=visibleFronts(b)!.get(b.p[1])!
  const shop=shops.find(f=>'node' in f.source&&f.source.node===g.node)!
  assert.equal(shop.name,'')
  assert.ok(Math.abs(shop.center-g.at)<.001)
  for(const other of shops)if(other!==shop)assert.ok(Math.abs(other.center-g.at)>(other.width+g.width)/2)
  const entry=world.approaches.find(a=>a.buildingId===g.host)!
  const [x,z]=b.p[1],{u,v}=entry
  const wall=(a:number,d:number)=>world.wall(x+u*a-v*d,z+v*a+u*d,.25)
  for(const off of [-5,0,5]){
    assert.ok(wall(g.at+off,g.depth-.2))
    assert.ok(!wall(g.at+off,g.depth+.65))
  }
})

test('the August 2016 BILLA and clothing signs stay on their respective bays at every distance',async()=>{
  const {place,batches,Face,index}=await importSource(`
    export {place} from './src/places/billa.ts'
    export {batches,Face} from './src/masonry.ts'
    export {shopfronts as index} from './src/storefronts.ts'`)
  const [[id,{facade}]]=place.buildings
  const building=world.city.buildings.find(b=>b.id===id)!
  const ring=building.p.slice().reverse(),elevation=world.height.bind(world)
  index.set(building,shopfronts.get(building))
  const [x,z]=building.entrances![0],y=elevation(x,z)
  const f=new Face(building.p[2],building.p[1],batches())
  const player=new Player(world)
  assert.ok(player.free(x-f.v,z+f.u,false))
  for(const lod of [0,1,2]){
    const b=batches(),top=y+8.6
    assert.equal(facade({building,ring,b,top,lod,elevation}),false)
    let entrance=0,clothes=0
    for(let i=0;i<b.sign.positions.length;i+=3){
      const [u,v,w]=b.sign.positions.slice(i,i+3)
      const along=(u-x)*f.u+(w-z)*f.v
      if(along<-5){
        assert.ok(along>-22.2&&along<-7.6&&v>y+3.2&&v<y+5.3)
        clothes++
      }else{
        assert.ok(v>y+2.9&&v<y+4.3&&Math.hypot(u-x,w-z)<5)
        entrance++
      }
    }
    assert.equal(entrance,5*4)
    assert.equal(clothes,11*4)
    assert.ok(Math.max(...b.plain.positions.filter((_:number,i:number)=>i%3===1))>top+3)
  }
})

test('the three reports on Persha Lyvarna lead to one bar with a free street approach',()=>{
  const b=world.city.buildings.find(b=>b.id===-355344458)!
  assert.equal(withSingleStoreyServices(world.city).buildings.filter(o=>o.id===b.id).length,1)
  const fronts=visibleFronts(b)!
  assert.deepEqual([...fronts.keys()],[b.p[0]])
  const bar=fronts.get(b.p[0])![0]
  assert.equal(bar.name,'Підрізка')
  assert.equal(shops.filter(s=>s.name===bar.name).length,1)
  assert.equal(interiors[retailStyle(bar.source,31).index],'cafe')
  const [[x,z],,,[u,v]]=b.p,length=Math.hypot(u-x,v-z),door=shopDoor(bar)
  for(let d=.6;d<8;d+=.25)
    assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
})
