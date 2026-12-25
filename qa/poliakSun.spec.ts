import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {aprilHaze} from '../src/aprilPlan.ts'
import * as lighting from '../src/sunCascade.ts'

test('the standard city view covers both towers, with no extra shadow on reduced hardware',()=>{
  const {districtShadow}=lighting
  assert.equal(districtShadow(0,false,8192),0)
  assert.equal(districtShadow(1,true,8192),0)
  assert.equal(districtShadow(1,false,2048),0)
  assert.equal(districtShadow(1,false,8192),1024)
  assert.equal(districtShadow(2,false,4096),2048)
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  const cascade=lighting.sunCascade(scene)
  const far=scene.children.find(o=>o instanceof T.DirectionalLight)!
  cascade.set(sun,districtShadow(1,false,4096))
  assert.ok(far instanceof T.DirectionalLight&&far.visible)
  assert.equal(far.shadow.mapSize.x,1024)
  assert.ok(far.shadow.camera.right>180&&far.shadow.camera.left< -180)
  const p=new T.Vector3(18.21,74,-459.91),dir=new T.Vector3(-.5,.81,.24)
  cascade.frame(p,dir,3,true)
  far.shadow.needsUpdate=false
  cascade.frame(p,dir,4,false)
  assert.ok(!far.shadow.needsUpdate)
  cascade.frame(p,dir,4,true)
  assert.ok(far.shadow.needsUpdate)
  far.shadow.needsUpdate=false
  cascade.frame(p,dir,4,true)
  assert.ok(!far.shadow.needsUpdate)
  cascade.set(sun,0)
  assert.ok(!far.visible&&!far.castShadow)
})

test('the square daylight correction fades out before reaching either face of Pravdy 6',()=>{
  const {squareContrast}=lighting
  const contrast=(x:number,z:number)=>squareContrast(aprilHaze(x,z))
  for(const p of [[0,0],[33,-153],[2,-71],[-276,-272]] as const)assert.equal(contrast(...p),0)
  assert.equal(contrast(18.21,-459.91),1)
  for(let z=-569;z<0;z++)assert.ok(Math.abs(contrast(81,z)-contrast(81,z+1))<.03)
})

test('the far shadows take over where the close map ends, on every preset',()=>{
  // The close map reaches 49 m on medium and on phones. A fixed 62-80 m blend
  // left everything between without any shadow.
  lighting.sunCascade(new T.Scene())
  const chunk=T.ShaderChunk.lights_fragment_begin
  const edge=chunk.match(/smoothstep\( ([\d.]+), ([\d.]+), max\( closeEdge\.x, closeEdge\.y \) \)/)
  assert.ok(edge&&+edge[1]<+edge[2]&&+edge[2]<.5)
  assert.match(chunk,/closeEdge = abs\( vDirectionalShadowCoord\[ 0 \]\.xy - 0\.5 \)/)
})
