import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'

test('background survey yields to input and preserves the synchronous collision and door indexes',async()=>{
  const source=readFileSync(new URL('../data/city.json',import.meta.url),'utf8')
  let turns=0
  const timer=setInterval(()=>turns++,1).unref()
  const background=await World.background(JSON.parse(source)).finally(()=>clearInterval(timer))
  assert.ok(turns>1)
  const snapshot=(world:World)=>({
    cells:[...world.cells].map(([id,c])=>[id,c.edges.length,c.walls.length,c.parked.length,c.walks.length,c.solids.length]),
    doors:[...world.doors].map(([b,list])=>[b.id,list])
  })
  assert.deepEqual(snapshot(background),snapshot(new World(JSON.parse(source))))
})
