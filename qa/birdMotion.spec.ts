import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {BirdRig,birdPose} from '../src/centre/birdMotion.ts'

test('a caged peacock moves without jumps and its feet stay on the floor',()=>{
  for(const pose of ['stand','peck','fan'] as const){
    let last=birdPose(0,3,pose),travel=0
    for(let t=1/60;t<40;t+=1/60){
      const now=birdPose(t,3,pose)
      for(const k of ['turn','look','nod'] as const)assert.ok(Math.abs(now[k]-last[k])<.2,`${pose} ${k} at ${t}`)
      travel+=Math.abs(now.look-last.look);last=now
    }
    assert.ok(travel>2)
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.Material(),2)
  const frame=new T.Matrix4().makeRotationY(.7).setPosition(50,4,-20),rig=new BirdRig(frame,3,'stand')
  const foot=frame.clone().multiply(new T.Matrix4().makeTranslation(.05,0,0)),beak=frame.clone().multiply(new T.Matrix4().makeTranslation(.33,.85,0))
  rig.body.bind(mesh,0,foot);rig.head.bind(mesh,1,beak)
  const at=(i:number)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return new T.Vector3().setFromMatrixPosition(m)}
  let moved=0
  for(let t=1;t<20;t+=.5){
    rig.step(t)
    assert.ok(Math.abs(at(0).y-4)<1e-4)
    assert.ok(at(0).distanceTo(new T.Vector3(50,4,-20))<.06)
    assert.ok(at(1).distanceTo(at(0))<1.2)
    moved=Math.max(moved,at(1).distanceTo(new T.Vector3().setFromMatrixPosition(beak)))
  }
  assert.ok(moved>.1)
})
