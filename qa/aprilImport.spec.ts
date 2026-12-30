import test from 'node:test'
import assert from 'node:assert/strict'

// Headless lamp audits enter the module graph through the plan, before the world.
test('April can load first and still classify the kiosk apron',async()=>{
  const {aprilKioskApron}=await import('../src/aprilPlan.ts')
  const {paved}=await import('../src/groundGrid.ts')
  const n=aprilKioskApron.length
  const x=aprilKioskApron.reduce((sum,p)=>sum+p[0],0)/n
  const z=aprilKioskApron.reduce((sum,p)=>sum+p[1],0)/n
  assert.ok(paved(x,z))
})
