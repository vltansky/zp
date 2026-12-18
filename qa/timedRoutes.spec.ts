import {test} from 'node:test'
import assert from 'node:assert/strict'
import {axis,midline,outside} from '../src/damba.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import {atFinish,descent,duration} from '../src/itinerary.ts'

test('one minute of accumulated game time displays 1:00 at every frame rate',()=>{
  for(const hz of [10,30,60,100,120,144]){
    let seconds=0
    for(let i=0;i<hz*60;i++)seconds+=1/hz
    assert.equal(duration(seconds),'1:00',String(hz))
  }
  assert.equal(duration(59.999),'0:59')
})

test('both walks finish only inside their own doorstep or platform',()=>{
  for(const path of [polyakWalk,polyakWalk.slice().reverse()]){
    const end=path.at(-1)!
    assert.equal(atFinish(...path[0],end,false),false)
    assert.equal(atFinish(end[0]+1.54,end[1],end,false),true)
    assert.equal(atFinish(end[0]+1.56,end[1],end,false),false)
  }
})

test('the entire Damba finish stays between the median and the downhill rail',()=>{
  const end=descent.at(-1)!
  for(let s=744;s<=764;s+=.5){
    const mid=midline(s),rail=outside(s,1)
    const check=(offset:number,allowed:boolean)=>{
      const [x,z]=axis(s,offset)
      const near=Math.hypot(x-end[0],z-end[1])<9
      assert.equal(atFinish(x,z,end,true),allowed&&near,String([s,offset]))
    }
    check(mid-3,false)
    for(const offset of [2,5,8])check(mid+offset,true)
    check(rail+1.5,false)
  }
})
