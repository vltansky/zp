import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {audit,campusType,category,CAMPUS,ingested,isFlattened,itemType,later,loadGame,normalize,overpassQuery,TENANTS,UNNAMED_TENANTS,ZONES,REGISTRIES} from './gapAudit.mjs'
import {surveyWorld} from './surveyWorld.ts'

const prepare=readFileSync(new URL('../data/prepare.py',import.meta.url),'utf8')
const snapshot=JSON.parse(readFileSync(new URL('./gapAuditOsm.json',import.meta.url),'utf8')).features
const tuple=(source:string)=>[...source.matchAll(/"([^"]+)"/g)].map(m=>m[1])

test('ingest mirror follows data/prepare.py', () => {
  // item_type keeps named tenants of these amenities and unnamed ones of a shorter list;
  // the audit's drop counts depend on it.
  const kept=tuple(/^TENANTS = \(([^)]*)\)/m.exec(prepare)![1])
  const unnamed=tuple(/^UNNAMED_TENANTS = \(([^)]*)\)/m.exec(prepare)![1])
  assert.deepEqual(kept,TENANTS)
  assert.deepEqual(unnamed,UNNAMED_TENANTS)
  assert.equal(itemType({shop:'convenience'},4233401991),'shop')
  assert.equal(itemType({shop:'convenience'},622286993),undefined)
  assert.equal(itemType({shop:'kiosk'},4233401991),undefined)
  assert.match(prepare,/t\.get\("amenity"\) in TENANTS or t\.get\("tourism"\) == "hotel"\):\s*\n\s*return "shop"/)
  assert.match(prepare,/amenity=t\.get\("amenity"\),\s*\n\s*tourism=t\.get\("tourism"\)/,'outlines keep their amenity')
  for(const amenity of kept)assert.equal(itemType({amenity,name:'X'}),'shop',amenity)
  for(const amenity of ['bar','pub','post_office','dentist','doctors','cinema'])assert.equal(itemType({amenity,name:'X'}),'shop',amenity)
  for(const amenity of unnamed)assert.equal(itemType({amenity}),'shop','unnamed '+amenity)
  for(const amenity of ['cinema','doctors','school'])assert.equal(itemType({amenity}),undefined,'unnamed '+amenity)
  assert.equal(itemType({tourism:'hotel',name:'Дніпро'}),'shop')
  assert.equal(itemType({tourism:'attraction',name:'Курган'}),'attraction')
  assert.equal(itemType({amenity:'school',name:'X'}),undefined)
  const dropped=tuple(/b not in \(([^)]*)\)/.exec(prepare)![1])
  for(const building of dropped)assert.equal(ingested({id:'w1',tags:{building}}),undefined,building)
  assert.equal(ingested({id:'w1',tags:{building:'yes',amenity:'school'}}),'building')
  assert.equal(ingested({id:'w1',tags:{amenity:'school',name:'Гімназія №50'}}),'campus')
  assert.equal(ingested({id:'w1',tags:{amenity:'fuel'}}),undefined)
  // The campus kinds match prepare.py CAMPUS key by key.
  const block=/CAMPUS = \(([\s\S]*?)\n\)/.exec(prepare)![1]
  const kinds=Object.fromEntries([...block.matchAll(/\("(\w+)", \(([^)]*)\)\)/g)].map(m=>[m[1],tuple(m[2])]))
  assert.deepEqual(kinds,CAMPUS)
  assert.equal(campusType({leisure:'stadium'}),'stadium')
  // Buildings keep their purpose tags (prepare.py purpose_tags).
  for(const tag of ['amenity','tourism','start_date','roof:levels'])assert.match(prepare,new RegExp(`t\\.get\\("${tag}"\\)`),tag)
  assert.equal(ingested({id:'w1',tags:{leisure:'playground'}}),'area:pitch')
  assert.equal(ingested({id:'n1',tags:{historic:'memorial'}}),'item:monument')
})

test('tenants mapped or tagged after 2016 count as later places', () => {
  assert.ok(later({id:'n4600000001',tags:{amenity:'cafe'}}))
  assert.ok(!later({id:'n4599999999',tags:{amenity:'cafe'}}))
  assert.ok(later({id:'w465000001',tags:{building:'yes',amenity:'cafe'}}),'outline drawn in 2017')
  assert.ok(!later({id:'w465000001',tags:{building:'yes',amenity:'school'}}),'only tenants are dated')
  assert.ok(later({id:'w425000000',tags:{building:'yes',amenity:'cafe',start_date:'2018'}}))
  // OSM history: the outline existed in 2016 but its restaurant tag came later.
  assert.ok(later({id:'w354842521',tags:{building:'commercial',amenity:'restaurant'}}),'Cartel')
})

test('categories prefer the amenity over the building tag', () => {
  assert.deepEqual(category({amenity:'school',building:'yes'}),{group:'education',cat:'school',key:'amenity',kind:'building'})
  assert.equal(category({building:'kindergarten'})?.cat,'kindergarten')
  assert.equal(category({amenity:'cafe'})?.kind,'sign')
  assert.equal(category({amenity:'bench'}),undefined)
  assert.match(overpassQuery([-4114,-3336,7331,7227]),/\(47\.78500,35\.05500,47\.88001,35\.20801\)/)
})

test('normalize keeps sites, drops building outlines and projects to game metres', () => {
  const rows=normalize({elements:[
    {type:'node',id:1,lat:47.85,lon:35.11,tags:{amenity:'cafe',name:'Teplo',opening_hours:'x'}},
    {type:'way',id:2,tags:{amenity:'school'},geometry:[{lat:47.85,lon:35.11},{lat:47.85,lon:35.111},{lat:47.849,lon:35.111},{lat:47.85,lon:35.11}]},
    {type:'way',id:3,tags:{building:'school'},geometry:[{lat:47.85,lon:35.11},{lat:47.85,lon:35.111},{lat:47.849,lon:35.111}]},
    {type:'relation',id:4,tags:{leisure:'park'},bounds:{minlat:47.849,minlon:35.11,maxlat:47.85,maxlon:35.111}},
    {type:'node',id:5,lat:47.85,lon:35.11,tags:{amenity:'bench'}}
  ]})
  assert.deepEqual(rows.map(r=>r.id),['n1','r4','w2','w3'])
  assert.deepEqual([rows[0].x,rows[0].z],[0,0])
  assert.deepEqual(rows[0].tags,{amenity:'cafe',name:'Teplo'})
  assert.equal(rows[2].ring.length,3)
  assert.equal(rows[3].ring,undefined)
  assert.deepEqual(rows[1].ring[2],[75,111])
})

test('flattening means a large non-utility block on a default or single tagged storey', () => {
  const block={depot:false,area:1082,levels:1,source:'osm'}
  assert.ok(isFlattened(block),'Gymnasium №50 before its model')
  assert.ok(isFlattened({...block,levels:2,source:'default'}))
  assert.ok(!isFlattened({...block,levels:2,source:'osm'}),'two tagged storeys are evidence')
  assert.ok(!isFlattened({...block,levels:3,source:'survey'}))
  assert.ok(!isFlattened({...block,area:349}))
  assert.ok(!isFlattened({...block,depot:true}))
})

test('audit of the bundled snapshot is consistent', async () => {
  const game=await loadGame()
  const report=audit(game,snapshot,{top:10})
  const gym=report.features.find(r=>r.id==='w154388619')!
  assert.equal(gym.status,'custom','campus resolves to the modelled classroom block')
  assert.equal(gym.building,901653413)
  assert.equal(gym.ingest,'campus','prepare.py keeps amenity=school campuses')
  assert.equal(report.pipeline.amenityOnBuildingLost,0,'buildings keep amenity')
  assert.ok(report.pipeline.campusesKept>=94&&report.pipeline.archetypes>=200)
  for(const id of [60905839,60905885,112577446,353744512,354840752]){
    const feature=report.features.find(r=>r.id===`w${id}`)!
    assert.equal(feature.ingest,'building',String(id))
    assert.equal(feature.building,id)
  }
  // Typology storeys are a rule, never a survey; they do not count as flattened.
  const kindergartens=report.categories.find(c=>c.cat==='kindergarten')!
  assert.ok(kindergartens.typed>kindergartens.flattened)
  for(const row of [...report.groups,...report.categories])
    assert.equal(row.custom+row.typed+row.generic+row.flattened+row.missing,row.total,row.cat??row.group)
  assert.equal(report.groups.reduce((s,g)=>s+g.total,0),report.places)
  assert.equal(report.zones.reduce((s,z)=>s+z.total,0),report.places)
  assert.deepEqual(report.zones.map(z=>z.zone),ZONES.map(z=>z.id))
  assert.ok(report.flattened.length<=10)
  for(const r of report.flattened){
    assert.ok(!game.custom.has(r.id)&&r.area>=350&&r.levels<=2,String(r.id))
  }
  // Label-only registries never make a footprint bespoke.
  assert.ok(REGISTRIES.has('schoolSites.ts'))
  assert.ok(!game.custom.has(118932679),'school №89 only has a map label')
  assert.ok(report.pipeline.droppedAtIngest>0&&report.pipeline.monumentsDrawn<=report.pipeline.monumentItems)
  // Pass 3: bars, pubs, post offices and unnamed tenants are signs now; what
  // stays missing is mostly a pavilion without an outline or a later tenant.
  const signs=report.passes.find(p=>p.id==='signs')!
  assert.ok(signs.places<=60,`${signs.places} sign places still missing`)
  for(const id of ['n4296399400','w425071345','n1013330874'])
    assert.ok(['typed','custom'].includes(report.features.find(r=>r.id===id)!.status),id)
})

test('the storefront survey matches every playable wall and signed tenant',async()=>{
  const {World}=await import('../src/geography.ts')
  const {shopfronts}=await import('../src/storefronts.ts')
  const raw=()=>JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
  const signs=(city:import('../src/types.ts').City)=>city.buildings.map(b=>[
    b.id,[...shopfronts.get(b)??[]].map(([a,fronts])=>[a,fronts])
  ])
  const {institutions}=await import('../src/institutionPlan.ts')
  const types=(city:import('../src/types.ts').City)=>city.buildings.map(b=>{
    const info=institutions.get(b)
    return info&&[b.id,info.kind,info.campus?.id,info.main]
  })
  const survey=World.storefrontSurvey(raw()),play=surveyWorld.world.city
  assert.deepEqual(types(survey),types(play))
  assert.deepEqual(signs(survey),signs(play))
})
