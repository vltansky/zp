import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,InstancedMesh,Matrix4} from 'three'
import {bikeLean,bikeModel,motorcycleSeed} from '../src/motorcycle.ts'
import {motorcycleBody,supportLeg} from '../src/motorcycleBody.ts'
import {hits,trafficHull,weight,type Motorist} from '../src/traffic.ts'
import {WheelSupport,tracks} from '../src/vehiclePose.ts'
import {responseModel} from '../src/response.ts'

test('motorcycles reserve two buckets distinct from cars on call',()=>{
  let count=0
  for(let seed=0;seed<100000;seed++){
    if(motorcycleSeed(seed)){
      count++
      assert.equal(responseModel({seed}),0)
    }
    assert.equal(motorcycleSeed(seed),motorcycleSeed(seed+2**32))
  }
  assert.ok(count>=750&&count<=810)
  assert.equal(motorcycleSeed(0),false)
  assert.equal(motorcycleSeed(7),false,'chase seed')
})

test('a person can stand close to the side of a bike and clear its short tail',()=>{
  const bike={bike:true,x:0,z:0,u:1,v:0} as Motorist
  const car={...bike,bike:false}
  for(const side of [-1,1]){
    assert.ok(hits(bike,.4,side*.51,.32))
    assert.ok(!hits(bike,.4,side*.85,.32))
    assert.ok(hits(car,.4,side*.85,.32))
    assert.ok(hits(bike,1.31*side,0,.32))
    assert.ok(!hits(bike,1.48*side,0,.32))
    assert.ok(hits(car,1.48*side,0,.32))
  }
  const hull=trafficHull(bike)
  assert.ok(hull.radius<.45&&hull.inertia<trafficHull(car).inertia)
  assert.ok(weight(bike)<weight(car))
})

test('the two narrow tyres are centred on their road contacts and pitch to the slope',()=>{
  const bike=motorcycleBody(),bounds=new Box3().setFromObject(bike,true)
  assert.ok(bounds.min.y>=-.001&&bounds.max.y>1.6&&bounds.max.y<1.8)
  assert.ok(bounds.min.z>=-1.08&&bounds.max.z<=1.08&&bounds.min.x>=-.41&&bounds.max.x<=.41)
  const wheels=bike.children.filter(o=>o.name.startsWith('Wheel'))
  assert.equal(wheels.length,2)
  const [front,rear]=tracks[bikeModel],support=new WheelSupport()
  for(const w of wheels){
    assert.equal(w.position.x,0)
    assert.equal(w.position.z,w.name==='WheelFront'?-front:rear)
    assert.ok(Math.abs(new Box3().setFromObject(w,true).min.y)<.002)
  }
  support.fit((x,z)=>x*.1+z*.2,0,0,0,1,0,bikeModel)
  assert.equal(support.bank,0)
  assert.equal(support.twist,0)
  assert.ok(Math.abs(Math.tan(support.pitch)-.1)<1e-6)
  assert.equal(bikeLean(0,.1),0)
  assert.ok(bikeLean(5,.04)>0&&bikeLean(5,.04)<bikeLean(9,.04))
  assert.equal(bikeLean(10,-.4),-bikeLean(10,.4))
})

test('the rider puts the left boot down when stopped and returns it to the peg',()=>{
  const heights:number[]=[]
  const leg=supportLeg((g,m,n)=>new InstancedMesh(g,m,n),(_,matrix)=>heights.push(matrix.elements[13]))
  leg(new Matrix4(),0)
  leg(new Matrix4(),6)
  assert.equal(heights.length,6)
  assert.ok(heights[2]>.05&&heights[2]<.08)
  assert.ok(heights[5]>.35&&heights[5]<.40)
})
