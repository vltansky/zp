import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,isDrive,key,nearest,size} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {FootTraffic,pedestrianLimit} from '../src/footTraffic.ts'
import {curbTrade} from '../src/curbPlan.ts'
import {nearStem} from '../src/stemClearance.ts'
import {givers,giverPosts,waiting} from '../src/games/givers.ts'
import {missions} from '../src/games/missions.ts'
import {before} from '../src/games/progress.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))

test('everybody who talks in the campaign stands in the street with their own tasks',()=>{
  for(const g of givers)assert.deepEqual([...g.tasks].sort(),missions.filter(m=>m.who===g.who).map(m=>m.id).sort(),g.who)
  assert.equal(givers.flatMap(g=>g.tasks).length,missions.length)
  assert.equal(givers.filter(g=>g.host).length,1)
})
test('a newcomer finds one task of every kind, and those with nothing to offer wait',()=>{
  const none=()=>0
  assert.deepEqual(givers.filter(g=>waiting(g,none)).map(g=>g.who),['Оленка','Сержантка Ірина','Тітка Люба','Сусід Вітя','Баба Галя','Дядько Микола','Диспетчерка Світлана'])
  const kinds=missions.filter(m=>!before(m.id)).map(m=>m.kind)
  assert.equal(new Set(kinds).size,kinds.length);assert.equal(kinds.length,new Set(missions.map(m=>m.kind)).size)
  assert.ok(!givers.some(g=>waiting(g,()=>1)))
  const mykola=givers.find(g=>g.who==='Дядько Микола')!
  assert.ok(waiting(mykola,id=>id==='port-1'?1:0))
})
test('they stand on free ground beside a road, off the footpath and clear of trees and stalls',()=>{
  const p=new Player(world)
  for(const {who,p:[x,z]} of givers){
    assert.ok(!world.wall(x,z,.5)&&!world.wet(x,z)&&!nearStem(world,x,z,.5)&&p.free(x,z,false,0),who+' is walled in')
    const c=world.near(x,z),roads=c.edges.filter(e=>isDrive(e.r)).map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2)
    assert.ok(Math.min(...roads)>.8,who+' stands on the road');assert.ok(Math.min(...roads)<13,who+' is far from any road')
    // From the nearest lane, with the window down.
    if(who!=='Баба Галя')assert.ok(Math.min(...roads)<6,who+' cannot be heard from a car')
    assert.ok(!c.parked.some(q=>Math.hypot(q.x-x,q.z-z)<2.6),who+' stands in a parked car')
    assert.ok(![...c.details.map(d=>d.p[0]),...c.items.map(i=>i.p)].some(q=>distance(q,[x,z])<1.2),who+' stands in a fitting')
    assert.ok(!curbTrade(world,c).posts.some(q=>Math.hypot(q.x-x,q.z-z)<1.2),who+' crowds a seller')
    assert.ok(giverPosts(world.cells.get(key(Math.floor(x/size),Math.floor(z/size)))!).some(q=>q.x===x&&q.z===z))
  }
})
test('the person is there on arrival and when the player drives up through a full street',()=>{
  for(const g of givers){
    const [x,z]=g.p,foot=new FootTraffic(world)
    foot.reset({x:x+20,z,drive:false,yaw:0})
    assert.equal(foot.people.filter(w=>w.seed===g.seed).length,1,g.who+' is missing on arrival')
    const away=new FootTraffic(world),o={x:x+260,z,drive:true,yaw:-Math.PI/2}
    away.reset(o)
    for(let i=0;i<30*18&&o.x>x+20;i++){o.x-=14/30;away.frame(o,1/30)}
    assert.equal(away.people.filter(w=>w.seed===g.seed).length,1,g.who+' is missing after a drive')
    assert.ok(away.people.length<=pedestrianLimit)
    const w=away.people.find(w=>w.seed===g.seed)!
    assert.ok(Math.hypot(w.x-x,w.z-z)<.01)
  }
})
