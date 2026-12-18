import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {porches} from '../src/entrances.ts'

// Bundle the actual worker geometry. Material images never load in Node.
const result=await build({stdin:{contents:`
  export {Face,batches} from './src/masonry.ts'
  export {porch} from './src/terrace.ts'
  export {foundation} from './src/foundation.ts'`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'esm',platform:'node',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {Face,batches,porch,foundation}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))

function vertices(batch:{positions:number[]}){
  const p=batch.positions
  return Array.from({length:p.length/3},(_,i)=>p.slice(i*3,i*3+3))
}

function portal(edge:number,i:number){
  const span=edge===1?22.81:36.33,door=porches(edge,span)[i],mesh=batches()
  porch(new Face([0,0],[span,0],mesh),0,door,()=>-door.rise,56)
  return mesh
}

test('all three porch globes wrap around their single light at grazing angles',()=>{
  for(const mesh of [portal(0,0),portal(0,1),portal(1,0)]){
    assert.equal(mesh.plain.porches.length,1)
    const {x,y,z}=mesh.plain.porches[0]
    const equator=vertices(mesh.plain).filter(([u,h,d])=>Math.abs(h-y)<.001&&Math.abs(Math.hypot(u-x,d-z)-.132)<.002)
    assert.ok(equator.some(([, ,d])=>d>z+.125))
    assert.ok(equator.some(([, ,d])=>d<z-.125))
  }
})

test('notices turn out from the wall and printed matter stays above the paper',()=>{
  const mesh=portal(0,0)
  const notices=vertices(mesh.plain).filter(([u,h])=>u<-.8&&h>1.5&&h<2.1)
  assert.ok(notices.some(([, ,d])=>d>.22))
  const ink=vertices(mesh.sign).filter(([u])=>u<-.8)
  assert.ok(ink.length>16&&ink.every(([, ,d])=>d>.2))
  assert.deepEqual(mesh.plain.positions,portal(0,0).plain.positions)
})

test('surviving coping has a flat bearing surface clear of both long-wing thresholds',()=>{
  const mesh=batches(),span=36.33
  foundation(new Face([0,0],[span,0],mesh),0,false)
  const stone=vertices(mesh.paint).filter(([,h,d])=>d>.1&&h>.3&&h<.6)
  const crown=stone.filter(([,h])=>h>.48)
  assert.ok(crown.length>50)
  assert.ok(Math.max(...crown.map(([,h])=>h))-Math.min(...crown.map(([,h])=>h))<.04)
  assert.ok(stone.length>80)
  for(const entry of porches(0,span))assert.ok(stone.every(([x])=>Math.abs(x-entry.center*span)>1.48))
  assert.ok(stone.every(v=>v.every(Number.isFinite)))
})
