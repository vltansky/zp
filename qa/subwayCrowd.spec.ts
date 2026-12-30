import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,nearest} from '../src/geography.ts'
import {FootTraffic,pedestrianLimit} from '../src/footTraffic.ts'
import {subways,Walkway} from '../src/underpass.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details').world
for(const plan of subways){
  const walk=new Walkway(plan,world.height)
  const [x,z]=plan.point(plan.length*.5,4)
  const p={x,z,drive:true,yaw:0,y:world.ground(x,z)}
  test('passengers walk both ways through tunnel '+plan.id,()=>{
    const flow=new FootTraffic(world)
    flow.reset(p)
    const walkers=flow.people.filter(w=>w.edge.source==='subway')
    assert.ok(walkers.length>=4,'empty tunnel '+plan.id)
    const seen=new Set<number>(),directions=new Set<number>()
    const starts=walkers.map(w=>w.metres)
    const exits=new Set<number>()
    let under=0
    for(let i=0;i<1650;i++){
      flow.frame(p,.08)
      assert.ok(flow.people.length<=pedestrianLimit)
      for(const w of walkers){
        const step=walk.sample(w.x,w.z)
        if(step){
          assert.ok(Math.abs(step.y-w.y)<.003)
          const run=walk.run(w.x,w.z)
          if(run&&run.u>1&&run.u<run.f.span-1){
            seen.add(walk.stairs.indexOf(run.f))
            assert.ok(w.speed<1.25)
          }
          if(Math.hypot(w.x-x,w.z-z)<6){
            assert.ok(w.y<p.y-3)
            assert.ok(flow.obstacle(w.x,w.z,.24,w.y))
            assert.ok(!flow.obstacle(w.x,w.z,.24,p.y))
            directions.add(Math.sign(Math.sin(w.heading)*plan.dx+Math.cos(w.heading)*plan.dz))
            under++
          }
        }else {
          const entry=walk.stairs.findIndex(f=>{
            const [u,v]=f.local(w.x,w.z)
            return u>f.end&&u<f.end+24&&Math.abs(v)<9
          })
          assert.ok(entry>=0&&!world.wall(w.x,w.z,.33)&&!world.wet(w.x,w.z))
          const f=walk.stairs[entry]
          if(f.local(w.x,w.z)[0]>f.end+6){
            const id=(plan.straight?[682631594,689067085]:[677624830,89948272,677624830,89948272])[entry]
            const close=world.near(w.x,w.z).edges.some(e=>e.r.id===id&&distance(nearest(w.x,w.z,e.a,e.b),[w.x,w.z])<1.1)
            assert.ok(close,'outside surveyed sidewalk '+[entry,w.x,w.z])
            exits.add(entry)
          }
        }
        assert.ok(!flow.people.some(o=>o!==w&&Math.abs(o.y-w.y)<1.8&&Math.hypot(o.x-w.x,o.z-w.z)<.6))
      }
    }
    assert.equal(exits.size,plan.flights.length,'missing pavement connections')
    assert.ok(under>50)
    assert.equal(directions.size,2)
    assert.equal(seen.size,plan.flights.length)
    for(const [i,w] of walkers.entries())assert.ok(w.metres-starts[i]>73,'stuck '+[w.x,w.y,w.z,w.metres])
  })
}

test('mall exit walkers clear the footway corner with a surface crowd',()=>{
  const f=subways[0].flights[0],[x,z]=f.point(f.end+3.35)
  const p={x,z,drive:false,yaw:Math.atan2(f.origin[0]-x,z-f.origin[1]),y:world.ground(x,z)}
  const flow=new FootTraffic(world)
  flow.reset(p)
  const users=flow.people.filter(w=>w.edge.crossing)
  assert.ok(users.some(w=>w.seed===1800686518),'missing walker at the blocked corner')
  assert.equal(users.length,8,'both mall routes should keep all four starting slots')
  // Keep the same entry and 50 ms steps as the browser's subwayCrowd shot.
  for(let i=0;i<2722;i++)flow.frame(p,.05)
  for(const w of users)assert.ok(w.metres>75,`walker ${w.seed} stalled at ${w.metres} m`)
})
