import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {showroomCamera,showroomEase} from '../src/showroomCamera.ts'

test('showroom camera frames the car from front-right 3/4 and shifts it into the clear viewport area',()=>{
  assert.equal(showroomEase(0),0)
  assert.equal(showroomEase(1),1)
  assert.ok(showroomEase(.5)>.5)

  const car={x:10,y:2,z:-20,yaw:0}
  const desktop=new PerspectiveCamera(62,16/10,.1,500)
  desktop.position.set(10,4,-13)
  desktop.lookAt(10,3,-25)

  const cam=showroomCamera(true)
  cam.setActive(true)
  assert.equal(cam.frame(desktop,car,.016),true)
  // Front-right of car at yaw=0 (forward is -Z, right is +X): camera is ahead (z < car.z) and to the right (x > car.x).
  assert.ok(desktop.position.z<car.z-2,'camera sits in front of the car')
  assert.ok(desktop.position.x>car.x+1.5,'camera sits on the curb/right 3/4 side')
  desktop.updateMatrixWorld()
  const projectedDesktop=new Vector3(car.x,car.y+.8,car.z).project(desktop)
  assert.ok(projectedDesktop.x>.18&&projectedDesktop.x<.65,'desktop car sits in the open right half: '+projectedDesktop.x)

  // Portrait phone shifts car into the clear upper window above the bottom sheet.
  const phone=new PerspectiveCamera(62,390/844,.1,500)
  cam.frame(phone,car,.016)
  phone.updateMatrixWorld()
  const projectedPhone=new Vector3(car.x,car.y+.8,car.z).project(phone)
  assert.ok(projectedPhone.y>.35&&projectedPhone.y<.8,'portrait car sits in the upper window: '+projectedPhone.y)
  assert.ok(Math.abs(projectedPhone.x)<.15,'portrait car stays horizontally centered: '+projectedPhone.x)
})

test('showroom camera blends smoothly in and back out to chase view',()=>{
  const car={x:0,y:0,z:0,yaw:0}
  const camera=new PerspectiveCamera(62,1.6,.1,500)
  const chasePos=new Vector3(0,3,6)
  const reset=()=>{camera.position.copy(chasePos);camera.lookAt(0,1,-5)}

  const cam=showroomCamera(false)
  assert.equal(cam.blending,false)
  reset()
  assert.equal(cam.frame(camera,car,.1),false)

  cam.setActive(true)
  reset()
  assert.equal(cam.frame(camera,car,.2),true)
  assert.ok(camera.position.z<chasePos.z&&camera.position.z>-3,'mid-blend is between chase and showroom')

  for(let i=0;i<10;i++){reset();cam.frame(camera,car,.1)}
  assert.ok(camera.position.z<-3,'full blend reaches showroom front-3/4 position')

  cam.setActive(false)
  assert.equal(cam.active,false)
  assert.equal(cam.blending,true)
  for(let i=0;i<10;i++){reset();cam.frame(camera,car,.1)}
  assert.equal(cam.blending,false)
  reset()
  assert.equal(cam.frame(camera,car,.1),false)
  assert.deepEqual(camera.position,chasePos)
})
