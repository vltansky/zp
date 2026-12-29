import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Cell} from '../src/geography.ts'
import {banksOf,calm,poplarPlan,wake} from '../src/poplarPlan.ts'

test('a near street publishes repeatable deposits on the road side of both kerbs',()=>{
  function build(){
    const c={i:2,j:-2,details:[{kind:'fence',p:[[280,-148],[320,-148]]}]} as Cell
    assert.equal(poplarPlan(c,false),undefined)
    const plan=poplarPlan(c,true)!
    for(let i=0;i<30;i++){
      for(const side of [-1,1])plan.kerb(260+i*2.5,-200+side*4,2.5,0,260,-200)
      plan.bench(260+i*2.5,-210,0)
    }
    assert.equal(banksOf(c),undefined)
    plan.finish()
    assert.equal(poplarPlan(c,true),undefined)
    return banksOf(c)!
  }
  const banks=build()
  assert.deepEqual(banks,build())
  assert.ok(banks.some(b=>!b.road&&b.z===-210))
  assert.ok(banks.some(b=>!b.road&&b.z>-150))
  for(const side of [-1,1]){
    const row=banks.filter(b=>b.road&&(b.z+200)*side>0)
    assert.ok(row.length>5)
    assert.ok(row.every(b=>Math.abs(b.z+200)<4&&Math.abs(b.z+200)>3.7))
  }
})

test('only the wake of a passing car lifts seeds, with opposite rolls at each kerb',()=>{
  const b={x:0,z:0,dx:1,dz:0,width:.3,seed:0,road:true}
  const car={x:2,z:1,u:1,v:0,speed:9}
  assert.equal(wake(b,{...car,speed:0}),0)
  assert.equal(wake(b,{...car,x:-2}),0)
  assert.equal(wake(b,{...car,z:5}),0)
  assert.equal(wake(b,{...car,x:6}),0)
  assert.equal(wake(b,car),-wake(b,{...car,z:-1}))
  assert.ok(Math.abs(wake(b,car))>Math.abs(wake(b,{...car,speed:4})))
  assert.ok(wake(b,{...car,x:-2,speed:-8}))
})

test('traffic keeps main streets almost clear and leaves quiet streets as they were',()=>{
  assert.equal(calm({type:'residential'}),1)
  assert.ok(calm({type:'primary'})<calm({type:'tertiary'})&&calm({type:'tertiary'})<1)
  assert.equal(calm({type:'secondary_link'}),calm({type:'secondary'}))
  function piles(share?:number){
    const c={i:5,j:3,details:[]} as unknown as Cell,plan=poplarPlan(c,true)!
    for(let i=0;i<400;i++)plan.kerb(i*2.5,0,2.5,0,0,-4,share)
    plan.finish()
    return banksOf(c)!
  }
  const quiet=piles(),main=piles(calm({type:'primary'})),middle=piles(calm({type:'tertiary'}))
  assert.ok(main.length>0&&main.length<quiet.length*.2)
  assert.ok(middle.length>quiet.length*.35&&middle.length<quiet.length*.65)
  const places=new Set(quiet.map(b=>b.x))
  assert.ok(main.every(b=>places.has(b.x)))
})
