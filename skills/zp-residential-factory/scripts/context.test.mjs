import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {renderContext} from './context.mjs'

function fixture(){
  const a={id:1,p:[[0,0],[1,0],[1,1]]},b={...a,id:2}
  const outer={id:3,p:[[-2,0],[-1,0],[-1,1]]}
  const full={...b,p:[[-1,0],[1,0],[1,1]]}
  const fuel={id:'fuel/4',kind:'fuel_canopy',p:b.p}
  const cell={buildings:[a,full],details:[fuel],walls:[a,b]}
  const cells=new Map([[0,cell],[1,{buildings:[outer],details:[],covers:[fuel],walls:[a]}]])
  const world={city:{buildings:[a,b]},cells}
  const scenery={buildings:[outer],outlines:[[2,full.p]],bounds:[0,0,10,10]}
  return {world,scenery,a,b,outer,full,cell,fuel}
}

test('render owners include restored and exterior rings and keep details separate',()=>{
  const {world,scenery,b,full,fuel}=fixture()
  const r=renderContext(world,scenery)
  assert.deepEqual(r.buildings.map(b=>b.layer),['city','restored','exterior'])
  assert.equal(r.buildings[1].p,full.p)
  assert.notEqual(b.p,full.p)
  assert.deepEqual(r.details,[fuel])
})

test('same ID parts survive but a repeated owner or incomplete output fails',()=>{
  const {world,scenery,a,cell}=fixture()
  const part={...a}
  world.city.buildings.push(part)
  assert.throws(()=>renderContext(world,scenery),/Incomplete/)
  cell.buildings.push(part)
  assert.equal(renderContext(world,scenery).buildings.filter(b=>b.id===1).length,2)
  cell.buildings.push(a)
  assert.throws(()=>renderContext(world,scenery),/Repeated/)
})

test('reject an unrecognised replacement even with the right ID',()=>{
  const {world,scenery,cell,full}=fixture()
  cell.buildings[1]={...full,p:[]}
  assert.throws(()=>renderContext(world,scenery),/Unknown/)
})
