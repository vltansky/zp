import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Color} from 'three'
import {beginGlass,glassCar,trafficGlass} from '../src/trafficGlass.ts'
import type {Player} from '../src/motion.ts'

test('reflections retain four nearest poses including the driver and release stale traffic',()=>{
  const {glassCars,glassPaint,glassCount,glassAxes}=trafficGlass
  const paint=new Color(0x851903),pool=glassCars.value
  const p={drive:true,x:0,y:4,z:0,yaw:0,model:2,speed:15,braking:false} as Player
  beginGlass(true,.4,p)
  for(const x of [30,33,29,20,9,21,2,40])glassCar(x,x,4,0,1,0,paint,true,6)
  assert.equal(glassCount.value,4)
  assert.deepEqual(pool.map(v=>v.x).sort((a,b)=>a-b),[0,2,9,20])
  assert.equal(glassPaint.value[0].w,0)
  assert.equal(glassPaint.value[1].x,paint.r)
  assert.deepEqual(glassAxes.value[1].toArray(),[1,0,1,6])
  beginGlass(false,0,p)
  glassCar(1,1,0,0,1,0,paint,false,1)
  assert.equal(glassCount.value,0)
  assert.equal(glassCars.value,pool)
  beginGlass(true,0)
  glassCar(32,32,0,0,1,0,paint,false,1)
  assert.equal(glassCars.value[0].w,.25)
  beginGlass(false,0)
})
