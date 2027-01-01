import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {distance,nearest,inside} from '../src/geography.ts'
import {indexShops,pavedFronts,shopDoor,shopfronts,snapReach} from '../src/storefronts.ts'
import {buildingTenant,eraItems} from '../src/eraShops.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import {retailStyle} from '../src/retail.ts'
// @ts-expect-error -- plain ESM data script without declarations
import {atCutoff} from '../data/eraTenants.mjs'
import type {Building,City,Item,Point} from '../src/types.ts'

const {city,world}=surveyWorld

test('Storefronts use mapped names once per building and respect non-commercial landmarks',()=>{
  let poiCount=0
  const protectedIds=new Set(world.city.places.map(place=>place.way))
  for(const b of city.buildings){
    const signs=shopfronts.get(b)
    if(!signs)continue
    assert.ok(!protectedIds.has(b.id))
    const names=new Set<string>()
    for(const [p,list] of signs){
      assert.ok(b.p.includes(p))
      for(const shop of list){
        assert.ok(!names.has(shop.name))
        names.add(shop.name)
        assert.equal(shop.name,shop.source.name)
        for(const other of list)if(shop!==other){
          assert.ok(Math.abs(shop.center-other.center)>=(shop.width+other.width)/2)
        }
        if('id' in shop.source){
          assert.equal(b.id,shop.source.id)
        }else{
          const q=shop.source.p
          const nearestWall=Math.min(...b.p.map((a,i)=>distance(q,nearest(...q,a,b.p[(i+1)%b.p.length]))))
          assert.ok(nearestWall<=(inside(...q,b.p)?8.75:snapReach))
          poiCount++
        }
      }
    }
  }
  assert.ok(poiCount>500)
})

test('named retail footprints keep one entrance even without a shop tag',()=>{
  const named=city.buildings.filter(b=>b.type==='retail'&&b.name&&!b.shop)
  // The expansion adds Заводський ринок and Авангард and restores the full Амстор footprint.
  assert.equal(named.length,25)
  // A mapped tenant takes priority over the less specific outline.
  const tenants=new Map([[413658746,4471778489],[476436604,4163211991],
    [112569922,4550934953],[224730852,2335222341],[224731381,9430357503]])
  // Height corrections can replace the imported object. The frontage
  // index uses the rendered building, including the low Термінал cashier.
  const rendered=new Map(world.city.buildings.map(b=>[b.id,b]))
  for(const raw of named){
    if(raw.id===782601947){
      // The old west frontage ran right across the open pump lane.
      const cashier=rendered.get(raw.id)!
      assert.deepEqual(cashier.p,raw.p.slice(1,8))
      assert.equal(cashier.name,raw.name)
      assert.ok(!shopfronts.has(cashier))
      continue
    }
    if(raw.id===82487561){
      assert.equal(raw.amenity,'marketplace')
      assert.equal(raw.name,'Заводський ринок')
      assert.ok(!rendered.has(raw.id)&&!shopfronts.has(raw))
      continue
    }
    const b=rendered.get(raw.id)!
    assert.deepEqual(b.p,raw.p)
    const fronts=shopfronts.get(b)
    const signs=[...fronts?.values()??[]].flat()
    assert.equal(signs.length,1,String(b.name))
    const source=signs[0].source
    if(tenants.has(b.id))assert.equal('node' in source&&source.node,tenants.get(b.id))
    else assert.equal(signs[0].source,b)
    if(b.id===162939766)assert.ok(fronts?.has(b.p[3]),'face the forecourt')
  }
})

test('shopping centres face their photographed approaches instead of the nearest service lane',()=>{
  for(const [id,start] of [[162939766,3],[199519495,1],[300598215,2],[112577418,2],[785827982,1]]){
    const b=city.buildings.find(b=>b.id===id)!
    const main=shopfronts.get(b)?.get(b.p[start])?.filter(s=>'id' in s.source&&s.source.id===id)
    assert.equal(main?.length,1,b.name)
    if(id===112577418){
      assert.equal(main[0].name,'BILLA')
      assert.ok(Math.abs(main[0].center-distance(b.p[start],b.entrances![0]))<.1)
    }
  }
})

test('a footway point names the facing wall within reach, never across a road or from a pavilion',()=>{
  const shop:[number,number][]=[[0,0],[20,0],[20,12],[0,12]]
  const index=(items:Item[],crosses=false,extra:Building[]=[])=>{
    const b:Building={id:1,type:'yes',p:shop.map(p=>[...p] as Point)}
    const c={buildings:[b,...extra],items,places:[]} as unknown as City
    indexShops(c,()=>[b,...extra],()=>5,()=>crosses)
    return [...shopfronts.get(b)?.values()??[]].flat().map(f=>f.name)
  }
  assert.deepEqual(index([{type:'shop',p:[10,-6],name:'Кафе'}]),['Кафе'],'6 m off the facade')
  assert.deepEqual(index([{type:'shop',p:[10,-snapReach-.5],name:'Кафе'}]),[],'beyond reach')
  assert.deepEqual(index([{type:'shop',p:[10,-6],name:'Кафе'}],true),[],'across a carriageway')
  assert.deepEqual(index([{type:'shop',p:[23,-4],name:'Кафе'}]),[],'diagonal, past the corner')
  const kiosk:Building={id:2,type:'kiosk',p:[[8,-7],[12,-7],[12,-4],[8,-4]]}
  assert.deepEqual(index([{type:'shop',p:[10,-5.5],name:'Кафе'}],false,[kiosk]),[],'inside a pavilion')
})

test('the 2015–2016 filter hides later tenants and dates the newly signed ones',()=>{
  const out=eraItems([
    {type:'shop',p:[0,0],name:'Ощадбанк',node:13472915785,retail:'bank'},
    {type:'shop',p:[0,0],name:'Humana',node:13472915784,retail:'clothes'},
    {type:'shop',p:[0,0],node:442489217,retail:'cafe'},
    {type:'shop',p:[0,0],name:'Дніпро',node:2094917225,retail:'hotel'},
    {type:'shop',p:[0,0],name:'Post office',node:4235525438,retail:'post_office'},
    {type:'shop',p:[0,0],node:442489297,retail:'cafe'}
  ],[])
  assert.deepEqual(out.map(i=>i.type==='frontage'?'paved':i.name),['paved','Humana','Кафе','Днепр','Пошта',undefined])
  const outline=(id:number,tags:Partial<Building>)=>buildingTenant({id,type:'yes',p:[],...tags})
  assert.equal(outline(425071345,{name:'Senator',amenity:'restaurant'}),'Аристократ','2016 name from the OSM history')
  assert.equal(outline(1232751800,{name:'Coffee Art',amenity:'cafe'}),'','outline drawn after 2016')
  assert.equal(outline(354842521,{name:'Cartel',amenity:'restaurant'}),'','tagged after 2016')
  assert.equal(outline(300574801,{amenity:'cafe'}),'Сэн-Су-Яки','unnamed now, named in 2016')
  assert.equal(outline(1,{amenity:'cafe'}),'Кафе')
  assert.equal(outline(1,{name:'Школа',amenity:'school'}),undefined)
  assert.equal(outline(1,{name:'Дніпро',tourism:'hotel'}),'Дніпро')
})

test('OSM history decides the tenant as of the last day of 2016',()=>{
  const v=(timestamp:string,tags:Record<string,string>,visible=true)=>({timestamp,tags,visible})
  assert.deepEqual(atCutoff([v('2015-01-01T00:00:00Z',{amenity:'cafe'}),v('2020-01-01T00:00:00Z',{amenity:'cafe',name:'X'})]),{name:''})
  assert.deepEqual(atCutoff([v('2016-12-21T00:00:00Z',{amenity:'bar',name:'ЗЕВС'})]),{name:'ЗЕВС'})
  assert.deepEqual(atCutoff([v('2017-02-01T00:00:00Z',{amenity:'pub'})]),{later:true})
  assert.deepEqual(atCutoff([v('2014-01-01T00:00:00Z',{building:'yes'}),v('2022-01-01T00:00:00Z',{building:'yes',amenity:'cafe'})]),{later:true})
  assert.deepEqual(atCutoff([v('2014-01-01T00:00:00Z',{amenity:'cafe'}),v('2016-05-01T00:00:00Z',{},false)]),{later:true})
})

test('the exhibition entrance faces the forecourt and the hall clears its twelve metre ceiling',async()=>{
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const hall=city.buildings.find(b=>b.id===235295090)!
  const faces=shopfronts.get(hall)
  assert.equal(faces?.get(hall.p[2])?.[0].source,hall)
  assert.equal(faces?.size,1)
  const {rise,levels}=buildingStyle(hall)
  assert.ok(rise*levels>=12)
})

test('summer storefronts use the occupants before the retail conversions',()=>{
  const names=new Map([
    [113194755,'Сільпо'],
    [119505544,'Сільпо'],
    [119895677,'Сільпо'],
    [354412744,'Сільпо'],
    [426201673,'Вина мира'],
    [426202981,'Оптика'],
    [112565554,'Чайка'],
    [154736072,'Альпина'],
    [375539801,'СемьЯ'],
    [300539780,'Салон BMW'],
    [420487094,'ССС'],
  ])
  for(const [id,name] of names){
    const b=city.buildings.find(b=>b.id===id)!
    const fronts=[...shopfronts.get(b)?.values()??[]].flat()
    const own=fronts.filter(f=>'id' in f.source&&f.source.id===id)
    assert.deepEqual(own.map(f=>f.name),[name],String(id))
    assert.equal(own[0].source.name,name)
    assert.notEqual(b.name,name)
  }
})

test('unprofiled malls receive commercial glazing without replacing bespoke centres',async()=>{
  const {commercialWall}=await import('../src/centrePlan.ts')
  const ids=city.buildings.filter(b=>commercialWall(b)).map(b=>b.id)
  assert.deepEqual(ids,[118934176,163553759,163559953,378959351,1367410059,82509828,154151550,890644042,
    154157904,300628699,311086751,1482253614,200028071,112619600,112619603,113385785,195056679])
})

test('a single Varus faces Samsona at the mapped entrance without displacing ALLO',()=>{
  const b=city.buildings.find(b=>b.id===195056679)!
  const fronts=shopfronts.get(b)!
  assert.deepEqual([...fronts.values()].flat().map(s=>s.name).sort(),['ALLO','Varus'])
  const [varus]=fronts.get(b.p[2])!
  assert.equal(varus.name,'Varus')
  assert.equal(retailStyle(varus.source,0).chain?.id,'varus')
  assert.equal(fronts.get(b.p[3])![0].name,'ALLO')
  const [x,z]=b.p[2],[a,c]=b.p[1],w=distance(b.p[2],b.p[1]),u=(a-x)/w,v=(c-z)/w
  const door:Point=[x+u*shopDoor(varus),z+v*shopDoor(varus)]
  assert.ok(distance(door,b.entrances![0])<1.1)
  for(let d=.5;d<=6;d+=.5)assert.ok(!world.wall(door[0]-v*d,door[1]+u*d,.32),String(d))
})

test('EVA belongs to the curved retail pavilion, separate from the tower at Pavlokichkaska 15',async()=>{
  const {commercialWall}=await import('../src/centrePlan.ts')
  const pavilion=city.buildings.find(b=>b.id===82509828)!
  const tower=city.buildings.find(b=>b.id===82509789)!
  assert.equal(commercialWall(pavilion),true)
  assert.equal(commercialWall(tower),false)
  const fronts=shopfronts.get(pavilion)!
  assert.equal(fronts.size,1)
  const [eva]=fronts.get(pavilion.p[6])!
  assert.equal(retailStyle(eva.source,0).chain?.id,'eva')
  const [x,z]=pavilion.p[6],[a,c]=pavilion.p[5],len=distance(pavilion.p[6],pavilion.p[5])
  const u=(a-x)/len,v=(c-z)/len
  for(let d=.5;d<=6;d+=.5)assert.ok(!world.wall(x+u*shopDoor(eva)-v*d,z+v*shopDoor(eva)+u*d,.32))
})

test('Fortuna keeps a single frontage on Sobornyi and a clear approach',()=>{
  const b=city.buildings.find(b=>b.id===163559953)!
  const fronts=shopfronts.get(b)!
  assert.equal(fronts.size,1)
  const shops=fronts.get(b.p[4])!
  assert.deepEqual(shops.map(f=>f.name),['Фортуна'])
  const [door]=b.entrances!
  assert.ok(Math.abs(shops[0].center-distance(b.p[4],door))<.02)
  const [x,z]=door
  for(let d=.5;d<=8;d+=.5)assert.ok(!world.wall(x+d*.635,z-d*.773,.32),String(d))
})

test('Panorama has three levels and a glazed door on the eastern arc above the square',async()=>{
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const hall=city.buildings.find(b=>b.id===768655275)!
  assert.equal(buildingStyle(hall).levels,3)
  const faces=shopfronts.get(hall)
  // The photographed mall opened after the game period. Its approach
  // remains paved, but the modern name must not appear above this door.
  assert.equal(faces?.has(hall.p[13]),false)
  const entrance=pavedFronts(hall)?.get(hall.p[13])?.[0]
  assert.equal(entrance?.source,hall)
  assert.equal(entrance?.name,'')
  assert.equal(faces?.get(hall.p[21])?.[0].name,'Anabel Arto')
})

test('Panorama connects the rounded entrance to the paved square over a walkable landing',async()=>{
  const a=world.approaches.find(a=>a.buildingId===768655275)
  assert.ok(a?.steps)
  const {onFrontage}=await import('../src/frontageSurvey.ts')
  for(let d=.5;d<=8;d+=.25){
    const x=a.x-a.v*d,z=a.z+a.u*d
    assert.ok(onFrontage(x,z))
    assert.ok(!a.blocked(x,z,.32))
    if(d<=1)assert.equal(a.ground(x,z,0),a.floor)
  }
})

test('2016 shop pins on walls survive the unnamed import exactly once',()=>{
  const expected=new Map<number,[number,string]>([
    [3764168704,[353774236,'Райффайзен Банк Аваль']],
    [4281136550,[428987215,'Райффайзен Банк Аваль']],
    [4319211450,[99860880,'Райффайзен Банк Аваль']],
    [1321410809,[119505724,'Сільпо']],
    [1673193998,[112579548,'Сільпо']],
    [3047120435,[195056712,'Буревестник']],
    [3047120436,[195056712,'Благодія']],
    [3045854854,[109442871,'Дэнс']],
    [1143576337,[200241784,'Пошта']],
    [4045571651,[167771403,'Ломбард']],
    [4233401991,[164033423,'Торгівельний']],
    [4239175363,[112577419,'Перукарня']]
  ])
  const seen=new Set<number>()
  for(const b of world.city.buildings)for(const list of shopfronts.get(b)?.values()??[])for(const f of list){
    if(!('node' in f.source)||!f.source.node||!expected.has(f.source.node))continue
    const node=f.source.node
    assert.ok(!seen.has(node))
    assert.deepEqual([b.id,f.name],expected.get(node))
    seen.add(node)
  }
  assert.deepEqual(seen,new Set(expected.keys()))
})

test('August 2016 shop rows follow the Sobornyi walls without spanning a carriage arch',()=>{
  const rows:[number,number,string[]][]=[
    [47497960,0,['Unex Bank','Adidas','ALIBI','Тамада']],
    [60908477,4,['IdeaBank','Аптека низьких цін','FLEX','Люксоптика','Аптека Знижки','Art Service','ARISTA','Штори Розпродаж']],
    [60908481,2,['Ювелирный Луидор','Лексика','Золотий Вік','UkrSibbank','Лотерея Золотий кубок','ПриватБанк']],
    [184431117,0,["Colin's",'Престиж','Дешевая обувь','Одежда Скидки','Салон штор']],
    [52501585,2,['EVA']]
  ]
  for(const [id,start,order] of rows){
    const building=world.city.buildings.find(b=>b.id===id)!
    const a=building.p[start],end=building.p.at(start-1)!,length=distance(a,end)
    const shops=shopfronts.get(building)?.get(a)??[]
    const selected=shops.filter(s=>order.includes(s.name)).sort((a,b)=>a.center-b.center)
    assert.deepEqual(selected.map(s=>s.name),order)
    const gate=courtArches.get(building)
    for(const shop of selected){
      const {source,center,width}=shop
      if(!('fascia' in source&&source.fascia))continue
      assert.equal(width,source.fascia.width)
      assert.equal(retailStyle(source,31).tone,source.fascia.tone)
      assert.ok(center-width/2>0&&center+width/2<length)
      if(gate)assert.ok(Math.abs(distance(a,[gate.x,gate.z])-center)>width/2+gate.half)
      if(shop.name==='EVA')assert.ok(width===27&&center-width/2>58)
      if(shop.name==='Лексика')assert.ok(width>30)
    }
  }
})

test('September 2015 and summer 2016 avenue signs keep their wall and their order between mapped doors',()=>{
  const walls:[number,number,string[]][]=[
    [214177913,0,['Економ Продукти']],
    [279454653,0,['Алло','Аптека','EVA']],
    [353774274,0,['otpbank']],
    [60905849,6,['Техносток','Ломбард 24']],
    [353755043,2,['Зірка','Мебельный салон','Кінотеатр']],
    [1498754240,8,['Platinum Bank','Unex Bank']],
    [428986870,0,['Банк Хрещатик']],
    [164362728,2,['Аптека','JOOP!']],
    [430218954,2,['Алло','Page','Київстар']]
  ]
  for(const [id,edge,order] of walls){
    const b=world.city.buildings.find(b=>b.id===id)!
    const shops=shopfronts.get(b)?.get(b.p[edge])??[]
    const row=shops.filter(s=>'fascia' in s.source&&s.source.fascia).sort((a,b)=>a.center-b.center)
    assert.deepEqual(row.map(s=>s.name),order,String(id))
    if(id===60905849)assert.ok('node' in row[0].source&&row[0].source.node===4965892942)
    for(const s of row)assert.ok(s.center>s.width/2&&s.center+s.width/2<distance(b.p[edge],b.p.at(edge-1)!))
  }
})
