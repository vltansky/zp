import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {buildInTurn,lifeTurn} from '../src/lifeShaders.ts'

const box=new T.BoxGeometry()

test('cars and people build one shader at a time, one mesh per variant',async()=>{
  const paint=new T.MeshStandardMaterial(),glass=new T.MeshPhysicalMaterial()
  const group=new T.Group()
  group.add(new T.Mesh(box,paint),new T.Mesh(box,paint),new T.InstancedMesh(box,paint,2),new T.Mesh(box,[paint,glass]))
  let flying=0,most=0
  const built:T.Object3D[]=[]
  await buildInTurn([group],async mesh=>{
    most=Math.max(most,++flying);built.push(mesh)
    await new Promise(resolve=>setTimeout(resolve,1))
    flying--
  },()=>Promise.resolve())
  assert.equal(most,1)
  assert.deepEqual(built,[group.children[0],group.children[2],group.children[3]])
})

test('a different mesh layout with the same material is another shader',async()=>{
  const paint=new T.MeshStandardMaterial({vertexColors:true}),group=new T.Group()
  const coloured=box.clone()
  coloured.setAttribute('color',new T.BufferAttribute(new Float32Array(coloured.attributes.position!.count*4),4))
  const tinted=new T.InstancedMesh(box,paint,1)
  tinted.setColorAt(0,new T.Color())
  group.add(new T.Mesh(box,paint),new T.Mesh(coloured,paint),new T.InstancedMesh(box,paint,1),tinted)
  let count=0
  await buildInTurn([group],async()=>{count++},()=>Promise.resolve())
  assert.equal(count,4)
})

test('one broken shader does not keep the rest of the traffic away',async()=>{
  const group=new T.Group();group.add(new T.Mesh(box,new T.MeshBasicMaterial()),new T.Mesh(box,new T.MeshBasicMaterial()))
  let count=0
  await buildInTurn([group],async()=>{if(!count++)throw new Error('no')},()=>Promise.resolve())
  assert.equal(count,2)
})

test('a quick phone builds the traffic before opening',async()=>{
  const turn=lifeTurn();let postponed=false
  void turn.postponed.then(()=>{postponed=true})
  turn.cityBuilt(3000)
  assert.equal(await turn.wait(),false)
  await Promise.resolve()
  assert.equal(postponed,false)
})

test('a slow phone opens first and builds the traffic afterwards',async()=>{
  const turn=lifeTurn();let late:boolean|undefined
  const waiting=turn.wait().then(value=>{late=value})
  turn.cityBuilt(30_000)
  await turn.postponed
  assert.equal(late,undefined)
  turn.opened()
  await waiting
  assert.equal(late,true)
})

test('a slow, stuck or failed traffic build does not delay joining the shared city',async()=>{
  const turn=lifeTurn();let joined=0
  // The build never calls the returned function here.
  turn.byOpening(()=>{joined++})
  turn.cityBuilt(30_000)
  await new Promise(resolve=>setTimeout(resolve))
  assert.equal(joined,0)
  turn.opened()
  await new Promise(resolve=>setTimeout(resolve))
  assert.equal(joined,1)
})

test('a quick phone joins with its traffic, and only once',async()=>{
  const turn=lifeTurn();let joined=0
  const join=turn.byOpening(()=>{joined++})
  turn.cityBuilt(3000)
  join()
  assert.equal(joined,1)
  turn.opened()
  await new Promise(resolve=>setTimeout(resolve))
  assert.equal(joined,1)
})

test('a shader the driver never finishes does not hold the others',{timeout:5000},async()=>{
  const group=new T.Group();group.add(new T.Mesh(box,new T.MeshBasicMaterial()),new T.Mesh(box,new T.MeshBasicMaterial()),new T.Mesh(box,new T.MeshBasicMaterial()))
  let count=0
  const unfinished=await buildInTurn([group],()=>{
    count++
    return count===1?new Promise(()=>{}):count===2?Promise.reject(new Error('no')):Promise.resolve()
  },()=>Promise.resolve(),20)
  assert.equal(count,3)
  assert.equal(unfinished,2)
})
