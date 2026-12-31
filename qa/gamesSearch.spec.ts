import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,isDrive,nearest} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {givers} from '../src/games/givers.ts'
import {missions} from '../src/games/missions.ts'
import {Search,grounds,period} from '../src/games/search.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world,g=grounds[0],dt=1/30

// Someone who hears only roughly where the ring comes from: up to 40° off.
function walk(game:Search,speed:number,error=.7){
  let [x,z]=g.start,yaw=0,n=0,event:ReturnType<Search['frame']>
  while(event!=='done'&&event!=='dead'&&n<20000){
    event=game.frame(dt,x,z,true)
    if(event==='ring'||event==='found')yaw=Math.atan2(game.target[1]-z,game.target[0]-x)+(game.found?0:error*Math.sin(n*1.7))
    // The first ring says where to go. Nobody runs before it.
    if(n++>period/dt){x+=Math.cos(yaw)*speed*dt;z+=Math.sin(yaw)*speed*dt}
  }
  return {event,met:game.result().met}
}

test('a player who follows the ringing earns three stars at every spot, and a walker finishes too',()=>{
  for(let i=0;i<g.spots.length;i++){
    const pick=(i+.5)/g.spots.length
    assert.deepEqual(new Search(g,pick).spot,g.spots[i])
    assert.deepEqual(walk(new Search(g,pick),3.5),{event:'done',met:[true,true,true]},'spot '+i)
    assert.equal(walk(new Search(g,pick),1.7).event,'done')
  }
})
test('the hint compares two rings, stays silent in a car, and the battery runs out',()=>{
  const game=new Search(g,0),[x,z]=game.spot
  const ring=(d:number)=>{for(let i=0;i<200;i++)if(game.frame(dt,x+d,z,true)==='ring')return;assert.fail('no ring')}
  ring(40);assert.equal(game.trend,undefined)
  ring(35);assert.equal(game.trend,'closer')
  ring(35.3);assert.equal(game.trend,'same');assert.equal(game.slips,0)
  ring(38);assert.equal(game.trend,'farther');assert.equal(game.slips,1)
  for(let i=0;i<200;i++)assert.equal(game.frame(dt,x+38,z,false),undefined)
  assert.equal(game.frame(g.limit,x+38,z,true),'dead')
  assert.deepEqual(game.result().met,[false,false,false])
})
test('every spot lies in the open and is reached from the owner without stepping on a road',()=>{
  const p=new Player(world),[X,Z]=g.start.map(Math.round)
  const road=(x:number,z:number)=>Math.min(99,...world.near(x,z).edges.filter(e=>isDrive(e.r)).map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2))
  const seen=new Set([X+','+Z]),queue=[[X,Z]]
  for(const [x,z] of queue)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const u=x+a,v=z+b,id=u+','+v
    if(seen.has(id)||Math.hypot(u-X,v-Z)>100||road(u,v)<.6||world.wet(u,v)||!p.free(u,v,false,0))continue
    seen.add(id);queue.push([u,v])
  }
  for(const s of g.spots){
    assert.ok(seen.has(s.join(',')),s+' cannot be reached')
    const far=distance(s,g.owner)
    assert.ok(far>40&&far<95,s+' is '+Math.round(far)+' m away')
    // Several steps from any wall: the phone can be picked up from every side.
    assert.ok(!world.wall(...s,1.5)&&road(...s)>3,s+' is hidden')
  }
  assert.deepEqual(givers.find(o=>o.tasks.includes(missions.find(m=>m.kind==='search')!.id))!.p,g.owner)
})
