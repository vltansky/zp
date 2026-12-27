import test from 'node:test'
import assert from 'node:assert/strict'
import {damageKey,mode,readStrike,repairs, type Strike} from '../src/streetDamage.ts'

const hit:Strike={type:'strike',kind:'sign',x:12,z:6,angle:0,power:10}
test('normal momentum separates wobble, bend, fall and launch',()=>{
  assert.deepEqual([1.4,4.2,9.7,22].map(v=>mode('sign',v)),['shake','bend','fall','fly'])
  assert.equal(mode('lamp',10),'shake')
  assert.equal(mode('bin',10),'fly')
  assert.notEqual(damageKey(hit),damageKey({...hit,kind:'bin'}))
})
test('untrusted events cannot select arbitrary types or a permanent lifetime',()=>{
  for(const bad of [{kind:'constructor'},{kind:'wall'},{power:Infinity},{x:NaN},{angle:9},{power:-2}])
    assert.equal(readStrike({...hit,...bad}),undefined)
  assert.deepEqual(readStrike({...hit,until:Infinity}),hit)
})
test('repair only after timeout and outside sight',()=>{
  assert.equal(repairs(hit,179999,[]),false)
  assert.equal(repairs(hit,180001,[hit]),false)
  assert.equal(repairs(hit,180001,[{x:500,z:20}]),true)
})

import * as T from 'three'
import {DamageScene} from '../src/damageScene.ts'
import {bind,owners,pageProps,type Prop} from '../src/damageParts.ts'
import {panelAt} from '../src/damagePanels.ts'
import {blockAt} from '../src/blockContact.ts'
import {key} from '../src/geography.ts'
import {coalesceInstanced} from '../src/coalesceInstanced.ts'
import type {MapDetail} from '../src/mapDetail.ts'
import type {Blocker} from '../src/streetBatch.ts'

test('one impact frees every probe, survives re-streaming and restores the original instance',()=>{
  const scene=new DamageScene(()=>{})
  const block:Blocker=[12,6,.085],pages=new Map([[key(0,0),{blocks:[block]}]])
  const p:Prop={kind:'sign',x:12,z:6,y:0,parts:[]}
  const group=new T.Group(),geo=new T.BoxGeometry(),material=new T.MeshBasicMaterial()
  const mesh=new T.InstancedMesh(geo,material,1),other=new T.InstancedMesh(geo,material,1)
  const original=new T.Matrix4().makeTranslation(12,1,6)
  mesh.setMatrixAt(0,original)
  group.add(other,mesh)
  bind(p,mesh,0,false)
  coalesceInstanced(group)
  owners.set(block,p)
  pageProps.set(group,[p])
  const leave=scene.mount(group)
  assert.equal(blockAt(pages,12,6,1),block)
  scene.apply(hit,true)
  assert.equal(blockAt(pages,12,6,1),undefined)
  const read=(i:number)=>{
    const m=new T.Matrix4()
    ;(group.children[0] as T.InstancedMesh).getMatrixAt(i,m)
    return m
  }
  assert.ok(read(0).equals(new T.Matrix4()))
  assert.ok(!read(1).equals(original))
  leave()
  const next=new T.Group(),loaded={...p,parts:[],down:false}
  pageProps.set(next,[loaded])
  scene.mount(next)()
  assert.equal(loaded.down,true)
  scene.mount(group)
  scene.repair(damageKey(hit))
  assert.ok(read(1).equals(original))
  assert.equal(blockAt(pages,12,6,1),block)
})

test('the opening in a mesh fence stops at the neighbouring panel',()=>{
  const record:MapDetail={id:'test',kind:'fence',p:[[0,0],[5,0]]}
  const scene=new DamageScene(()=>{}),group=new T.Group()
  const panels:Prop[]=[0,1].map(i=>({kind:'fence',x:1.25+i*2.5,y:0,z:0,parts:[],panel:{record,i,n:2}}))
  pageProps.set(group,panels)
  const leave=scene.mount(group)
  scene.strike(panels[0],14,0,-1)
  assert.equal(panelAt(record,1,0,.93),null)
  assert.equal(panelAt(record,2,0,.93),panels[1])
  leave()
  assert.equal(panelAt(record,1,0,.93),undefined)
})

test('room repairs wait for observers and never depend on the traffic host',async()=>{
  const {City}=await import('../relay/city.js')
  const room=new City(null,{CHAT:'off'})
  const events:{type:string}[]=[]
  const socket={send(raw:string){events.push(JSON.parse(raw))}}
  const peer={last:Date.now(),damage:true,frames:[],moves:[],hits:[],seq:0}
  room.peers.set(socket,peer)
  const move=(x:number,seq:number)=>room.receive(socket,JSON.stringify({type:'pose',x,z:6,y:0,yaw:0,model:0,seq,jump:false}))
  move(10,1)
  room.receive(socket,JSON.stringify({...hit,power:65}))
  assert.equal(events.at(-1)?.type,'repair')
  assert.equal(room.damage.size,0)
  move(11,2)
  room.receive(socket,JSON.stringify(hit))
  assert.equal(events.at(-1)?.type,'strike')
  room.damage.get(damageKey(hit)).start-=181000
  room.ticks=19
  room.flush()
  assert.equal(room.damage.size,1)
  move(130,3)
  room.ticks=39
  room.flush()
  assert.equal(events.at(-1)?.type,'repair')
  assert.equal(room.damage.size,0)
})
