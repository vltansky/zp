import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,inside} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {atWorks,chimneyIds,chimneys,coolers,furnaces,workBarriers,workHalls,workTops} from '../src/works/plan.ts'
import {advance,along,consist,gate,hidden,inbound,laid,mouths,outbound,places,plinth,railClear,runRound,stand,turnBack,type Phase} from '../src/childRail/plan.ts'
import {otaman,guard,byOtaman,isCossack,rite} from '../src/cossackRite.ts'
import {oval} from '../src/khortytsia/cossacks.ts'
import {cafeCake} from '../src/cafeCake.ts'
import type {CafeSeat} from '../src/cafeSeats.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const landmark=buildLandmarkObstacles(w.city)
const byId=new Map(w.city.buildings.map(b=>[b.id,b]))

test('the steelworks draws mapped buildings only and keeps them solid',()=>{
  for(const id of [...workHalls.keys(),...coolers.map(c=>c[0])])assert.ok(byId.has(id),`no building ${id}`)
  assert.equal(new Set(workTops.map(t=>t[0])).size,workTops.length)
  for(const [id,x,z] of coolers)assert.ok(inside(x,z,byId.get(id)!.p),`cooler ${id}`)
  for(const id of chimneyIds)assert.ok(atWorks(id))
  for(const {a} of workBarriers)assert.ok(landmark(...a,.32),String(a))
  // The four furnaces stand in one row, evenly spaced.
  const gaps=furnaces.slice(1).map((f,i)=>distance(f,furnaces[i]))
  assert.ok(Math.max(...gaps)-Math.min(...gaps)<4)
})
test('no chimney or furnace of the works stands on a street',()=>{
  const roads=w.city.roads.filter(r=>!/rail|foot|path|steps|service|track/.test(r.type))
  const off=(x:number,z:number)=>roads.reduce((least,r)=>{
    for(let i=1;i<r.p.length;i++){
      const [a,b]=[r.p[i-1],r.p[i]],dx=b[0]-a[0],dz=b[1]-a[1]
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
      least=Math.min(least,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))
    }
    return least
  },Infinity)
  for(const [x,z] of chimneys)assert.ok(off(x,z)>5,`chimney ${x},${z}: ${off(x,z)}`)
  for(const [x,z] of furnaces)assert.ok(off(x,z)>14,`furnace ${x},${z}: ${off(x,z)}`)
})

test('the children\'s train makes its whole round without jumps',()=>{
  const c=consist(),seen=new Set<Phase>(),dt=.1
  let last=places(c),phase=c.phase,t=0
  for(;t<4000;t+=dt){
    advance(c,dt);seen.add(c.phase)
    const now=places(c)
    const swap=phase!==c.phase&&(phase==='gone'||c.phase==='gone')
    if(!swap){
      const move=distance(along(...last.engine),along(...now.engine))
      assert.ok(move<1.2,`${phase} to ${c.phase}: engine ${move}`)
      if(phase===c.phase)for(let i=0;i<4;i++){
        const m=distance(along(...last.carriages[i]),along(...now.carriages[i]))
        assert.ok(m<.6,`${phase} to ${c.phase}: carriage ${m}`)
      }
    }
    last=now
    if(phase==='join'&&c.phase==='boarding')break
    phase=c.phase
  }
  assert.ok(t<3999,'comes back')
  assert.equal(seen.size,8)
  // Middle of the standing carriages is where the platform is.
  const [a,b]=[last.carriages[0][1],last.carriages[3][1]]
  assert.ok(Math.abs((a+b)/2-stand)<.1)
})
test('the train stops for whoever stands on the track',()=>{
  const c=consist()
  while(c.phase!=='out')advance(c,.1)
  for(let i=0;i<200;i++)advance(c,.1)
  assert.ok(c.speed>3)
  for(let i=0;i<60;i++)advance(c,.1,1)
  assert.equal(c.speed,0)
})
test('the train turns back only where nobody sees it',()=>{
  const [x,z]=along(inbound,inbound.length-60),at=turnBack(5265,6600,440)
  assert.ok(distance(along(inbound,at),[5265,6600])>440)
  assert.ok(turnBack(x,z,440)>0)
})
test('the narrow track is free of walls, trees and foreign obstacles',()=>{
  for(const [track,from,to] of laid.slice(0,4))for(let s=from+2;s<to-2;s+=3){
    const p=along(track,s)
    if(p[1]>7200)break
    if(track===outbound&&s>mouths[0]-2&&s<mouths[1]+2)continue
    assert.ok(railClear(...p),`trees at ${p}`)
    assert.ok(!w.city.buildings.some(b=>Math.abs(b.p[0][0]-p[0])<150&&Math.abs(b.p[0][1]-p[1])<150&&inside(...p,b.p)),`building at ${p}`)
  }
  assert.ok(hidden((mouths[0]+mouths[1])/2))
  assert.ok(!landmark(...gate.p,.32),'the gate is open')
  assert.ok(landmark(...plinth.p,.32),'the engine on the plinth is solid')
  assert.ok(runRound.length>100)
})

test('the troupe stands in the yard and the rider keeps to the sand',()=>{
  for(const p of [otaman,guard])assert.ok(landmark(...p,.32))
  for(let s=0;s<300;s+=4){const p=oval(s);assert.ok(!landmark(...p,.5)&&!w.wall(...p,.5,undefined,true,w.height(...p)),String(p))}
  assert.ok(byOtaman({x:otaman[0]+2,z:otaman[1],drive:false}))
  assert.ok(!byOtaman({x:otaman[0]+2,z:otaman[1],drive:true}))
  const before=isCossack()
  assert.equal(rite(),!before);assert.equal(rite(),before)
})

test('«Іній» comes with coffee, shrinks bite by bite and never with beer',()=>{
  const cake=cafeCake(),seat={drink:'coffee',outward:[1,0],cup:[.3,.8,.2],table:[0,0]} as unknown as CafeSeat
  cake.serve({...seat,drink:'beer'});assert.equal(cake.group.visible,false)
  cake.serve(seat);assert.equal(cake.group.visible,true)
  const full=cake.left
  for(let i=0;i<full+2;i++)cake.bite()
  assert.equal(cake.left,0);assert.equal(cake.group.visible,true)
  cake.serve(seat);assert.equal(cake.left,full)
  cake.clear();assert.equal(cake.group.visible,false)
  cake.dispose()
})

test('moving scenery rests while the camera is far away',async()=>{
  const {addMover,moveScenery,stage}=await import('../src/movers.ts'),{Group}=await import('three')
  const root=new Group();let frames=0
  addMover({root,at:[0,0],reach:100,frame:()=>{frames++}})
  assert.equal(root.parent,stage)
  const run=(x:number)=>moveScenery(.1,0,{x:0,z:0},12,{x,z:0})
  run(500);assert.equal(frames,0);assert.equal(root.visible,false)
  run(50);assert.equal(frames,1);assert.equal(root.visible,true)
})
