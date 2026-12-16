import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StreetProbe} from '../src/streetProbe.ts'

test('a street away from home gets a complete local reflection with at most one face each frame',()=>{
  const probe=new StreetProbe(),faces:number[]=[]
  for(let frame=0;frame<18;frame++){
    probe.update(4198,3617,'Clear:56',true,face=>faces.push(face))
    assert.equal(faces.length,Math.min(frame+1,6))
    assert.equal(probe.available,frame>=5)
  }
  assert.deepEqual(faces,[0,1,2,3,4,5])
})

test('a jump or weather change discards incomplete work and stale glass even while streets load',()=>{
  const probe=new StreetProbe()
  const faces:number[]=[]
  const run=(x:number,key='sun',settled=true)=>probe.update(x,0,key,settled,face=>faces.push(face))
  for(let i=0;i<6;i++)run(10)
  assert.ok(probe.available)
  run(27);run(28)
  assert.ok(probe.available)
  run(1100,'sun',false)
  assert.equal(probe.available,false)
  run(1100);run(1100);run(1100,'mist')
  assert.deepEqual(faces.slice(6),[0,1,0,1,0])
  for(let i=0;i<5;i++)run(1100,'mist')
  assert.ok(probe.available)
  run(1101,'rain',false)
  assert.equal(probe.available,false)
})

test('a rolling capture keeps its original centre and retries a failed face',()=>{
  const probe=new StreetProbe()
  const centers:number[]=[]
  for(let i=0;i<6;i++){
    if(i===2)assert.throws(()=>probe.update(42,41,'sun',true,()=>{throw Error('retry')}))
    probe.update(40+i,41,'sun',true,(face,x)=>{assert.equal(face,i);centers.push(x)})
  }
  assert.deepEqual(centers,[40,40,40,40,40,40])
  probe.reset()
  assert.equal(probe.available,false)
})

test('neighbouring captures blend without overwriting a cube still in use',()=>{
  const probe=new StreetProbe(),faces:number[]=[]
  const step=(x:number)=>probe.update(x,10,'day',true,f=>faces.push(f))
  for(let i=0;i<6;i++)step(0)
  assert.equal(probe.mix,1)
  for(let i=0;i<6;i++)step(16)
  assert.equal(probe.mix,0)
  step(32)
  assert.ok(probe.mix>0&&probe.mix<1)
  assert.equal(faces.length,12)
  for(let i=0;i<17;i++)step(32)
  assert.equal(faces.length,18)
  step(100)
  assert.equal(probe.available,false)
  assert.equal(probe.mix,1)
})
