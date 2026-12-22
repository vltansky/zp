import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import * as T from 'three'
import {openingCity} from '../openingCity.mjs'
import {World} from '../src/geography.ts'
import {openingWalks,openingWalkers} from '../src/openingWalkers.ts'
import {fleetUV} from '../src/openingFleetMap.ts'

const raw=JSON.parse(readFileSync('data/city.json','utf8'))
const starter=openingCity(gzipSync(JSON.stringify({...raw,trees:{pages:[]}})),()=>'/side')
const w=new World(JSON.parse(gunzipSync(starter)))
const x=69.03,z=-478.04
test('opening walkers use clear mapped paths in the initial pack',()=>{
  const routes=openingWalks(w,x,z)
  assert.ok(routes.length>=8&&routes.length<=24)
  assert.deepEqual(openingWalks(w,x,z),routes)
  for(const route of routes)for(let i=0;i<=route.length;i++){
    const a=route.x+i*route.u,b=route.z+i*route.v
    assert.ok(w.street(a,b).d<1e-6)
    assert.ok(!w.wall(a,b,.32)&&!w.wet(a,b))
    const {d,edge}=w.street(a,b,false,true)
    assert.ok(!edge||edge.r.bridge||d>edge.r.w/2+.5)
  }
})
test('one instanced crowd moves on elapsed time and holds a paused pose',()=>{
  const scene=new T.Group(),animate=openingWalkers(scene,w)
  animate(x,z,0)
  assert.equal(scene.children.length,1)
  const mesh=scene.children[0] as T.InstancedMesh
  assert.ok(mesh.count>0&&mesh.count<=mesh.instanceMatrix.count)
  const first=mesh.instanceMatrix.array.slice()
  animate(x,z,0)
  assert.deepEqual(first,mesh.instanceMatrix.array)
  animate(x,z,.08)
  assert.notDeepEqual(first,mesh.instanceMatrix.array)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
})
test('fleet panels fill their own atlas cells without sampling adjacent trim',()=>{
  for(let index=0;index<8;index++){
    const g=new T.BoxGeometry()
    fleetUV(g,index)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      assert.equal(Math.floor(uv.getX(i)*4),index%4)
      assert.equal(Math.floor((1-uv.getY(i))*2),Math.floor(index/4))
    }
  }
})
