import {InstancedMesh,Matrix4} from 'three'
import {roofLights} from '../src/responseBody.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {responseModel,responseVolume} from '../src/response.ts'
import {snapshot} from '../src/npcSync.ts'
import type {Motorist} from '../src/traffic.ts'
import {patrolSiren} from '../src/soundScene.ts'

test('only a small, stable share of private traffic responds to calls',()=>{
  const totals=[0,0],share=[3,1]
  for(let seed=0;seed<100000;seed++){
    const model=responseModel({seed})
    if(model)totals[model-11]++
  }
  for(const [i,total] of totals.entries())assert.ok(total>=375*share[i]&&total<=405*share[i])
  assert.equal(responseModel({}),0)
  assert.equal(responseModel({seed:7}),0)
})

for(const [seed,model] of [[63290576,11],[40137071,12]]){
  const c={seed:seed+2**32,x:4,z:0,u:1,v:0,speed:10,shape:.6,paint:.65} as Motorist
  const ear={x:0,z:0}
  test('vehicle '+model+' is consistent across the relay and never repaints a bus or chase car',()=>{
    const wire=snapshot({cars:[c]},{people:[]},1,1)
    assert.equal(responseModel(c),model)
    assert.equal(responseModel({seed:wire.cars[0][0]}),model)
    assert.equal(responseModel({...c,service:{} as Motorist['service']}),0)
    assert.equal(responseModel({...c,dash:{pace:1}}),0)
    assert.equal(responseModel({...c,tram:true}),0)
  })

  test('vehicle '+model+' can sound only briefly in motion near the listener',()=>{
    const t=30-seed%29
    const gain=responseVolume(c,t,ear)
    assert.ok(gain>0&&gain<1)
    assert.equal(responseVolume(c,t-1,ear),0)
    assert.equal(responseVolume(c,t+3,ear),0)
    assert.equal(responseVolume({...c,speed:0},t,ear),0)
    assert.equal(responseVolume(c,t,{x:100,z:0}),0)
    const voice=patrolSiren(c,t,ear,gain)
    assert.equal(voice.row.x,c.x)
    assert.equal(voice.row.vx,c.speed)
    assert.ok(voice.row.level!<patrolSiren(c,t,ear).row.level!)
  })
}

test('roof strobes follow the moving car, while reduced motion keeps both steady',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'matchMedia')
  try{
    for(const matches of [false,true]){
      Object.defineProperty(globalThis,'matchMedia',{configurable:true,value:()=>({matches})})
      const staged:Matrix4[]=[]
      const flash=roofLights((g,m,n)=>new InstancedMesh(g,m,n),(_,pose)=>staged.push(pose.clone()))
      const sides=new Set<number>()
      for(let tick=0;tick<30;tick++){
        staged.length=0
        flash(new Matrix4().makeTranslation(tick,4,0),12,tick/30,40137071)
        if(matches)assert.equal(staged.length,2)
        else assert.ok(staged.length<=1)
        for(const {elements:e} of staged){
          assert.equal(e[12],tick+1.07)
          assert.equal(e[13],6.5)
          sides.add(Math.sign(e[14]))
        }
      }
      assert.equal(sides.size,2)
    }
  }finally{
    if(old)Object.defineProperty(globalThis,'matchMedia',old)
    else Reflect.deleteProperty(globalThis,'matchMedia')
  }
})
