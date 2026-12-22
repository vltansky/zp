import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {gunzipSync} from 'node:zlib'
import {previewData,previewScript} from '../aerialPreview.mjs'
import {cityPayload} from '../cityPayload.mjs'
import {openingCity} from '../openingCity.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'

const payload=cityPayload()
test('aerial destination matches the starter lane and includes the river, terrain and solid roofs',()=>{
  const d=previewData(payload)
  const w=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const player=new Player(w)
  player.place(w.city.places[0])
  assert.ok(player.toggle('opening'))
  assert.deepEqual(d.pose,[player.x,player.y,player.z,player.yaw])
  assert.equal(d.hills.length,(d.n+1)**2)
  assert.ok(d.hills.every(Number.isFinite))
  assert.ok(d.areas.some(([type,p])=>type==='water'&&p.length>100))
  assert.ok(d.crossings.length>0&&d.crossings.every(c=>c.every(Number.isFinite)))
  for(const encoded of [d.survey,d.foliage])assert.equal(Buffer.from(encoded,'base64').toString('ascii',8,12),'WEBP')
  assert.ok(d.buildings.length>1000)
  for(const [height,,outline,roof] of d.buildings){
    assert.ok(height>0)
    assert.ok(roof.length>=3&&roof.length%3===0)
    assert.ok(roof.every(i=>i>=0&&2*i<outline.length))
  }
})

test('both posters retain the cover aspect ratios used by the opening lens',()=>{
  for(const [file,aspect] of [['arrival',2],['arrival-portrait',.75]]){
    const bytes=readFileSync(new URL('../assets/'+file+'.webp',import.meta.url))
    const extended=bytes.toString('ascii',12,16)==='VP8X'
    const width=extended?bytes.readUIntLE(24,3)+1:bytes.readUInt16LE(26)
    const height=extended?bytes.readUIntLE(27,3)+1:bytes.readUInt16LE(28)
    assert.equal(width/height,aspect)
    assert.ok(bytes.length>10000,'empty compositor frame')
  }
})

test('inline script fits the opening page and skips excluded launches without allocating a canvas',()=>{
  const script=previewScript(payload)
  assert.ok(script.length<350000)
  assert.doesNotMatch(script,/<\/script/i)
  for(const option of ['?menu','?qa','#april','reduced']){
    const {hash,search}=new URL(option,'https://example.org/')
    const window={}
    runInNewContext(script,{window,location:{hash,search},URLSearchParams,
      matchMedia:()=>({matches:option==='reduced'}),document:{getElementById:()=>({})}})
    assert.ok(!('zpArrival' in window))
  }
})

test('the opening district supports moving traffic before the full map arrives',async()=>{
  const {Scene,InstancedMesh}=await import('three')
  const {openingTraffic}=await import('../src/openingTraffic.ts')
  const w=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const p=new Player(w)
  p.place(w.city.places[0])
  assert.ok(p.toggle('opening'))
  const scene=new Scene(),step=openingTraffic(scene,w,p)
  const pools=scene.children.filter(o=>o instanceof InstancedMesh)
  function positions(){
    return pools.flatMap(m=>Array.from(m.instanceMatrix.array.slice(0,m.count*16)))
  }
  step(0)
  const start=positions()
  assert.ok(start.length>0)
  assert.ok(start.every(Number.isFinite))
  assert.equal(p.obstacle(p.x,p.z,.93),false)
  for(let i=0;i<30;i++)step(1/30)
  assert.notDeepEqual(positions(),start)
  assert.ok(positions().every(Number.isFinite))
})
