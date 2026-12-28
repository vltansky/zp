import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bearing,solve,validate,checkShot} from '../tools/evidence/survey.mjs'
import park from '../tools/evidence/park.json' with {type:'json'}
import rear from '../tools/evidence/rear.json' with {type:'json'}

const a={x:0,z:10,heading:0,hfov:90}
const b={...a,x:-10,z:0,heading:90}
test('rectilinear crops use a tangent, and only forward independent rays constrain depth',()=>{
  assert.ok(Math.abs(bearing(a,[.75,.5])-26.56505)<.001)
  assert.equal(solve([a,{...a,heading:30}]).point,undefined)
  assert.equal(solve([a,{...b,heading:1}]).point,undefined)
  assert.equal(solve([a,{...b,heading:270}]).point,undefined)
  const {point,spread}=solve([a,b])
  assert.ok(Math.hypot(...point)<1e-6&&spread>0)
})
test('park and rear observations separate measured views from video context',()=>{
  validate(park);validate(rear)
  const bad=structuredClone(rear)
  bad.objects[0].marks[0].uv=[.5,.6]
  assert.throws(()=>validate(bad))
  const tyre=park.objects.find(o=>o.id==='tyre')
  const rays=tyre.marks.map(m=>{
    const c=park.views.find(v=>v.pose.id===m.view).camera
    return {...c,heading:bearing(c,m.uv)}
  })
  const {point,count}=solve(rays)
  assert.equal(count,2)
  assert.ok(Math.hypot(point[0]-560,point[1]-579.2)<2)
})
test('captures reject changed lenses, lighting and displaced cameras',()=>{
  const p={id:'a',x:1,z:2,yaw:0,pitch:0,fov:45,hour:14}
  const shot={...p,free:true,lost:false,eye:1.64}
  checkShot(p,p,shot)
  for(const key of ['hour','yaw','pitch','fov','viewportWidth','weather'])
    assert.throws(()=>checkShot(p,{...p,[key]:7},shot))
  for(const change of [{x:2},{lost:true},{free:false},{fov:44},{eye:2}])
    assert.throws(()=>checkShot(p,p,{...shot,...change}))
})

test('untrusted filenames and duplicate observations never reach the capture runner',()=>{
  const bad=structuredClone(park)
  bad.views[0].file='../private.png'
  assert.throws(()=>validate(bad))
  const repeated=structuredClone(park)
  repeated.objects[0].marks.push(repeated.objects[0].marks[0])
  assert.throws(()=>validate(repeated))
  const missing=structuredClone(park)
  missing.objects[0].marks[0].view='absent'
  assert.throws(()=>validate(missing))
})

test('elevated points in tilted views account for image aspect and north wrap',()=>{
  const c={...a,heading:350,pitch:30,aspect:2}
  assert.ok(Math.abs(bearing(c,[.75,0])-29.065)<.05)
  assert.ok(bearing(c,[.75,1])<bearing(c,[.75,0]))
})
