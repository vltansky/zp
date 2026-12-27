import assert from 'node:assert/strict'
import {test} from 'node:test'
import {equipment,equipmentBarriers} from '../src/labourRecreationPlan.ts'
import {sportsTrees,sportsShrubs} from '../src/labourPlanting.ts'
import type {Point} from '../src/types.ts'

// Approximate centres in the overlapping 261° and 273° street images.
// The bushes hide part of the row, so only the six visible seats are tested.
const bearing=(x:number,z:number)=>360+Math.atan2(x-601.69,538.89-z)*180/Math.PI
test('the loop benches follow the diagonal walk and their collision follows the seats',()=>{
  const seats=equipment.filter(([kind,x])=>kind==='bench'&&x>555)
  assert.equal(seats.length,6)
  const axes=new Map<number,readonly [Point,Point]>()
  equipmentBarriers((a,b)=>axes.set((a[0]+b[0])/2,[a,b]))
  const bearings=[251.5,255.9,261,265,276,279]
  for(const [i,[,x,z]] of seats.entries()){
    assert.ok(Math.abs(bearing(x,z)-bearings[i])<1)
    const [a,b]=axes.get(x)!
    assert.ok(Math.abs((b[0]-a[0])/(b[1]-a[1])-27.08/43.25)<.01)
  }
})
test('the exercise station is between the sloping red ladder and the separate green bench',()=>{
  const angles=new Map(equipment.map(([kind,x,z])=>[String(kind),bearing(x,z)]))
  assert.ok(Math.abs(angles.get('press')!-260)<1.5)
  assert.ok(angles.get('incline')!<angles.get('lowRails')!)
  assert.ok(angles.get('lowRails')!<angles.get('press')!)
  assert.ok(angles.get('press')!<angles.get('dip')!)
  assert.ok(equipment.some(([kind,x,z])=>kind==='bench'&&x>540&&x<555&&bearing(x,z)>261))
})
test('the street trees frame the bench row, with another canopy behind the stations',()=>{
  const front=sportsTrees.filter(([x,z])=>x>570&&z>538&&z<560)
  for(const angle of [239,244,248,251,257,260,266]){
    assert.ok(front.some(([x,z])=>Math.abs(bearing(x,z)-angle)<1.2),String(angle))
  }
  assert.ok(sportsTrees.filter(([x,z])=>x<540&&z>519&&z<575).length>=7)
})
test('the tall shrub is in the break before the last two seats',()=>{
  const centre=sportsShrubs.find(([x,z,h])=>x>580&&h>3&&Math.abs(bearing(x,z)-270)<1)
  assert.ok(centre)
  for(const [x,z] of sportsShrubs){
    for(const [kind,u,v] of equipment)if(kind==='bench')assert.ok(Math.hypot(x-u,z-v)>1.8)
  }
})
