import assert from 'node:assert/strict'
import {test} from 'node:test'
import {workstreams} from '../src/edu/index.ts'

// Each building belongs to one workstream, so parallel edits never collide.
test('edu workstreams never claim the same building', () => {
  const owner=new Set<number>(),clash:number[]=[]
  for(const w of workstreams){
    const ids=new Set([...w.bespoke,...w.schoolNumbers.keys(),...w.wings,...w.finishes.keys(),...w.labels.keys(),
      ...w.stairs.keys(),...w.profiles.keys(),...w.facades.keys(),...w.excluded])
    for(const id of ids){
      if(owner.has(id))clash.push(id)
      owner.add(id)
    }
  }
  assert.deepEqual(clash,[])
})

test('a hidden footprint has no custom facade', () => {
  for(const w of workstreams)for(const id of w.excluded)assert.ok(!w.facades.has(id),String(id))
})
