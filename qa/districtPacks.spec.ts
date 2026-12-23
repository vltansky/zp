import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {districtPayload} from '../districtPayload.mjs'
import {summits} from '../src/woodland.ts'
import {DistrictPacks,region,type DistrictRows} from '../src/districtPacks.ts'
import type {World} from '../src/geography.ts'

test('districts retain the complete April neighbourhood and both skyline layers, then restore every local survey byte',async t=>{
  const raw=Buffer.from(cityPayload(),'base64')
  const files=new Map<string,Buffer>()
  const packed=districtPayload(raw,(url:string,bytes:Buffer)=>{
    assert.ok(bytes.length<1024*1024)
    files.set(url,bytes)
    return url
  })
  assert.ok(packed.length<raw.length)
  const city=JSON.parse(gunzipSync(packed).toString())
  const source=JSON.parse(gunzipSync(raw).toString())
  const cells=new Map<string,Record<string,string>>()
  const at=(i:number,j:number)=>{
    const k=i+','+j
    if(!cells.has(k))cells.set(k,{})
    return cells.get(k)!
  }
  for(const [i,j,page] of city.trees.woodland)at(i,j).woodland=page
  for(const [i,j,page] of city.trees.pages)at(i,j).crowns=page
  for(const [i,j,page] of city.scenery.crowns)at(i,j).outerCrowns=page
  for(const [i,j,page] of source.trees.woodland){
    for(const step of [16,32] as const)assert.deepEqual(summits(i,j,at(i,j).woodland,step),summits(i,j,page,step))
  }
  const calls:string[]=[]
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    calls.push(url)
    return new Response(files.get(url))
  })
  let published=0
  const packs=new DistrictPacks({at,city} as unknown as World,(rows:DistrictRows)=>{
    published++
    for(const [i,j,field,page] of rows)assert.equal(at(i,j)[field],page)
  })
  assert.equal(packs.request({i:0,j:-4},8),undefined)
  assert.equal(calls.length,0)
  for(const url of files.keys()){
    const [[i,j]]=JSON.parse(gunzipSync(files.get(url)!).toString())
    assert.equal('region-'+region(i,j),url)
    await Promise.all([packs.request({i,j}),packs.request({i,j})])
    assert.equal(packs.request({i,j}),undefined)
  }
  assert.equal(calls.length,files.size)
  assert.equal(published,files.size)
  for(const [i,j,page] of source.trees.woodland)assert.equal(at(i,j).woodland,page)
  for(const [i,j,page] of source.trees.pages)assert.equal(at(i,j).crowns,page)
  for(const [i,j,page] of source.scenery.crowns)assert.equal(at(i,j).outerCrowns,page)
})
