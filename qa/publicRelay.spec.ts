import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import worker from '../relay/public.js'

test('public game socket excludes feedback, local previews and other origins',()=>{
  const config=readFileSync(new URL('../relay/wrangler.public.toml',import.meta.url),'utf8')
  const ORIGINS=config.match(/^ORIGINS = "([^"]+)"$/m)![1]
  assert.deepEqual(ORIGINS.split(',').sort(),['https://vltansky.com','https://www.vltansky.com'])
  const env={ORIGINS,CITY:{idFromName:()=>1,get:()=>({fetch:()=>({status:101})})}}
  const call=(origin:string,path='/',upgrade='websocket')=>worker.fetch(new Request('https://relay.example'+path,
    {headers:{Origin:origin,Upgrade:upgrade}}),env).status
  for(const origin of ORIGINS.split(',')){
    assert.equal(call(origin),101)
    assert.equal(call(origin,'/api/change-requests'),404)
    assert.equal(call(origin,'/','http'),426)
  }
  for(const origin of ['null','http://localhost:5193','https://vltansky.com.example'])assert.equal(call(origin),403)
})
