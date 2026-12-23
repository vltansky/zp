import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {mapNear,mapTilt,maxAltitude} from '../src/overlookZoom.ts'
import {overlookPick} from '../src/overlookPick.ts'
import type {City} from '../src/types.ts'

const city:Pick<City,'bounds'>={bounds:[-500,-500,500,500]}

test('an angled map click follows the camera through off-centre points on a slope',()=>{
  const ground=(x:number,z:number)=>45+x*.09-z*.04
  const target=new Vector3(34,ground(34,-27),-27)
  for(const aspect of [.6,1.7]){
    const camera=new PerspectiveCamera(53,aspect,.065,1580)
    camera.position.set(-93,260,130)
    camera.lookAt(10,45,-50)
    camera.updateMatrixWorld()
    const screen=target.clone().project(camera)
    const hit=overlookPick({city,ground},camera,(1+screen.x)/2,(1-screen.y)/2)
    assert.ok(hit&&Math.hypot(hit[0]-target.x,hit[1]-target.z)<.01)
  }
})

test('a bridge intercepts the click before the lower terrain and out-of-bounds hits are rejected',()=>{
  const camera=new PerspectiveCamera(53,1.6,.065,1580)
  camera.position.set(0,200,100)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const ground=(_x:number,z:number)=>Math.abs(z-10)<3?20:0
  const hit=overlookPick({city,ground},camera,.5,.5)
  assert.ok(hit&&Math.abs(hit[1]-10)<.01)
  camera.position.x=800
  camera.updateMatrixWorld()
  assert.equal(overlookPick({city,ground},camera,.5,.5),undefined)
})

test('the upper edge of the wide map can still reach lower terrain at maximum tilt',()=>{
  const camera=new PerspectiveCamera(53,1.6,.065,1580)
  const surface={city:{bounds:[-3000,-3000,3000,3000] as City['bounds']},ground:()=>-100}
  for(let height=455;height<=maxAltitude;height+=5){
    camera.near=mapNear(height,.065)
    camera.updateProjectionMatrix()
    camera.position.set(0,height,height*Math.tan(mapTilt(.7,height)))
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    assert.ok(overlookPick(surface,camera,.5,0),String(height))
  }
})

test('the entire zoom range keeps the lowest terrain in front of the distant landscape',()=>{
  // projectBank in horizonShader.ts starts the background at this NDC depth.
  const horizon=.999899
  const camera=new PerspectiveCamera(53,1.6,.065,1580)
  assert.equal(mapNear(0,.065),.065)
  assert.equal(mapNear(60,.065),.065)
  for(let height=60;height<=maxAltitude;height++){
    camera.near=mapNear(height,.065)
    camera.updateProjectionMatrix()
    // At maximum tilt the top edge is farthest from the camera. Allow
    // the entire 128 m elevation range of the horizon survey below focus.
    const tilt=mapTilt(.7,height)
    const depth=(height+128)/(Math.cos(tilt)-Math.tan(camera.fov*Math.PI/360)*Math.sin(tilt))
    const z=new Vector3(0,0,-depth).applyMatrix4(camera.projectionMatrix).z
    assert.ok(z<horizon,`terrain at ${height} m is behind the horizon (${z})`)
  }
})
