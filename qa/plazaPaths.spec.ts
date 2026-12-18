import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {plazaPaths,inferredWalk} from '../src/plazaPaths.ts'
import type {Road,Area} from '../src/types.ts'

test('A square masks inferred path edges and fill, retaining explicit asphalt and polygon holes',()=>{
  const {areas,roads}=JSON.parse(readFileSync('data/city.json','utf8')) as {areas:Area[];roads:Road[]}
  const fair=roads.find(r=>r.id===1243760476)!
  const tagged=roads.find(r=>r.id===163212239)!
  const plaza:Area={type:'pedestrian',p:[[0,0],[20,0],[20,20],[0,20]],holes:[[[2,3],[5,3],[5,7],[2,7]]]}
  const clips=plazaPaths([plaza,{...plaza,type:'park'},{...plaza,type:'square'}])
  assert.equal(clips.length,2)
  assert.deepEqual(clips[0],[plaza.p,...plaza.holes!])
  assert.ok(areas.length>0&&fair&&!fair.surface)
  assert.equal(tagged.surface,'asphalt')
  assert.ok(inferredWalk(fair))
  for(const r of [tagged,{...fair,bridge:true},{...fair,type:'service'},{...fair,type:'path'}])assert.ok(!inferredWalk(r))
})
