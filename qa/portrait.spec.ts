import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import type {SkinnedMesh} from 'three'
import {portraitIndex,features,blink,glance} from '../src/portrait.ts'

test('near faces and fingers retain the source triangles, including UV splits under the chin',async()=>{
  const data=readFileSync('assets/sam-pedestrian.glb')
  const end=20+data.readUInt32LE(12)
  const gltf=JSON.parse(data.subarray(20,end).toString())
  gltf.materials=gltf.materials.map(({name}:{name:string})=>({name}))
  data.fill(32,20,end)
  Buffer.from(JSON.stringify(gltf)).copy(data,20)
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer,'')
  let checked=0
  scene.traverse(o=>{
    const mesh=o as SkinnedMesh
    if(!mesh.isSkinnedMesh||Array.isArray(mesh.material)||!mesh.material.name.endsWith('.body'))return
    const g=mesh.geometry,p=g.attributes.position,source=g.index!.array
    const close=portraitIndex(g).array
    let cursor=0
    for(let i=0;i<source.length;i+=3){
      const ids=source.subarray(i,i+3)
      if(!ids.some(i=>p.getY(i)>1.41||Math.abs(p.getX(i))>.41))continue
      for(const id of ids)assert.equal(close[cursor++],id)
    }
    assert.equal(cursor,close.length)
    assert.ok(cursor>12000&&cursor<source.length)
    // A long simplification edge from shoulder to neck lifts a patch
    // of bare skin through the sweater during a glance.
    const parts=JSON.parse(readFileSync('data/pedestrians.json','utf8'))
    const medium=new Set(parts.find((v:{name:string})=>v.name.endsWith('.body')).lod[0])
    for(const i of close){
      if(p.getY(i)>1.414&&p.getY(i)<1.5)assert.ok(medium.has(i),'collar vertex '+i)
    }
    const far=parts.find((v:{name:string})=>v.name.endsWith('.body')).lod[1]
    for(const j of far){
      const x=Math.abs(p.getX(j))
      assert.ok(!(x>.115&&x<.3&&p.getY(j)<1.53),'shoulder skin above distant sweater')
    }
    const {wrist}=JSON.parse(readFileSync('data/forearms.json','utf8'))
    for(const i of wrist)assert.ok(medium.has(i),'missing wrist vertex '+i)
    checked++
  })
  assert.equal(checked,1)
})

test('appearance stays independent of camera distance, walk cycle and clothing colour',()=>{
  const ids=[3336819573,1189699111,2927660605,4263717274,784396498,2700914287]
  const shapes=ids.map(features)
  assert.deepEqual(shapes,ids.map(features))
  assert.ok(new Set(shapes.map(f=>f.width)).size>=5)
  assert.ok(new Set(shapes.map(f=>f.stubble)).size>=2)
  for(const seed of ids){
    const frames=Array.from({length:800},(_,i)=>blink(seed,i*.02))
    assert.ok(Math.max(...frames)>.96&&frames.filter(n=>n>.5).length<60)
    assert.ok(frames.every((n,i)=>n>=0&&n<=1&&(!i||Math.abs(n-frames[i-1])<.42)))
  }
})

test('walkers glance away at different times and settle before the next look',()=>{
  const a=3336819573,b=2927660605
  let last=0,rest=0,peak=0,distinct=0
  for(let i=0;i<1200;i++){
    const t=i/60,yaw=glance(a,t)
    assert.equal(yaw,glance(a,t))
    if(i)assert.ok(Math.abs(yaw-last)<.044)
    peak=Math.max(peak,Math.abs(yaw))
    if(Math.abs(yaw-glance(b,t))>.1)distinct++
    if(!yaw)rest++
    last=yaw
  }
  assert.ok(peak>.32&&peak<.58)
  assert.ok(rest>650&&distinct>150)
})

test('distant pedestrians retain eyes, brows and the matching edges at both wrists',()=>{
  const parts=JSON.parse(readFileSync('data/pedestrians.json','utf8'))
  const find=(name:string)=>parts.find((p:{name:string})=>p.name.endsWith(name))
  for(const part of ['low-poly','eyebrow001']){
    const p=find(part)
    assert.ok((p.lod[1]?.length??p.count)>0,'missing '+part)
  }
  const skin=find('.body').lod[1]
  assert.ok(skin.length<3*2000,'distant head budget')
  const {wrist,position,far}=JSON.parse(readFileSync('data/forearms.json','utf8'))
  const forearm=new Set(far),hand=new Set(skin)
  for(const [i,j] of wrist.entries()){
    assert.ok(hand.has(j),'missing hand edge '+j)
    assert.ok(forearm.has(position.length/3-wrist.length+i),'missing forearm edge '+i)
  }
})

test('both imported body shapes cover every clothing and forearm vertex at all distances',()=>{
  const models=JSON.parse(readFileSync('data/crowdShapes.json','utf8'))
  const data=readFileSync('assets/sam-pedestrian.glb')
  const gl=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString())
  for(const part of ['top','bottom','arms']){
    const bytes=Buffer.from(models[part],'base64')
    const material=gl.materials.findIndex((m:{name:string})=>m.name.endsWith(part))
    const mesh=gl.meshes.flatMap((m:{primitives:unknown[]})=>m.primitives).find((p:{material:number})=>p.material===material)
    const count=part==='arms'?JSON.parse(readFileSync('data/forearms.json','utf8')).position.length/3:
      gl.accessors[mesh.attributes.POSITION].count
    assert.equal(bytes.length,count*4)
    for(const channel of [0,2]){
      assert.ok(bytes.some((v,i)=>i%4===channel&&Math.abs(v>127?v-256:v)>2),part)
    }
  }
})
