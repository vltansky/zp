import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Trace,forget,load,save,spotAt,step,unpack} from '../src/discover/trace.ts'

// Forty metres north, a stop for two seconds, then east.
const pose=(t:number)=>t<4?{x:0,y:t,z:-10*t}:t<6?{x:0,y:4,z:-40}:{x:8*(t-6),y:4,z:-40}
const finish=9.3
function recorded(){
  const trace=new Trace()
  for(let t=0;t<finish;t+=1/60)trace.add(t,pose(t))
  return unpack(JSON.parse(JSON.stringify(trace.pack(pose(finish)))))!
}
test('the ghost repeats the run second by second, up to its finish',()=>{
  const path=recorded()
  for(let t=0;t<finish;t+=.13){
    const at=spotAt(path,t,finish)!,real=pose(t)
    assert.ok(Math.hypot(at.x-real.x,at.y-real.y,at.z-real.z)<1.3,t+': '+JSON.stringify([at,real]))
  }
  const end=spotAt(path,finish-.001,finish)!
  assert.ok(Math.hypot(end.x-pose(finish).x,end.z+40)<.2)
  assert.equal(spotAt(path,finish,finish),undefined)
})
test('it looks where it goes and keeps looking there while it waits',()=>{
  const path=recorded()
  assert.ok(Math.abs(spotAt(path,2,finish)!.yaw)<.05)
  assert.ok(Math.abs(spotAt(path,5.6,finish)!.yaw)<.05)
  assert.ok(Math.abs(spotAt(path,8,finish)!.yaw-Math.PI/2)<.05)
})
test('a spoiled, endless or blocked record gives no ghost',()=>{
  for(const bad of [null,{},[],[1,2,3],[1,2,3,4],[1,2,3,4,5,'x'],Array(40000).fill(0)])assert.equal(unpack(bad),undefined)
  const long=new Trace()
  for(let t=0;t<4000*step;t+=step)long.add(t,pose(0))
  assert.equal(long.whole,false);assert.equal(new Trace().whole,false)
  assert.equal(load('nowhere'),undefined);assert.doesNotThrow(()=>{save('nowhere',[1]);forget('nowhere')})
})
