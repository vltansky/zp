import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {bowlWater} from '../src/khortytsia/bowlWater.ts'
import {bowlStone} from '../src/khortytsia/threeStacks.ts'
import {graniteRidge} from '../src/graniteRidge.ts'

test('the named bowl is cut into a single continuous granite lip above the lower pool',()=>{
  const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const stones=world.formations.filter(a=>a.formation===154912323)
  const g=graniteRidge(stones)
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial())
  function top(x:number,z:number){
    const ray=new T.Raycaster(new T.Vector3(-2402.35+x,30,-1739.53+z),new T.Vector3(0,-1,0))
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit,'open seam in the cap')
    return hit.point.y
  }
  const stone=bowlStone(stones)!
  const pool=bowlWater(stone)
  const bottom=top(0,0)
  const water=pool.position.y
  assert.ok(water>bottom+.7&&water<bottom+1.1)
  assert.equal(pool.material.map!.image.width,128)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    const at=(r:number)=>top(r*Math.cos(a),r*Math.sin(a))
    assert.ok(at(.48)<bottom+.35)
    assert.ok(at(pool.geometry.parameters.radius)>water)
    assert.ok(at(1.13)-bottom>.96&&at(1.13)-bottom<1.5)
    assert.ok(at(1.75)>bottom+.66)
  }
  assert.ok(g.getAttribute('position').count<=stones.length*80*3)
  assert.ok(world.wall(-2402.35,-1739.53,.32))
  pool.geometry.dispose()
  pool.material.map!.dispose()
  pool.material.dispose()
  g.dispose()
  mesh.material.dispose()
})
