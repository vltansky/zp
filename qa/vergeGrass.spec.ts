import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as field from '../src/lawnField.ts'

test('a blade and the ground under it sample the same continuous summer mask across a 10 m pixel boundary',()=>{
  const data=new Uint8Array([0,0,0,0,0,0,0,255,0,0,0,128,0,0,0,64])
  const at=(u:number,v:number)=>field.coverAt(data,2,2,u,v)
  assert.equal(at(.25,.25),0)
  assert.equal(at(.75,.25),1)
  assert.equal(at(.5,.25),.5)
  assert.equal(at(.5,.5),(255+128+64)/1020)
  assert.ok(Math.abs(at(.49999,.3)-at(.50001,.3))<.001)
  assert.equal(at(1,0),1)
  assert.equal(at(0,1),128/255)
})

test('clumps have tapered knees, shaded roots and narrow tips within the protected turf margin',()=>{
  const {positions,colors,indices}=field.bladeCluster()
  assert.equal(positions.length,colors.length)
  assert.equal(indices.length,positions.length/15*9)
  assert.deepEqual(field.bladeCluster().positions,positions)
  for(let i=0;i<positions.length;i+=15){
    const at=(k:number)=>positions.slice(i+k*3,i+k*3+3)
    const width=(k:number)=>Math.hypot(at(k)[0]-at(k+1)[0],at(k)[2]-at(k+1)[2])
    assert.ok(width(0)>width(2)&&width(2)>0)
    assert.ok(at(0)[1]===0&&at(2)[1]>0&&at(4)[1]>at(2)[1])
    assert.ok(colors[i+1]<colors[i+7]&&colors[i+7]<colors[i+13])
    for(let k=0;k<5;k++)assert.ok(Math.hypot(at(k)[0],at(k)[2])*.5<.25)
  }
})
