import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {indexedPayload} from '../indexedPayload.mjs'
import {World} from '../src/geography.ts'
import {finish} from '../src/startupWork.ts'
import {institutions} from '../src/institutionPlan.ts'

test('production survey restores every track, campus, facade and host binding',()=>{
  const raw=cityPayload()
  function read(payload:string){
    const input=JSON.parse(gunzipSync(Buffer.from(payload,'base64')).toString())
    const {city,campus}=finish(World.prepare(input))
    return JSON.stringify([city.roads,campus,city.buildings.map(b=>{
      const i=institutions.get(b)
      if(i?.campus)assert.ok(city.campuses?.includes(i.campus))
      return i&&[b.id,i.kind,i.main,i.number,i.name,i.campus?.id,i.front]
    })])
  }
  assert.ok(read(raw)===read(indexedPayload(raw)))
})
