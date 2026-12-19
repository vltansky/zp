import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import type {Point} from '../src/types.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'

test('Dovzhenko courtyard details belong to the photographed face of 47-A', async () => {
  const {dovzhenkoFace, dovzhenkoBalcony, dovzhenkoTrees, dovzhenkoWalk} = await import('../src/gagarinYardsCourtPlan.ts')
  const city = JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url), 'utf8'))
  const building = city.buildings.find((b: {id: number}) => b.id === 60908501)
  const ring = building.p as Point[]
  const edges = ring.map((a, i) => [a, ring[(i+1)%ring.length]] as const)
  assert.deepEqual(edges.filter(([a,b]) => dovzhenkoFace(building.id,a,b)), [[ring[2],ring[3]]])
  const clockwise = ring.slice().reverse()
  const renderEdges = clockwise.map((a,i) => [a,clockwise[(i+1)%clockwise.length]] as const)
  assert.deepEqual(renderEdges.filter(([a,b]) => dovzhenkoFace(building.id,a,b)), [[ring[3],ring[2]]])
  assert.ok(edges.every(([a,b]) => !dovzhenkoFace(60908568,a,b)))
  const balconies = Array.from({length: 24}, (_,i) => (i+.5)/24)
    .flatMap(t => [1,2,3,4].flatMap(floor => dovzhenkoBalcony(t,floor) ?? []))
  assert.ok(balconies.some(b => b.enclosed) && balconies.some(b => !b.enclosed))
  assert.equal(dovzhenkoTrees.size,3)
  const survey = JSON.parse(readFileSync(new URL('../data/trees.json', import.meta.url), 'utf8'))
  const page = survey.pages.find(([i,j]: [number,number]) => i===12&&j===7)
  const crowns = new Set([...decodeCrowns(12,7,page[2])].map(([x,z])=>x+','+z))
  const [a,b]=[ring[3],ring[2]]
  const dx=b[0]-a[0],dz=b[1]-a[1]
  for(const [source,[x,z,height]] of dovzhenkoTrees){
    assert.ok(crowns.has(source),source)
    const setback=((z-a[1])*dx-(x-a[0])*dz)/Math.hypot(dx,dz)
    assert.ok(setback>height*.22)
    assert.ok(!dovzhenkoWalk(x,z))
  }
  assert.ok(dovzhenkoWalk(1651.3+8.5,980.9))
  assert.ok(!dovzhenkoWalk(1651.3,980.9))
  assert.ok(!dovzhenkoWalk(1651.3+11,980.9))
})
