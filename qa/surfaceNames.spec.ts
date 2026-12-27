import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bedrockColor,shoreFinish,shoreUV,stoneWash} from '../src/bedrock.ts'
import {roadShader} from '../src/roadShader.ts'

test('rocky tiles with worn roads share a single fragment scope',()=>{
  const names=(code:string)=>new Set(Array.from(code.matchAll(/^ (?:float|vec[234])\s+(\w+)\s*=/gm),m=>m[1]))
  const road=names(roadShader)
  assert.ok(road.size)
  assert.deepEqual([...names(bedrockColor+stoneWash)].filter(name=>road.has(name)),[])
})

test('bank and loose granite share a world-space wet edge without another terrain sample',()=>{
  assert.ok(bedrockColor.includes(shoreUV))
  assert.ok(bedrockColor.includes(shoreFinish))
  assert.equal(bedrockColor.match(/texture\(scans/g)?.length,4)
  assert.match(shoreFinish,/bankPoint\.y/)
  assert.doesNotMatch(shoreUV+shoreFinish,/cameraPosition|gl_FragCoord|clockSec/)
})

test('edge-on shore projections fade back to the triplanar grain',()=>{
  assert.match(shoreFinish,/abs\(dot\(bankNormal,/)
  assert.match(shoreFinish,/mix\(bankGrain,rockFleck.g,/)
})
