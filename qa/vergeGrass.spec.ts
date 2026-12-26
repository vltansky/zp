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

test('sown turf fills its cell with no more vertices than a clump and leaves short, dark-rooted blades',()=>{
  const {positions,colors,indices}=field.turfPatch(),clump=field.bladeCluster()
  assert.ok(positions.length<=clump.positions.length&&indices.length<clump.indices.length)
  const quarters=new Set<string>()
  for(let i=0;i<positions.length;i+=9){
    const at=(k:number)=>positions.slice(i+k*3,i+k*3+3)
    assert.ok(at(0)[1]===0&&at(1)[1]===0&&at(2)[1]>.4&&at(2)[1]<1.2)
    assert.ok(colors[i+1]<colors[i+7])
    // The first blade stands on an axis and belongs to no quarter.
    const quarter=[Math.sign(at(0)[0]+at(1)[0]),Math.sign(at(0)[2]+at(1)[2])]
    if(!quarter.includes(0))quarters.add(quarter.join())
    for(let k=0;k<3;k++)assert.ok(Math.hypot(at(k)[0],at(k)[2])<.8)
  }
  assert.equal(quarters.size,4)
})

test('the soil noise is continuous over cell borders and stays within 0 and 1',()=>{
  for(let i=-40;i<40;i++){
    const x=i*1.37,z=i*-2.11,v=field.groundNoise(x,z)
    assert.ok(v>=0&&v<1)
    assert.ok(Math.abs(field.groundNoise(i-1e-4,z)-field.groundNoise(i+1e-4,z))<.002)
  }
})

test('the outer ring of sods keeps its plants when the camera square moves',()=>{
  const points=(x:number)=>{
    const out=new Set<string>()
    field.lawnPoints(x,2,(a,b,s)=>{if(Math.abs(a)<14&&Math.abs(b)<14)out.add([a,b,s].join())},field.sodReach,2)
    return out
  }
  assert.deepEqual(points(-2),points(2))
})

test('the west shore fades clipped Sentinel pixels over the same 55 metres as the ground',()=>{
  const green=new Uint8Array([0,0,0,255])
  const at=(x:number)=>field.coverAt(green,1,1,x/11445,.5)
  assert.equal(at(0),1)
  assert.equal(at(-27.5),.75)
  assert.equal(at(-55),.5)
  assert.equal(at(-250),.5)
})
