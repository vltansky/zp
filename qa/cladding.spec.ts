import {RoomCodes} from '../src/roomCodes.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {Sheets,sidePlane,returnRail} from '../src/cladding.ts'

test('the ribs belong only to the four sheet vertices between plain porch panels',()=>{
  const layout=new Sheets()
  layout.add(4,2.93,.91,.059)
  layout.add(8,1.08,2.52,-.125)
  const data=layout.pack(16)
  assert(data instanceof Int16Array)
  assert.deepEqual([...data.slice(12,24)],[0,0,59,2930,0,59,2930,910,59,0,910,59])
  assert.deepEqual([...data.slice(24,36)],[0,0,-125,1080,0,-125,1080,2520,-125,0,2520,-125])
  assert([...data.slice(0,12),...data.slice(36)].every(x=>!x))
})
test('side glazing points outward at both ends of a rotated balcony',()=>{
  for(const [u,v] of [[0,1],[.6,-.8],[-1,0]]){
    const f={x:45,z:17,u,v}
    for(const s of [-1,1] as const){
      const [a,b]=sidePlane(f,5+s*1.42,1.08,s)
      const dx=b[0]-a[0],dz=b[1]-a[1]
      assert(Math.abs(Math.hypot(dx,dz)-1.08)<1e-6)
      assert(Math.abs((-dz*u+dx*v)*s-1.08)<1e-6)
      const wall=s>0?b:a
      assert(Math.abs((wall[0]-45)*u+(wall[1]-17)*v-(5+s*1.42))<1e-6)
    }
  }
})


test('balcony lights share a continuous span without projecting a second room over the glass',()=>{
  const codes=new RoomCodes()
  codes.balcony(8,0,.25)
  codes.balcony(12,.25,.5)
  codes.balcony(16,1,.75)
  const bytes=codes.pack(20)
  assert(bytes.slice(0,12).every(v=>!v)&&bytes.slice(48).every(v=>!v))
  assert.equal(bytes[12],0)
  assert.equal(bytes[13],1)
  assert.equal(bytes[14],bytes[25])
  assert.equal(bytes[37],255)
  for(const i of [12,24,36]){
    for(let k=3;k<=9;k+=3)assert.deepEqual(bytes.slice(i,i+3),bytes.slice(i+k,i+k+3))
  }
})

test('open balcony railings turn back to both walls with upright bars and a lower tie',()=>{
  const panels:number[][]=[]
  const face={panel:(...p:number[])=>panels.push(p)}
  returnRail(face as Parameters<typeof returnRail>[0],4,.89)
  const bars=panels.filter(([,y,w,h])=>y===4&&w<.04&&h>=.89)
  assert.equal(bars.length,5)
  assert(bars.every(([x])=>x>0&&x<.89))
  assert(panels.some(([,y,w,h])=>y>4&&y<4.2&&w===.89&&h<.06))
})
