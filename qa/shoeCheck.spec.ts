import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shoeCheck,shoeSeconds} from '../src/shoeCheck.ts'

const waits=(seed:number,from:number)=>Array.from({length:Math.ceil(from*60)},(_,i)=>from-i/60).map(waiting=>shoeCheck({seed,waiting}))
const seeds=Array.from({length:300},(_,i)=>Math.imul(i+1,2654435761)>>>0)

test('some of those who wait check a shoe, whole and only now and then',()=>{
  let bending=0
  for(const seed of seeds){
    const views=waits(seed,70),shown=views.filter(Boolean).length/60
    if(!shown)continue
    bending++
    assert.ok(shown<3*shoeSeconds+.1,'too often')
    // The pose comes in and goes out without a jump and runs forward.
    for(let i=1;i<views.length;i++){
      const a=views[i-1],b=views[i]
      assert.ok(Math.abs((b?.weight??0)-(a?.weight??0))<.07,'the pose snaps')
      if(a&&b)assert.ok(b.t>a.t&&b.t-a.t<.01)
    }
    assert.equal(shoeCheck({seed,waiting:.7}),undefined,'still bent at the first step')
  }
  assert.ok(bending>60&&bending<140,bending+' of 300')
})

test('nobody bends down while sitting, boarding, stumbling or under an umbrella',()=>{
  const seed=seeds.find(seed=>waits(seed,40).some(Boolean))!
  const waiting=40-waits(seed,40).findIndex(v=>(v?.weight??0)>.9)/60
  assert.ok(shoeCheck({seed,waiting}))
  for(const state of [{seated:true},{cover:1},{raise:.5},{garb:2},{reaction:{} as never},{ride:{} as never}])
    assert.equal(shoeCheck({seed,waiting,...state}),undefined)
  assert.equal(shoeCheck({seed,waiting:undefined}),undefined)
})
