import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {nextTuning,validTuning,tuningCode,bodyOf,rimOf,tintOf,withoutVip} from '../src/tuning.ts'
import {applyTuning,loadTuning,tuningOf} from '../src/carTuning.ts'
import {readScore} from '../src/playerScore.ts'
import {paintCar,factoryPaint} from '../src/carPaint.ts'
import {coat} from '../src/carFinish.ts'
import {writeSave} from '../src/playerSave.ts'

const parked={x:-162,z:1293,drive:true,speed:0,side:0,model:0}
test('every finish unlocks exactly at the cumulative time boundary, including on the relay',()=>{
  for(const [code,at] of [[1,1800],[32,2700],[64,4500],[24,6300],[88,6300],[4,3600],[8,3600],[2,5400],[12,7200],[3,10800],[16,18000],[19,18000]]){
    assert.equal(nextTuning(at-1),at)
    assert.equal(validTuning(code,at-1),false)
    assert.equal(readScore([at-1,0,0,0,{tuning:code}]),undefined)
    assert.ok(readScore([at,0,0,0,{tuning:code}]))
  }
  assert.equal(nextTuning(18000),undefined)
  for(const code of [null,{},-1,1.2,20,28,31,60,92,128,256,'4',NaN])assert.equal(validTuning(code,1e7),false)
})

test('save codes round-trip without changing the original 24 finishes',()=>{
  for(let body=0;body<4;body++)for(let rim=0;rim<7;rim++)for(let tint=0;tint<4;tint++){
    const code=tuningCode(tint,rim,body)
    if(!body&&rim<6)assert.equal(code,rim*4+tint)
    assert.equal(validTuning(code,18000,true),true)
    assert.deepEqual([tintOf(code),rimOf(code),bodyOf(code)],[tint,rim,body])
    assert.equal(withoutVip(code),tuningCode(tint,rim===5?0:rim,body===3?0:body))
  }
})

test('restored trips add up, switching cars preserves each choice, locked edits never persist',()=>{
  const storage=new Map<string,string>()
  Object.assign(globalThis,{window:new EventTarget(),localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)}})
  writeSave('zp-stats',JSON.stringify([['a',3000,0,[],1],['b',600,0,[],1]]))
  for(const change of [{x:0,z:0},{drive:false},{side:3},{speed:1},{model:1}]){
    assert.equal(applyTuning(0,37,{...parked,...change}),false)
    assert.equal(storage.has('zp-tuning-2107'),false)
  }
  assert.ok(applyTuning(0,37,parked))
  assert.equal(loadTuning(0),37)
  assert.ok(!applyTuning(0,69,parked))
  assert.ok(applyTuning(0,5,parked))
  assert.ok(!applyTuning(0,6,parked))
  assert.equal(loadTuning(0),5)
  assert.equal(loadTuning(1),0)
  assert.ok(applyTuning(1,8,{...parked,model:1}))
  assert.equal(tuningOf(0),5)
  assert.equal(loadTuning(1),8)
  assert.equal(loadTuning(0,300),0)
  assert.equal(loadTuning(0),5)
  assert.ok(applyTuning(0,0,parked))
  assert.equal(loadTuning(0),0)
})

test('glass and rim finishes keep purchased geometry and cannot leak to another driver',()=>{
  const car=new T.Group(),glass=new T.MeshStandardMaterial(),metal=new T.MeshStandardMaterial()
  coat(glass,'glass')
  const wheel=new T.Mesh(new T.BoxGeometry(),metal),pane=new T.Mesh(new T.BoxGeometry(),glass)
  wheel.userData.rimSurface=true
  const purchased=wheel.geometry
  car.add(wheel,pane)
  paintCar(car,undefined,'',undefined,19)
  assert.notEqual(wheel.material,metal)
  assert.notEqual(pane.material,glass)
  assert.equal(factoryPaint(wheel.material),metal)
  const peer=car.clone()
  paintCar(peer)
  assert.equal((peer.children[0] as T.Mesh).material,metal)
  assert.equal((peer.children[1] as T.Mesh).material,glass)
  assert.notEqual(pane.material,glass)
  paintCar(car)
  assert.equal(wheel.geometry,purchased)
  assert.equal(pane.material,glass)
})

test('the cockpit follows a changed pane without clearing the glass on another car',async()=>{
  const {playerGlass}=await import('../src/driverSeat.ts')
  const car=new T.Group(),m=new T.MeshStandardMaterial()
  m.name='Glass'
  coat(m,'glass')
  const glass=new T.Mesh(new T.BoxGeometry(1,.3,.02).translate(0,1,0),m)
  glass.geometry.computeBoundingBox()
  car.add(glass)
  paintCar(car,undefined,'',undefined,1)
  const panes=playerGlass(car)
  const peer=car.clone()
  paintCar(peer,undefined,'',undefined,3)
  paintCar(car,undefined,'',undefined,3)
  assert.equal(panes[0],glass)
  glass.material.opacity=.03
  assert.notEqual((peer.children[0] as T.Mesh).material.opacity,.03)
  assert.notEqual(m.opacity,.03)
})

test('a VIP finish never bypasses tint time, expiry keeps the earned glass',async()=>{
  const {own}=await import('../src/roleBadge.ts')
  assert.equal(validTuning(20,99999),false)
  assert.equal(validTuning(20,0,true),true)
  assert.equal(validTuning(23,10799,true),false)
  own.badge='vip.'+(Date.now()+60000)+'.'+'a'.repeat(86)
  assert.ok(applyTuning(0,101,parked))
  assert.equal(tuningOf(0),101)
  const badge=own.badge
  own.badge=''
  assert.equal(tuningOf(0),5)
  assert.ok(!applyTuning(0,101,parked))
  own.badge=badge
  assert.ok(applyTuning(0,21,parked))
  assert.equal(tuningOf(0),21)
  own.badge=''
  assert.equal(tuningOf(0),1)
  assert.equal(applyTuning(0,20,parked),false)
})

test('an administrator has every finish, paint and time award without the hours',async()=>{
  const {own}=await import('../src/roleBadge.ts')
  const {activeSeconds}=await import('../src/playRewards.ts')
  const {timeAwards,badges}=await import('../src/playerBadges.ts')
  const {colours}=await import('../src/palette.ts')
  const {paintOpen}=await import('../src/paintLock.ts')
  const {ownScore}=await import('../src/scoreboard.ts')
  const pass=(role:string)=>role+'.'+(Date.now()+60000)+'.'+'a'.repeat(86)
  const hood=tuningCode(0,0,1),all=tuningCode(3,5,3)
  const time=(list:{id:string;earned:boolean}[])=>list.filter(b=>b.id.startsWith('time-')).every(b=>b.earned)
  own.badge=pass('vip')
  assert.ok(activeSeconds()<1e6)
  assert.ok(!time(badges({})))
  own.badge=pass('admin')
  assert.ok(validTuning(hood,activeSeconds(),true))
  assert.ok(applyTuning(0,all,parked))
  assert.equal(tuningOf(0),all)
  assert.ok(colours.every((_,i)=>paintOpen(i+1,activeSeconds())))
  assert.ok(time(timeAwards(activeSeconds())))
  assert.ok(time(badges({})))
  // The scoreboard still tells the real hours.
  assert.ok(Number.isFinite(activeSeconds()))
  assert.ok(ownScore()[0]<1e6)
  own.badge=''
})

test('a clock that runs fast never locks the finishes of a pass the site has just given',async()=>{
  const {own}=await import('../src/roleBadge.ts')
  const {hasVipFinishPass}=await import('../src/carTuning.ts')
  own.badge='vip.'+(Date.now()-600000)+'.'+'a'.repeat(86)
  assert.ok(hasVipFinishPass())
  own.badge=''
  assert.ok(!hasVipFinishPass())
})

test('a paint dropped for want of hours returns when the account brings them',async()=>{
  const {coatOf,rereadCoats}=await import('../src/carCoat.ts')
  const {coloursKey,colours}=await import('../src/palette.ts')
  const car={model:0},pearl=colours.findIndex(c=>c.id==='pearl')+1
  writeSave('zp-stats',JSON.stringify([['a',60,0,[],1]]))
  localStorage.setItem(coloursKey,JSON.stringify({'2107':'pearl'}))
  rereadCoats()
  assert.equal(coatOf(car),0)
  writeSave('zp-stats',JSON.stringify([['a',36000,0,[],1]]))
  rereadCoats()
  assert.equal(coatOf(car),pearl)
})
