import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {audit,category,ingested,isFlattened,itemType,loadGame,normalize,overpassQuery,ZONES,REGISTRIES} from './gapAudit.mjs'

const prepare=readFileSync(new URL('../data/prepare.py',import.meta.url),'utf8')
const snapshot=JSON.parse(readFileSync(new URL('./gapAuditOsm.json',import.meta.url),'utf8')).features
const tuple=(source:string)=>[...source.matchAll(/"([^"]+)"/g)].map(m=>m[1])

test('ingest mirror follows data/prepare.py', () => {
  // item_type keeps named tenants of these amenities only; the audit's drop counts depend on it.
  const kept=tuple(/t\.get\("amenity"\) in \(([^)]*)\)\s*\n\s*\):\s*\n\s*return "shop"/.exec(prepare)![1])
  assert.deepEqual(kept,['cafe','pharmacy','restaurant','fast_food','bank'])
  for(const amenity of kept){
    assert.equal(itemType({amenity,name:'X'}),'shop',amenity)
    assert.equal(itemType({amenity}),undefined,'unnamed '+amenity)
  }
  for(const amenity of ['bar','pub','post_office','school','dentist'])assert.equal(itemType({amenity,name:'X'}),undefined,amenity)
  const dropped=tuple(/b not in \(([^)]*)\)/.exec(prepare)![1])
  for(const building of dropped)assert.equal(ingested({id:'w1',tags:{building}}),undefined,building)
  assert.equal(ingested({id:'w1',tags:{building:'yes',amenity:'school'}}),'building')
  assert.equal(ingested({id:'w1',tags:{amenity:'school',name:'Гімназія №50'}}),undefined)
  assert.equal(ingested({id:'w1',tags:{leisure:'playground'}}),'area:pitch')
  assert.equal(ingested({id:'n1',tags:{historic:'memorial'}}),'item:monument')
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
  assert.equal(gym.ingest,'dropped','prepare.py still drops amenity=school campuses')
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
})

test('node qa/gapAudit.mjs --json stays wired', () => {
  const out=JSON.parse(execFileSync(process.execPath,['qa/gapAudit.mjs','--json','--top','3'],{cwd:new URL('..',import.meta.url),encoding:'utf8'}))
  assert.equal(out.flattened.length,3)
  assert.equal(out.unmodeled.length,3)
  assert.ok(out.features.length>=out.places)
  assert.ok(out.ms<5000,'offline audit runs under 5 s: '+out.ms)
})
