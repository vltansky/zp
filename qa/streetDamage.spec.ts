import test from 'node:test'
import assert from 'node:assert/strict'
import {damageKey,mode,reach,readStrike,repairs, type Strike} from '../src/streetDamage.ts'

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
import {givesWay} from '../src/barrierStyle.ts'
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

test('a restarted relay mends the street out of sight, the same room keeps it',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const near:Strike={...hit,x:20,z:0},far:Strike={...hit,x:200,z:0},player={x:0,z:0} as Parameters<DamageScene['frame']>[0]
  const keys=(s:DamageScene)=>s.snapshot().map(damageKey).sort()
  const fresh=()=>{
    const s=new DamageScene(()=>{})
    s.apply(near,true)
    s.apply(far,true)
    return s
  }
  const same=fresh()
  same.sync([near,far])
  now+=60000
  same.frame(player)
  assert.deepEqual(keys(same),[near,far].map(damageKey).sort())

  const restarted=fresh()
  restarted.sync([])
  restarted.frame(player)
  assert.deepEqual(keys(restarted),[damageKey(near)],'the far one is mended unseen, the near one waits')
  // Broken again before it was mended: the new blow is the relay's own.
  restarted.apply({...near,power:9.8})
  now+=60000
  restarted.frame(player)
  assert.deepEqual(keys(restarted),[damageKey(near)])

  const waiting=fresh()
  waiting.sync([])
  now+=20000
  waiting.frame({...player,x:19} as typeof player)
  assert.deepEqual(keys(waiting),[damageKey(near)],'never beside the player')
  waiting.frame(player)
  assert.deepEqual(keys(waiting),[])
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
  const peer={last:Date.now(),damage:2,frames:[],moves:[],hits:[],seq:0}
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
  room.ticks=2000/City.tick-1
  room.flush()
  assert.equal(room.damage.size,1)
  move(130,3)
  room.ticks=2000/City.tick-1
  room.flush()
  assert.equal(events.at(-1)?.type,'repair')
  assert.equal(room.damage.size,0)
})

test('a falling lamp reaches just the first breakable object and keeps the shelter solid',()=>{
  const damage=new DamageScene(()=>{}),group=new T.Group(),events:Strike[]=[]
  const item=(kind:Strike['kind'],x:number,z:number):Prop=>({kind,x,z,y:0,parts:[]})
  const lamp=item('lamp',0,0),stop=item('shelter',.3,-4),bin=item('bin',0,-6)
  pageProps.set(group,[lamp,bin,item('table',4,-2),stop,item('window',0,2)])
  damage.publish=event=>events.push(event)
  damage.mount(group)
  assert.equal(damage.strike(lamp,24,0,-1),true)
  assert.deepEqual(events.map(e=>e.kind),['lamp','shelter'])
  assert.equal(events[1].via,damageKey(lamp))
  assert.equal(events[1].power,24*.57)
  const observer=new DamageScene(()=>{})
  observer.mount(group)
  for(const event of events)observer.apply(event,true)
  assert.equal(stop.down,false)
  assert.deepEqual(observer.snapshot(),events)
  assert.equal(bin.down,undefined)
})

test('server limits a chain to one nearby, weaker hit from its own driver',async()=>{
  const {City}=await import('../relay/city.js')
  const room=new City(null,{CHAT:'off'})
  function join(name:string,damage:number){
    const received:Strike[]=[]
    const socket={send(raw:string){received.push(JSON.parse(raw))}}
    room.peers.set(socket,{name,last:Date.now(),damage,frames:[],moves:[],hits:[],seq:0})
    const send=(event:unknown)=>room.receive(socket,JSON.stringify(event))
    for(const seq of [1,2])send({type:'pose',x:seq*2,z:0,y:0,yaw:0,model:1,seq,jump:false})
    return {received,send}
  }
  const a=join('a',2),b=join('b',2),legacy=join('old',1)
  const root:Strike={...hit,kind:'lamp',angle:0,power:22,x:4,z:0}
  const child:Strike={...root,kind:'window',z:-4,via:damageKey(root),power:22*.57}
  a.send(root)
  b.send(child)
  a.send({...child,x:42})
  a.send({...child,power:18})
  a.send({...child,z:3})
  assert.equal(room.damage.size,1)
  a.send(child)
  a.send({...child,z:-6})
  assert.equal(room.damage.size,2)
  assert.deepEqual(legacy.received,[root])
  assert.deepEqual(b.received.at(-1),child)
  const state=room.damage.get(damageKey(child))
  state.start-=301000
  room.ticks=2000/City.tick-1;room.flush()
  assert.equal(state.hit.work,undefined)
  for(const peer of room.peers.values())peer.pose.x=150
  room.ticks=2000/City.tick-1;room.flush()
  assert.equal(state.hit.work,'up')
  for(const peer of room.peers.values())peer.pose.x=4
  a.send({...child,work:'folded',via:undefined})
  assert.equal(room.damage.get(damageKey(child)).hit.work,'folded')
  assert.equal(room.damage.get(damageKey(child)).start,state.start)
})

test('facade effects and obstacles survive reloading without a second animation',()=>{
  const damage=new DamageScene(()=>{}),group=new T.Group()
  damage.scene=new T.Scene()
  const bay:Prop={kind:'window',x:12,z:6,y:1,front:{angle:0,width:2,height:2},parts:[]}
  pageProps.set(group,[bay])
  const leave=damage.mount(group)
  assert.equal(damage.surfaceAt(11.7,6.8,1),bay)
  assert.equal(damage.surfaceAt(14,6.8,1),undefined)
  assert.equal(damage.strike(bay,5,0,-1),false)
  assert.equal(mode('window',5),'bend')
  assert.equal(damage.strike(bay,13,0,-1),false)
  assert.equal(damage.scene.children.length,1)
  leave()
  assert.equal(damage.scene.children.length,0)
  damage.mount(group)
  assert.equal(damage.scene.children.length,1)
  damage.reset()
  assert.equal(damage.scene.children.length,0)
})

test('hard impacts release only loose objects and reset all instance transforms',()=>{
  const loose=new Set(['billboard','stall','table','signal'])
  for(const kind of ['billboard','stall','table','signal','shelter','kiosk','branch','gate','window'] as const){
    const p:Prop={x:0,y:0,z:0,kind,parts:[]},mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1)
    const original=new T.Matrix4().makeTranslation(0,3,1)
    mesh.setMatrixAt(0,original)
    bind(p,mesh,0,false)
    const group=new T.Group(),scene=new DamageScene(()=>{})
    pageProps.set(group,[p])
    scene.mount(group)
    assert.ok(scene.apply({...hit,x:0,z:0,kind,power:24},true))
    assert.equal(p.down,loose.has(kind),kind)
    const matrix=new T.Matrix4()
    mesh.getMatrixAt(0,matrix)
    assert.ok(matrix.elements.every(Number.isFinite))
    scene.reset()
    mesh.getMatrixAt(0,matrix)
    assert.ok(matrix.equals(original))
    assert.equal(p.down,false)
  }
})

test('a falling signal reaches nearby props up to 6 m',()=>{
  assert.equal(mode('signal',15),'fall')
  assert.equal(reach({...hit,kind:'signal',power:15}),6)
  assert.equal(mode('tree',15),'fall')
  assert.equal(reach({...hit,kind:'tree',power:15}),4)
})

test('a low lawn fence gives way, tall ones and iron bars hold',()=>{
  const fence=(more:Partial<MapDetail>)=>givesWay({id:'f',kind:'fence',p:[[0,0],[8,0]],...more})
  for(const fenceType of ['garden','arched_railing','pipe_railing']){
    assert.ok(fence({fenceType,height:.5}),fenceType)
    assert.ok(!fence({fenceType,height:1.87}),fenceType)
    assert.ok(!fence({fenceType,height:.5,plinth:1}),fenceType)
  }
  assert.ok(fence({fenceType:'chain_link',height:1.7})&&fence({fenceType:'hedge',height:.8}))
  assert.ok(!fence({fenceType:'metal_bars',height:1.6})&&!fence({material:'brick',height:.6})&&!fence({}))
})
