import assert from 'node:assert/strict'
import {test} from 'node:test'
import {equipment,equipmentBarriers} from '../src/labourRecreationPlan.ts'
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
  assert.ok(angles.get('incline')!<angles.get('press')!)
  assert.ok(equipment.some(([kind,x,z])=>kind==='bench'&&x>540&&x<555&&bearing(x,z)>261))
})
