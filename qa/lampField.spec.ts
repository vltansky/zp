import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {poolGrid} from '../src/lampField.ts'

const {world:w}=surveyWorld
test('baked street lighting follows actual lamp heads and is identical across tile seams',()=>{
  const grids=new Map<number,Float32Array>()
  const grid=(i:number,j:number)=>{
    const k=i*65536+j
    if(!grids.has(k))grids.set(k,poolGrid(w.at(i,j),32))
    return grids.get(k)!
  }
  let lit=0
  for(let i=-3;i<6;i++)for(let j=-5;j<2;j++){
    const a=grid(i,j),east=grid(i+1,j),south=grid(i,j+1)
    for(let k=0;k<33;k++){
      assert.ok(Math.abs(a[k*33+32]-east[k*33])<1e-5)
      assert.ok(Math.abs(a[32*33+k]-south[k])<1e-5)
      if(a[k*33+32]>.1)lit++
    }
    assert.ok(a.every(v=>v>=0&&v<=1))
  }
  assert.ok(lit>8)
})
test('an empty tile has no borrowed glow and a source fades before the index gutter',()=>{
  const empty=w.at(-999,300)
  assert.equal(Math.max(...poolGrid(empty,32)),0)
  const testCell={...empty,i:0,j:0,bulbs:[[8,8] as [number,number]]}
  const values=poolGrid(testCell,32)
  assert.ok(values[68]>.95)
  assert.ok(values[70]<values[69])
  assert.equal(values[74],0)
})

test('both walks past the boulevard pools receive light from every twin standard',async()=>{
  const {boulevardLights}=await import('../src/boulevard.ts')
  const clock=w.city.items.find(o=>o.type==='clock')!
  const poles=boulevardLights(clock.p)
  assert.equal(poles.length,16)
  for(const [x,z] of poles)assert.ok(w.near(x,z).bulbs?.some(([u,v])=>Math.hypot(x-u,z-v)<.01),[x,z].join())
})

test('single roadside lamps leave a dim overlap at the 39 m pitch of 12 April',()=>{
  const cell={...w.at(0,0),bulbs:[[12,8],[51,8]] as [number,number][]}
  const row=poolGrid(cell,128).slice(8*129,9*129)
  assert.ok(row[32]>.01&&row[32]<.1)
})

test('the walk from the last basin to the aviators stays within overlapping lamp pools',async()=>{
  const {alongBoulevard}=await import('../src/boulevard.ts')
  for(let v=140;v<=725;v++)for(const offset of [-5,0,3]){
    const [x,z]=alongBoulevard(offset,v)
    assert.ok(w.near(x,z).bulbs?.some(([u,t])=>Math.hypot(x-u,z-t)<17),`station ${v}, offset ${offset}`)
  }
})
