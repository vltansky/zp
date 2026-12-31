import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decide,families,inventory,kinds,named,tilePath,unmade} from './gapCensus.mjs'

const decisions=JSON.parse(readFileSync(new URL('./gapDecisions.json',import.meta.url),'utf8'))
const {bounds}=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))

test('a kind nobody listed in advance is reported until someone decides',()=>{
  const totals=[
    {type:'land',total:3,unmatched:3},
    {type:'land/waterway=lock_gate',total:3,unmatched:3},
    {type:'civic/amenity=fountain',total:4,'3d-evidence':3,unmatched:1},
    {type:'civic/amenity=volcano',total:2,unmatched:2},
    {type:'civic/amenity=late',total:2,'excluded/datable':2},
  ]
  const rows=kinds(totals,decisions)
  assert.deepEqual(rows.map(r=>[r.type,r.decision?.status]),[['waterway=lock_gate','open'],['amenity=volcano',undefined]])
})

test('every decision has a known status, a reason and a working pattern',()=>{
  for(const d of decisions.kinds){
    assert.ok(['open','skip','later'].includes(d.status),d.match)
    assert.ok(d.why.length>10,d.match)
    new RegExp(d.match)
  }
  assert.equal(decide('power=tower',decisions)?.status,'open')
  assert.equal(new Set(decisions.places.map((p:{id:number})=>p.id)).size,decisions.places.length)
  for(const {id,p,status,why} of decisions.places){
    assert.ok(['open','drawn','later'].includes(status),String(id))
    assert.ok(why&&p[0]>bounds[0]&&p[0]<bounds[2]&&p[1]>bounds[1]&&p[1]<bounds[3],String(id))
  }
})

test('a Wikimapia tile gives names and outlines in game coordinates',()=>{
  // The old lock of DniproHES, as served on 25 December 2026.
  const row='26:1681068|1116|350877678,350926843,478627441,478660264|9|557,4234,391|!Старый шлюз (трёхкамерный)\x1fEСтарий шлюз (трикамерний)|1|mxq|aA_jihzAiClA{xCmgBeEtBrqCxhBXlBoElAopCuhBwKnCuIsFrAwIotBmtAjN@~Z~RhBuBbA^iAlCdyAz`AjFkCyxAo~@eC_Bs@i@~Be@qKwHIu@hCw@j}AzaAjLv@`OvIuGxD'
  const [lock]=named('030211220331322|0|7\n\n'+row)
  assert.equal(lock.id,1681068)
  assert.equal(lock.name,'Старый шлюз (трёхкамерный)')
  assert.equal(lock.languages,2)
  assert.ok(lock.ring.every(([x,z]:number[])=>x>-1700&&x<-1280&&z>-1800&&z<-1400))
  const places=(built:number,made:number)=>unmade([lock],()=>({built,made}),{...decisions,places:[]},bounds).length
  assert.deepEqual([places(0,0),places(.9,0),places(0,2)],[1,0,0])
  assert.deepEqual(unmade([lock],()=>({built:0,made:0}),decisions,bounds),[],'a decided place is not listed again')
  assert.equal(tilePath(9788,5711,14).split('/').length,5)
})

test('the public OSM reply becomes the inventory of the coverage audit',()=>{
  const rows=inventory([
    {type:'node',id:1,lon:35.0895,lat:47.8646,tags:{waterway:'lock_gate','seamark:type':'gate'}},
    {type:'node',id:2,lon:36,lat:47.8646,tags:{waterway:'lock_gate'}},
  ],bounds,families())
  assert.equal(rows.length,1,'objects outside the map are left out')
  assert.deepEqual(rows[0].types,[['land','waterway','lock_gate']])
  assert.ok(Math.hypot(rows[0].p[0]+1533,rows[0].p[1]+1623)<2)
})
