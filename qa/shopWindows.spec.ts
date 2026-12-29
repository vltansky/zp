import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {Player} from '../src/motion.ts'
import {distance,isDrive,nearest} from '../src/geography.ts'
import {wrapSlices} from '../src/anglerMural.ts'
import {markCell,chainRows,prints,printCell,tenantTag} from '../src/chains.ts'
import {interiors,retailStyle} from '../src/retail.ts'
import {boardRadius,shopBoards} from '../src/shopBoardPlan.ts'
import {allDay,openAt,packHours,schedule,schedules} from '../src/shopHours.ts'
import {hoursPlate,plaqueStep,printRects,shopPrint} from '../src/shopPrints.ts'
import {shopfronts} from '../src/storefronts.ts'
import {surveyWorld} from './surveyWorld.ts'

const world=surveyWorld.world
const shops=world.city.buildings.flatMap(b=>[...shopfronts.get(b)?.values()??[]].flat())
const room=(retail:string)=>interiors[retailStyle({type:'shop',p:[1,1],name:'x',retail},0).index]

test('each trade with goods of its own leaves the general shelves',()=>{
  for(const [tag,expected] of [['post_office','post'],['car_parts','auto'],['hardware','tools'],['chemist','cosmetics'],['optician','optics'],
    ['books','books'],['toys','toys'],['shoes','shoes'],['butcher','deli'],['alcohol','drinks'],['florist','flowers'],['hairdresser','salon'],
    ['clothes','clothes'],['pharmacy','pharmacy'],['bank','bank'],['convenience','market'],['bakery','bake'],['dentist','studio']])assert.equal(room(tag),expected,tag)
  // The whole city class: only mixed or unclassifiable trades stay general.
  const mixed=new Set(['general','-','mall','yes','variety_store','department_store','kiosk','pet','bicycle','erotic','second_hand','health_food',
    'tattoo','massage','funeral_directors','repair','cinema','marketplace','trade','gift','fishing','wholesale'])
  const left=shops.filter(s=>interiors[retailStyle(s.source,0).index]==='general').map(s=>tenantTag(s.source)??'-')
  for(const tag of left)assert.ok(mixed.has(tag),tag)
  assert.ok(left.length<shops.length*.1,String(left.length))
})

test('period storefronts draw the stock of the signed tenant at both distances',async()=>{
  const {Face,batches,storefront}=await importSource(`
    export {Face,batches} from './src/masonry.ts'
    export {storefront} from './src/facades.ts'`)
  for(const [id,name,tag,room] of [
    [426201673,'Вина мира','wine','drinks'],[426202981,'Оптика','optician','optics'],
    [1297695760,'Одиссей','books','books'],[1297695760,'Грация','clothes','clothes']
  ] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    const shop=[...shopfronts.get(b)!.values()].flat().find(s=>s.name===name)!
    assert.equal(tenantTag(shop.source),tag,name)
    for(const near of [false,true]){
      const buf=batches()
      storefront(new Face([0,0],[80,0],buf),shop,0,3,4,near)
      const {uvs,rooms}=buf.glass
      assert.equal(uvs.length,8,name)
      assert.equal(interiors[Math.floor(uvs[1])],room,name)
      if(!shop.portal)assert.equal(rooms.pack(4)[2]%16,schedule(tag,1,false),name)
    }
  }
})

test('door plate, door sign and window light share one schedule',()=>{
  const market=schedule('supermarket',.9,true),bank=schedule('bank',.9,true)
  assert.ok(openAt(market,20)&&!openAt(bank,20)&&openAt(bank,12))
  assert.equal(schedule('pawnbroker',.1,true),allDay)
  assert.notEqual(schedule('pawnbroker',.1,false),allDay,'chains keep the ordinary hours')
  for(let row=1;row<schedules.length;row++)for(let habit=0;habit<4;habit++){
    const code=packHours(row,habit)
    assert.ok(code>0&&code<256)
    assert.deepEqual([code%16,Math.floor(code/16)],[row,habit])
  }
  for(let hour=0;hour<24;hour+=.5)assert.ok(openAt(allDay,hour))
})

test('window prints fill free cells of the chain sheet without overlapping',()=>{
  const station=markCell('station')
  const taken=[...wrapSlices.map(({l,t})=>[l,t,500,120]),...prints.map(p=>{const {l,t}=printCell(p);return [l,t,76,120]}),
    // The last chain mark, in the left half of its row.
    [station.l,station.t,station.w,120]]
  const rects=printRects()
  assert.equal(rects.length,Object.keys(schedules).length-2+14)
  for(const [i,[l,t,w,h]] of rects.entries()){
    assert.ok(l>=2&&l+w<=1022&&t>=-128*chainRows&&t+h<=-128,'inside the reserved rows')
    for(const [a,b,c,d] of [...taken,...rects.slice(0,i)])assert.ok(l>=a+c||a>=l+w||t>=b+d||b>=t+h)
  }
  assert.equal(shopPrint('closed')[1]-shopPrint('open')[1],plaqueStep)
  assert.equal(shopPrint('closed')[0],shopPrint('open')[0])
  assert.notDeepEqual(hoursPlate(2),hoursPlate(7))
})

test('A-boards stand clear of walks, roads, doors and each other, and people pass them',()=>{
  const player=new Player(world),boards=[...world.cells.values()].flatMap(c=>shopBoards(world,c))
  assert.ok(boards.length>40&&boards.length<160,String(boards.length))
  for(const [i,{p,door}] of boards.entries()){
    assert.ok(!world.wall(...p,boardRadius))
    assert.ok(distance(p,door)>boardRadius+.6)
    assert.ok(player.free(...door,false),'the step stays reachable')
    for(const {r,a,b} of world.near(...p).edges)if(isDrive(r)&&!r.bridge)assert.ok(distance(p,nearest(...p,a,b))>r.w/2+boardRadius)
    for(const other of boards.slice(0,i))assert.ok(distance(p,other.p)>1.2)
  }
})

test('generic fronts gain signs in the shared batches, photographed and unknown ones do not',async()=>{
  const {Face,batches,storefront}=await importSource(`
    export {Face,batches} from './src/masonry.ts'
    export {storefront} from './src/facades.ts'`)
  const draw=(extra:object,front:object,near:boolean)=>{
    const b=batches()
    storefront(new Face([0,0],[20,0],b),{name:'Крамниця',center:10,width:6,source:{type:'shop',retail:'bank',p:[10,0],...extra},...front},0,3,4,near)
    return b
  }
  const repeats=(b:{sign:{uvs:number[]}})=>b.sign.uvs.filter((_,i)=>i%2===0).map(Math.floor)
  const generic=draw({},{},true),dated=draw({fascia:{width:6,tone:1}},{},true),unknown=draw({},{unsigned:true},true)
  assert.ok(repeats(generic).some(u=>u>=2&&u<32),'the door sign turns over')
  assert.ok(!repeats(dated).some(u=>u>1))
  assert.equal(unknown.sign.uvs.length,0)
  // Hours travel in the third room byte. The pane code stays as it was.
  for(const near of [true,false]){
    const {glass}=draw({},{},near),codes=glass.rooms.pack(4)
    assert.deepEqual([codes[0],codes[1]],[0,0])
    assert.equal(codes[2]%16,schedule('bank',1,false))
    assert.equal(Math.floor(glass.uvs[1]),interiors.indexOf('bank'))
  }
})

test('glass normals fit six bytes per vertex without moving oblique reflections',async()=>{
  const {batches,Group}=await importSource(`
    export {batches} from './src/masonry.ts'
    export {Group} from 'three'`)
  const {glass}=batches(),group=new Group()
  for(const [x,y,z] of [[0,0,0],[3,0,4],[3,2,4],[0,2,0]])glass.vertex(x,y,z,0xffffff,0,0)
  glass.quad()
  glass.add(group,false)
  const n=group.children[0].geometry.attributes.normal
  assert.equal(n.array.byteLength,n.count*6)
  assert.ok(Math.abs(n.getX(0)+.8)<.00002&&Math.abs(n.getZ(0)-.6)<.00002)
})
