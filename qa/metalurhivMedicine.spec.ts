import {buildingStyle} from '../src/buildingStyle.ts'
import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'

const {world}=surveyWorld

test('BihDent opens at the reported street entrance of Metalurhiv 5, clear of the other tenants',()=>{
  const b=world.city.buildings.find(b=>b.id===312042833)!
  const wall=walls(b).find(w=>w.a===b.p[5]&&w.end===b.p[4])!
  const shops=shopfronts.get(b)!
  const [clinic]=shops.get(wall.a)!
  assert.equal(clinic.name,'БігДент')
  assert.equal('retail' in clinic.source&&clinic.source.retail,'dentist')
  const door=shopDoor(clinic)
  assert.ok(Math.abs(door-2.5*wall.length/11)<.03)
  const u=(wall.end[0]-wall.a[0])/wall.length,v=(wall.end[1]-wall.a[1])/wall.length
  for(const d of [.7,1.35,2.1]){
    const x=wall.a[0]+u*door-v*d,z=wall.a[1]+v*door+u*d
    assert.ok(!world.wall(x,z,.32)&&!world.wet(x,z))
  }
  assert.deepEqual([...shops.values()].flat().map(s=>s.name).sort(),['Банк','БігДент','ПриватБанк'].sort())
})

test('the pharmacy and bank remain separate one-storey premises, clear of the two-storey hospital',()=>{
  const find=(id:number)=>world.city.buildings.find(b=>b.id===id)!
  const bank=find(901653412),pharmacy=find(163553742),hospital=find(113560155)
  assert.equal(buildingStyle(pharmacy).levels,1)
  assert.equal(buildingStyle(bank).levels,1)
  assert.equal(buildingStyle(hospital).levels,2)
  assert.equal(hospital.amenity,'hospital')
  assert.equal(find(163559995).type,'apartments')
  assert.deepEqual([...shopfronts.get(bank)!.values()].flat().map(s=>s.name),['Банк'])
  assert.deepEqual(pharmacy.entrances,[[-273.49,-1035.7]])
})
