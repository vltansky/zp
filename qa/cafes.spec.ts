import {inner,outer} from '../src/shevchenkoPlan.ts'
import {surveyWorld} from './surveyWorld.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,isDrive,isRail,nearest} from '../src/geography.ts'
import {inCrossing} from '../src/crossings.ts'
import {shopDoor,shopfronts,walls,type Frontage} from '../src/storefronts.ts'
import {cafes,cafeKey,cafeItems,terraceKeys} from '../src/cafes.ts'
import {lateFood,unnamedFood} from '../src/cafeCatalogue.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {avenueStreet} from '../src/avenueStreet.ts'
import {cafeAwning,cafeBlade,cafeWindow,cloth} from '../src/cafeFront.ts'
import type {Point} from '../src/types.ts'

const {city,world}=surveyWorld
const fronts=new Map<number,{b:number;front:Frontage;a:Point}>()
for(const b of world.city.buildings)for(const [a,list] of shopfronts.get(b)??[])for(const front of list){
  const s=front.source
  if('node' in s&&s.node!==undefined)fronts.set(s.node,{b:b.id,front,a})
}
// Core corridors of the 2015–2016 centre: Sobornyi between Metalurhiv and
// Festyvalna, the Shevchenko boulevard and the first Metalurhiv blocks.
const corridors={stalevariv:[650,275,1320,1040],sobornyi:[-1015,-1500,2800,1700],bulvar:[-650,-200,560,1250],metallurgov:[-900,-1800,260,-80],mayakovsky:[1050,300,1700,850]} as const

test('the cafe catalogue is dated, sourced, unique and inside its corridor',()=>{
  assert.ok(cafes.length>=12,`${cafes.length} venues`)
  const ids=new Set<string>(),nodes=new Set<number>()
  const [x0,z0,x1,z1]=city.bounds
  for(const c of cafes){
    assert.ok(!ids.has(c.id),c.id);ids.add(c.id)
    assert.equal(c.era,'2015-2016',c.id)
    assert.match(c.source,/^https:\/\//,c.id)
    assert.match(c.date,/^201[3-7](-\d\d){0,2}$/,c.id)
    assert.ok(['high','medium','low'].includes(c.confidence),c.id)
    assert.ok(c.name.trim()&&c.address.trim(),c.id)
    const key=cafeKey(c)
    assert.ok(!nodes.has(key),c.id);nodes.add(key)
    if(c.node!==undefined){
      assert.ok(city.items.some(i=>i.node===c.node),`${c.id} node ${c.node}`)
      assert.ok(!lateFood.has(c.node),c.id)
    }else assert.ok(c.p&&city.buildings.some(b=>b.id===c.building),`${c.id} needs a facade point on a mapped building`)
    const p=c.p??city.items.find(i=>i.node===c.node)!.p
    assert.ok(p[0]>x0&&p[0]<x1&&p[1]>z0&&p[1]<z1,c.id)
    const [a,b,e,f]=corridors[c.corridor]
    assert.ok(p[0]>a&&p[0]<e&&p[1]>b&&p[1]<f,`${c.id} outside ${c.corridor}`)
  }
})

test('later food tenants leave an unsigned frontage and catalogue venues keep their sign',()=>{
  const items=cafeItems(city.items,city.buildings)
  for(const node of lateFood){
    assert.ok(city.items.some(i=>i.node===node),String(node))
    assert.ok(!items.some(i=>i.node===node))
  }
  // Landmark-drawn catalogue venues (Пинта's pavilion) also leave their mapped point unsigned,
  // as do the unnamed cafe at 171 and the former pub at 169.
  for(const node of [442489217,442085471])assert.ok(!items.some(i=>i.node===node))
  assert.equal(items.filter(i=>i.type==='frontage').length-city.items.filter(i=>i.type==='frontage').length,lateFood.size+cafes.filter(c=>c.landmark&&c.node!==undefined).length+2)
  // Пинта's pavilion draws its own boards, so it adds no shop point.
  for(const c of cafes)assert.equal(items.filter(i=>i.node===cafeKey(c)&&i.name===c.name).length,c.landmark?0:1,c.id)
  // Anonymous 2015–2016 cafes keep their point (terrace, counter) but not the later name.
  for(const node of unnamedFood){
    const i=items.find(o=>o.node===node)
    assert.ok(i&&i.type==='shop'&&!i.name,String(node))
    assert.ok(!lateFood.has(node))
  }
})

test('every catalogue cafe resolves to a named frontage on a street-facing wall',()=>{
  for(const c of cafes){
    if(c.landmark){assert.equal(fronts.get(cafeKey(c)),undefined,c.id);continue}
    const hit=fronts.get(cafeKey(c))
    assert.ok(hit,`${c.id} has no frontage`)
    assert.equal(hit.front.name,c.name)
    if(c.building)assert.equal(hit.b,c.building,c.id)
    const b=world.city.buildings.find(o=>o.id===hit.b)!
    const wall=walls(b).find(w=>w.a===hit.a)!
    const t=hit.front.center/wall.length
    const mid:Point=[wall.a[0]+(wall.end[0]-wall.a[0])*t,wall.a[1]+(wall.end[1]-wall.a[1])*t]
    const out:Point=[mid[0]-(wall.end[1]-wall.a[1])/wall.length*3,mid[1]+(wall.end[0]-wall.a[0])/wall.length*3]
    // Three metres in front of the sign is open ground, not another house.
    assert.ok(!world.wall(...out,.2),`${c.id} faces a wall`)
    assert.ok(world.street(...out,false,true).d<45,`${c.id} is ${world.street(...out,false,true).d} m from a street`)
  }
})

// A venue with an OSM pin must sign the side facing the street of its
// address. Venues without a pin were placed from a panorama or the house
// number. Reviewed exceptions: Тырло is in the 186-А block, Сім собак (2016
// panorama) signs the curved facade, Rosso Nero the Zhabotynskoho corner;
// nothing places the entrance of Хуторок or of Чай & Кофе (no house number).
// Retro at 189 is located relative to Diana, whose doorway is not mapped.
const unverifiedSide=new Set(['retro','tyrlo','sim-sobak','rosso-nero','khutorok','chai-kava'])
const generic=new Set(['вулиця','проспект','бульвар','площа','провулок','проїзд'])

test('a venue with an OSM pin faces the street of its address',()=>{
  let checked=0
  for(const c of cafes){
    const hit=fronts.get(cafeKey(c))
    if(!hit||c.node===undefined||unverifiedSide.has(c.id))continue
    const b=world.city.buildings.find(o=>o.id===hit.b)!
    const wall=walls(b).find(w=>w.a===hit.a)!
    const t=hit.front.center/wall.length
    const mid:Point=[wall.a[0]+(wall.end[0]-wall.a[0])*t,wall.a[1]+(wall.end[1]-wall.a[1])*t]
    const n:Point=[-(wall.end[1]-wall.a[1])/wall.length,(wall.end[0]-wall.a[0])/wall.length]
    // The documented outdoor terrace at 155 fronts the side street Panfilovtsiv, now Honcharenka.
    const street=c.id==='dobra-kava'?'Гончаренка':c.address
    let q:Point|undefined,d=45
    for(const e of world.near(...mid).edges){
      if(!e.r.name?.split(' ').some(w=>!generic.has(w)&&street.includes(w)))continue
      const p=nearest(...mid,e.a,e.b)
      if(distance(p,mid)<d){d=distance(p,mid);q=p}
    }
    if(c.id==='dobra-kava')assert.ok(q)
    if(!q)continue
    checked++
    const facing=(n[0]*(q[0]-mid[0])+n[1]*(q[1]-mid[1]))/d
    assert.ok(facing>.5,`${c.id} (${c.address}) turns ${facing.toFixed(2)} towards its street`)
  }
  assert.ok(checked>=8,`${checked} fronts checked`)
})

test('terraces, menu boards and planters stand on the footway clear of roads, walls and crossings',()=>{
  const props=[...avenueLayout(world).values()].flat().filter(f=>f.kind==='board'||f.kind==='planter'||f.kind==='table')
  const keys=new Set(terraceKeys)
  const served=new Set(props.filter(f=>f.outdoor!==undefined&&keys.has(f.outdoor)).map(f=>f.outdoor))
  assert.ok(served.size>=Math.ceil(keys.size/2),`${served.size} of ${keys.size} terraces seated`)
  assert.ok(props.filter(f=>f.kind==='board').length>=cafes.length/2)
  for(const f of props){
    const [x,z]=f.p,r=f.kind==='table'?1:f.kind==='planter'?.42:.36
    assert.ok(!world.wall(x,z,r-.1),`${f.kind} in a wall at ${x},${z}`)
    assert.ok(!world.wet(x,z))
    const cell=world.near(x,z)
    assert.ok(!cell.crossings.some(c=>inCrossing(c,x,z,r)),`${f.kind} on a crossing at ${x},${z}`)
    for(const e of cell.edges)if(isDrive(e.r)||isRail(e.r))assert.ok(distance(f.p,nearest(x,z,e.a,e.b))>e.r.w/2+r,`${f.kind} on ${e.r.id}`)
    for(const o of props)if(o!==f)assert.ok(distance(o.p,f.p)>.9,`${f.kind} overlaps ${o.kind} at ${x},${z}`)
  }
})

test('cafe dressing draws only into the shared plain and sign batches',()=>{
  const calls:string[]=[]
  class Fake{
    x=0;z=0;u=1;v=0;batches={} as never
    constructor(..._:unknown[]){}
    poly(){calls.push('poly')}
    panel(){calls.push('panel')}
    box(){calls.push('box')}
    text(_:string,..._r:unknown[]){calls.push('text')}
    lightStrip(){calls.push('light')}
    imprint(){calls.push('mark')}
  }
  const f=new Fake() as unknown as Parameters<typeof cafeAwning>[0]
  const colors=cloth(3)
  cafeAwning(f,'Фиеста',0,5,0,colors,false)
  const far=calls.length
  // Far fronts keep one cloth silhouette and valance: no per-stripe faces.
  assert.ok(far<=2,String(far))
  calls.length=0
  cafeAwning(f,'Фиеста',0,5,0,colors,true)
  cafeBlade(f,'Фиеста',4.9,2.5,.49,colors)
  cafeWindow(f,.8,5,0,2.07)
  // Stripes, valance, cheeks and frames are plain quads; lettering uses the
  // glyph atlas and the warm strip the sign light pass. No new materials.
  assert.ok(calls.every(c=>['poly','panel','box','text','light'].includes(c)))
  assert.ok(calls.includes('text')&&calls.includes('light'))
  assert.ok(calls.length<80,String(calls.length))
  assert.equal(cloth(3,[1,2])[0],1)
  for(const id of ['coffee-life-171','chocolate']){
    const venue=cafes.find(c=>c.id===id)!
    assert.ok(venue.mark==='coffeeLife'||venue.mark==='chocolate')
    assert.equal(fronts.get(cafeKey(venue))?.b,92417267)
    calls.length=0
    cafeBlade(f,venue.name,4.9,2.5,.49,cloth(3,venue.awning),venue.mark)
    assert.deepEqual(calls,['box','box','mark','mark'],'logo faces both approaches')
  }
})

test('menu boards are culled beyond the nearest detail level and planters on the far one',()=>{
  const page=[...avenueLayout(world).entries()].find(([,list])=>list.some(f=>f.kind==='board'))!
  const cell=[...world.cells.values()].find(c=>c.i*65536+c.j===page[0])!
  const count=(lod:number)=>{
    let n=0
    const batch={block:()=>{n++},lean:()=>{n++},stamp:()=>{n++},shadow:()=>{n++},rod:()=>{n++}}
    avenueStreet(world,cell,batch as never,[],lod,()=>{})
    return n
  }
  assert.ok(count(0)>count(1)&&count(1)>=count(2))
})

test('Stalevariv 2015 venues face the street, with one sign per address',()=>{
  const club=cafes.find(c=>c.id==='galaktika')!
  assert.equal(club.landmark,'game-clubs')
  assert.ok(!fronts.has(cafeKey(club)),'the dedicated game club already draws this sign')
  for(const [name,id,edge] of [['Корова',47497172,3],['Red Room',47497173,3]] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    const row=shopfronts.get(b)?.get(b.p[edge])??[]
    const matches=row.filter(f=>f.name===name)
    assert.equal(matches.length,1,name)
    assert.ok(!row.some(f=>f.name==='Кафе'),name)
    for(const other of row)if(other!==matches[0])assert.ok(Math.abs(other.center-matches[0].center)>(other.width+matches[0].width)/2)
  }
})

test('the 2015 notices on Stalevariv resolve to separate glazed street bays',()=>{
  for(const [name,id,edge] of [['Диван',112577452,1],['Espressio',47497168,1],['Славутич',47497172,3]] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    const row=shopfronts.get(b)?.get(b.p[edge])??[]
    const matches=row.filter(f=>f.name===name)
    assert.equal(matches.length,1,name)
    const unit=matches[0]
    if(name==='Espressio')assert.ok(shopDoor(unit)>unit.center+unit.width/4)
    for(const other of row)if(unit!==other)assert.ok(Math.abs(unit.center-other.center)>(unit.width+other.width)/2,name)
  }
})

test('Sobornyi 155 has one Dobra Kava terrace and no superseded Prospekt sign',()=>{
  const names=[...fronts.values()].filter(f=>f.b===164362728).map(f=>f.front.name)
  assert.equal(names.filter(n=>n==='Добра Кава').length,1)
  assert.ok(!names.includes('Проспект'))
  assert.ok([...avenueLayout(world).values()].flat().some(f=>f.kind==='table'&&f.outdoor===4862290821))
})

test('Bellini and Toki fit between the square columns of Sobornyi 186-A',()=>{
  const b=world.city.buildings.find(b=>b.id===1383635459)!
  const middle=distance(b.p[0],b.p[1])/2
  for(const id of ['bellini','toki']){
    const {front,a,b:building}=fronts.get(cafeKey(cafes.find(c=>c.id===id)!))!
    assert.equal(building,b.id)
    assert.equal(a,b.p[1])
    // Allow for the 1.1 m wide pilasters behind the shafts.
    const x=front.center-middle
    assert.ok(x-front.width/2>(id==='bellini'?-inner:inner)+.55,id+' left jamb')
    assert.ok(x+front.width/2<(id==='bellini'?inner:outer)-.55,id+' right jamb')
  }
})

test('photo entrances remain aligned with the doors used by pavement planning',()=>{
  for(const id of ['ohara','meet-street','presto']){
    const {front}=fronts.get(cafeKey(cafes.find(c=>c.id===id)!))!
    assert.equal(shopDoor(front),id==='meet-street'?front.center+front.width/2-.94:front.center,id)
  }
  assert.equal(fronts.get(622289926)?.front.name,'Кафе')
  assert.equal(fronts.get(4045566297)?.front.name,'Presto')
})

test('Coffeelab signs the Myru return of Sobornyi 196 without the later terrace',()=>{
  const node=14182662055
  const {b,a,front}=fronts.get(node)!
  assert.equal(b,47497952)
  const building=world.city.buildings.find(d=>d.id===b)!
  assert.equal(a,building.p[5])
  assert.equal(walls(building).find(w=>w.a===a)!.end,building.p[4])
  assert.equal(front.name,'Coffeelab')
  assert.ok(![...avenueLayout(world).values()].flat().some(f=>f.outdoor===node))
})
