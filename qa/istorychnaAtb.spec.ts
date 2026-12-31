import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {shopfronts,shopDoor,walls} from '../src/storefronts.ts'
import {chainFor} from '../src/chains.ts'

test('the 2016 ATB on Istorychna occupies one street bay of the apartment block',()=>{
  const {world}=surveyWorld
  const b=world.city.buildings.find(b=>b.id===311769692)!
  assert.equal(b.number,'22')
  assert.equal(b.type,'apartments')
  const front=shopfronts.get(b)!
  const bay=front.get(b.p[0])![0]
  assert.equal([...front.values()].flat().length,1)
  assert.equal(bay.name,'АТБ')
  assert.equal(chainFor(bay.source)?.id,'atb')
  assert.ok('node' in bay.source&&bay.source.node===10961954482)
  const {a,end,length}=walls(b).find(w=>w.a===b.p[0])!
  assert.equal(end,b.p[7])
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,x=shopDoor(bay)
  for(let d=.5;d<=6;d+=.25)assert.ok(!world.wall(a[0]+u*x-v*d,a[1]+v*x+u*d,.32))
})
