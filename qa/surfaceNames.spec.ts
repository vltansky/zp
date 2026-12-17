import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bedrockColor,stoneWash} from '../src/bedrock.ts'
import {roadShader} from '../src/roadShader.ts'

test('rocky tiles with worn roads share a single fragment scope',()=>{
  const names=(code:string)=>new Set(Array.from(code.matchAll(/^ (?:float|vec[234])\s+(\w+)\s*=/gm),m=>m[1]))
  const road=names(roadShader)
  assert.ok(road.size)
  assert.deepEqual([...names(bedrockColor+stoneWash)].filter(name=>road.has(name)),[])
})
