import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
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
