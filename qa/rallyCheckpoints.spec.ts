import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import {joinTime,joinUntil,nearest,passes,reach,runTime} from '../src/rally/checkpoints.ts'
import {spots,type Spot} from '../src/rally/checkpointSpots.ts'
import type {Rally} from '../src/rally/plan.ts'
import {ask,park,setup,type Socket} from './rallyCity.ts'
import {surveyWorld} from './surveyWorld.ts'

const at=(s:Socket,[x,z,y]:Spot,more={})=>s.say({type:'pose',seq:++s.seq,x,y,z,yaw:0,model:0,jump:false,...more})
type City=ReturnType<typeof setup>
// Jumps next to each checkpoint and drives through it.
function collect(c:City,s:Socket,list:readonly Spot[]){
  for(const [x,z,y] of list){
    at(s,[x-12,z,y],{jump:true})
    c.run(100)
    for(const dx of [-8,-4,0,4]){at(s,[x+dx,z,y]);c.run(200)}
  }
}

test('every checkpoint stands on an open road that a car reaches, far from the others',()=>{
  const p=new Player(surveyWorld.world),{world}=surveyWorld
  assert.ok(spots.length>500,`${spots.length} checkpoints`)
  for(const [i,[x,z,y]] of spots.entries()){
    assert.ok(p.free(x,z,true,0)&&p.free(x,z,true,Math.PI/2)&&p.free(x,z),`${i}: ${x},${z} is blocked`)
    const ground=world.ground(x,z,undefined,true)
    assert.ok(Math.abs(ground-y)<.6,`${i}: ${x},${z} is at ${ground}, not ${y}`)
    for(const [a,b] of spots.slice(0,i))assert.ok(Math.hypot(a-x,b-z)>395,`${i} is next to ${a},${b}`)
  }
})

test('a checkpoint is taken by driving through it, not by flying above or jumping past',()=>{
  const spot:Spot=[10,0,5],a={x:0,y:5,z:0},b={x:20,y:5,z:0}
  assert.ok(passes(a,b,spot))
  assert.ok(!passes({...a,z:reach+1},{...b,z:reach+1},spot))
  assert.ok(!passes({...a,y:12},{...b,y:12},spot),'on a bridge above')
  assert.ok(!passes({...a,x:-60},{...b,x:60},spot),'a lag is not a path')
  assert.deepEqual(nearest([[0,0,0],[5,0,0]],i=>i===1,6,0),[0,0,0])
  assert.equal(nearest([[0,0,0]],()=>true,6,0),undefined)
})

test('anyone starts it anywhere, and each checkpoint counts for one player',t=>{
  const c=setup(t),a=c.join(),b=c.join(),other=c.join()
  ask(a,'start','checkpoints')
  assert.equal(a.last('rally'),undefined,'no position yet')
  park(a,0,0,{model:-1})
  ask(a,'start','checkpoints')
  const r=other.last('rally') as Rally
  assert.deepEqual([r.kind,r.by,r.ends-r.starts],['checkpoints',a.name,runTime])
  ask(b,'join','checkpoints')
  c.run(joinTime+100)
  collect(c,a,spots.slice(0,3))
  collect(c,b,spots.slice(0,5))
  c.run(600)
  const p=b.last('rally-progress')!
  assert.deepEqual([p.mine,p.rank,p.lead],[2,2,[a.name,3]],'the first three were gone')
  assert.deepEqual(b.got.flatMap(e=>e.type==='rally-progress'?e.taken??[]:[]),[0,1,2,3,4],'every taken checkpoint is told once')
  assert.equal(other.count('rally-progress'),0)
  // Someone who joins late sees what is gone.
  ask(other,'join','checkpoints')
  assert.deepEqual([other.last('rally')!.taken!.length,other.last('rally')!.rank],[5,undefined])
  collect(c,b,[spots[5]])
  c.run(600)
  assert.deepEqual([a,b,other].map(s=>s.last('rally-progress')!.rank),[1,1,undefined],'an equal score shares the place')
  // A reconnect keeps the score.
  b.gone()
  const back=c.join('&rally=1&resume='+b.welcome.resume)
  assert.deepEqual([back.welcome.rallyState!.mine,back.welcome.rallyState!.taken!.length],[3,6])
})

test('a car that passes through others takes nothing',t=>{
  const c=setup(t),a=c.join(),[x,z,y]=spots[0]
  park(a,0,0)
  ask(a,'start','checkpoints')
  c.run(joinTime+100)
  const move=(dx:number,more={})=>{at(a,[x+dx,z,y],more);c.run(300)}
  move(-12,{jump:true})
  for(const dx of [-4,0,12])move(dx,{ghost:true})
  c.run(600)
  assert.equal(a.last('rally-progress')?.mine??0,0)
  for(const dx of [12,4,0])move(dx)
  c.run(600)
  assert.equal(a.last('rally-progress')!.mine,1)
})

test('the door closes a minute before the end, and the top three are named',t=>{
  const c=setup(t),a=c.join(),b=c.join(),late=c.join()
  park(a,0,0);ask(a,'start','checkpoints');ask(b,'join','checkpoints')
  c.run(joinTime+runTime-joinUntil+100)
  ask(late,'join','checkpoints')
  assert.equal(late.last('rally')!.place,undefined)
  collect(c,b,spots.slice(0,2));collect(c,a,[spots[2]])
  c.run(joinUntil)
  const end=late.last('rally') as Rally
  assert.deepEqual([end.mine,end.rank,end.taken],[undefined,undefined,undefined])
  assert.deepEqual(end.top,[[b.name,2],[a.name,1]])
  assert.deepEqual([a.last('rally')!.mine,a.last('rally')!.rank],[1,2])
})

test('a full city plays at once without a storm of messages',t=>{
  const c=setup(t),all=Array.from({length:60},()=>c.join())
  park(all[0],0,0)
  ask(all[0],'start','checkpoints')
  for(const s of all.slice(1))ask(s,'join','checkpoints')
  c.run(1000)
  assert.ok(all.every(s=>s.last('rally')!.people===60&&s.count('rally')<=4),`${Math.max(...all.map(s=>s.count('rally')))} messages`)
  assert.deepEqual(all.map(s=>s.last('rally')!.place),all.map((_,i)=>i))
  c.run(joinTime)
  for(const i of [3,2,1,0])collect(c,all[i],spots.slice(i*5,i*5+1+i))
  c.run(runTime)
  const end=all[59].last('rally') as Rally
  assert.deepEqual(end.top,[[all[3].name,4],[all[2].name,3],[all[1].name,2]])
  assert.ok(all.every(s=>!s.closed&&JSON.stringify(s.last('rally')).length<1024))
})
