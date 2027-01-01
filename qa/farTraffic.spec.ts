import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {Player} from '../src/motion.ts'
import {hits,most,Traffic} from '../src/traffic.ts'
import {farAt,farBudget,farCars,farRoads,farShare,farTraffic,handover,pickFar} from '../src/farTraffic.ts'
import {finish,runFor} from '../src/startupWork.ts'
import {nightPower} from '../src/lampGlow.ts'
import {packedWorld} from './packedWorld.ts'

// The published map: raised decks and signals are not in data/city.json.
const world=packedWorld.world
const traffic=new Traffic(world)
const roads=finish(farRoads(world,traffic.lanes)),cars=farCars(roads)
const sobornyi=[2448,1407] as const

test('distant lines stay on the major roads and keep to their own side',()=>{
  assert.ok(roads.lines.length>40)
  assert.ok(roads.points.every(Number.isFinite))
  const names=new Set<string|undefined>()
  let samples=0,strays=0
  for(const l of roads.lines)for(let i=1;i<l.steps;i+=5){
    const k=(l.start+i)*4,[x,y,z,half]=roads.points.subarray(k,k+4)
    const near=world.near(x,z).edges.filter(e=>/^(primary|secondary)/.test(e.r.type))
      .map(e=>({e,t:((x-e.a[0])*(e.b[0]-e.a[0])+(z-e.a[1])*(e.b[1]-e.a[1]))/e.len**2,
        d:Math.abs((x-e.a[0])*(e.b[1]-e.a[1])-(z-e.a[1])*(e.b[0]-e.a[0]))/e.len}))
      .filter(o=>o.t>-.2&&o.t<1.2).sort((a,b)=>a.d-b.d)
    samples++
    if(!near.length||near[0].d+Math.abs(half)>near[0].e.r.w/2+.6)strays++
    else names.add(near[0].e.r.name)
    // Asked from its own level: some lines pass under a deck.
    assert.ok(Math.abs(y-world.ground(x,z,y,true))<1.5,'height at '+x+','+z)
  }
  // Lines cut short bends between samples, never whole roads.
  assert.ok(strays/samples<.02,strays+' of '+samples)
  for(const name of ['Соборний проспект','ДніпроГЕС','вулиця Гребельна'])assert.ok(names.has(name),name)
})

test('neighbouring points are one step apart, so a car never jumps along its line',()=>{
  for(const l of roads.lines)for(let i=1;i<=l.steps;i++){
    const a=(l.start+i-1)*4,b=(l.start+i)*4,p=roads.points
    assert.ok(Math.hypot(p[a]-p[b],p[a+2]-p[b+2])<19)
    assert.ok(Math.abs(p[a+1]-p[b+1])<5)
  }
})

test('cars of a line keep their order and a clear gap for ever',()=>{
  const rows=new Map<number,number[]>()
  for(let i=0;i<cars.count;i++)rows.set(cars.line[i],[...rows.get(cars.line[i])??[],i])
  for(const [line,row] of rows)for(const time of [0,37.5,5000]){
    const l=roads.lines[line],at=row.map(i=>farAt(l,cars.phase[i],time)).sort((a,b)=>a-b)
    at.push(at[0]+l.steps)
    for(let i=1;i<at.length;i++)assert.ok((at[i]-at[i-1])*14>18,'line '+line)
  }
})

test('the two tiers cross over where simulated cars end',()=>{
  const reach=1500
  assert.equal(farShare(handover.near,reach),0)
  assert.equal(farShare(120,reach),0)
  assert.equal(farShare(handover.far,reach),1)
  assert.equal(farShare(reach,reach),0)
  let last=0
  for(let d=handover.near;d<=handover.far;d++){
    const share=farShare(d,reach)
    // No step a driver at 25 m/s would see as a pop.
    assert.ok(share>=last&&share-last<.02)
    last=share
  }
  // Cars are seeded up to 275 m away and dropped at 338 m.
  assert.ok(farShare(275,reach)<.35&&farShare(338,reach)>.99)
})

test('the chosen set covers the ring, prefers near cars and honours the limit',()=>{
  const out:number[]=[],range=(i:number)=>{
    const l=roads.lines[cars.line[i]],k=(l.start+Math.floor(farAt(l,cars.phase[i],90)))*4
    return Math.hypot(roads.points[k]-sobornyi[0],roads.points[k+2]-sobornyi[1])
  }
  assert.equal(pickFar(roads,cars,90,...sobornyi,1500,1e4,out),1500)
  const all=new Set(out)
  for(let i=0;i<cars.count;i++)if(range(i)>handover.near&&range(i)<1500)assert.ok(all.has(i))
  assert.ok(out.length>150)
  const reach=pickFar(roads,cars,90,...sobornyi,1500,60,out)
  assert.equal(out.length,60)
  assert.ok(reach<1500&&out.every(i=>range(i)<=reach+1))
})

test('phones draw fewer cars, and none on the low preset or after a lost context',()=>{
  const phone={mobile:true},desktop={mobile:false}
  for(const quality of [0,1,2])assert.ok(farBudget(phone,quality).cars<farBudget(desktop,quality).cars)
  assert.equal(farBudget(phone,0).cars,0)
  assert.equal(farBudget(phone,2,true).cars,0)
})

test('two draws at night, one by day, and nothing uploaded between refreshes',()=>{
  const far=finish(farTraffic(world,traffic.lanes,340)),[bodies,lamps]=far.group.children
  const budget=farBudget({mobile:false},1)
  const draws=()=>far.group.visible?far.group.children.filter(o=>o.visible).length:0
  const night=nightPower.value
  try{
    nightPower.value=0
    far.frame(.016,...sobornyi,budget)
    assert.equal(draws(),1)
    nightPower.value=1
    far.frame(.016,...sobornyi,budget)
    assert.equal(draws(),2)
    assert.ok(bodies instanceof T.Mesh&&lamps instanceof T.Points)
    const run=(bodies.geometry as T.BufferGeometry).getAttribute('farRun') as T.InstancedBufferAttribute
    // Bodies and lamps share the buffers.
    assert.equal(run,(lamps.geometry as T.BufferGeometry).getAttribute('farRun'))
    const {version}=run,time=far.uniforms.farTime.value
    for(let i=0;i<20;i++)far.frame(.016,...sobornyi,budget)
    assert.equal(run.version,version)
    assert.ok(far.uniforms.farTime.value>time)
    // A pause holds every car still.
    const held=far.uniforms.farTime.value
    far.frame(0,...sobornyi,budget)
    assert.equal(far.uniforms.farTime.value,held)
    // A jump refreshes at once.
    far.frame(.016,69,-478,budget)
    assert.ok(run.version>version)
    far.frame(.016,69,-478,budget,false)
    assert.equal(draws(),0)
    far.frame(.016,69,-478,farBudget({mobile:true},0))
    assert.equal(draws(),0)
  }finally{nightPower.value=night}
})

test('pre-roll hands over moving traffic without touching the street before it is done',()=>{
  for(const [x,z] of [[69,-478],[...sobornyi],[1406,556],[3308,2099]]){
    const p=new Player(world)
    p.x=x;p.z=z;p.y=world.ground(x,z)
    world.signals!.time=17
    traffic.reset(p)
    const start=new Map(traffic.cars.map(c=>[c.seed,c.metres]))
    const steps=traffic.preroll(p)
    let n=0
    while(!steps.next().done){
      n++
      // Unseen cars must not block the player, nor may the lights run ahead.
      assert.equal(traffic.cars.length,0)
      assert.equal(world.signals!.time,17)
    }
    assert.equal(n,50)
    assert.ok(traffic.cars.length>0&&traffic.cars.length<=most)
    assert.equal(traffic.obstacle(p.x,p.z,.32),false)
    const rolled=traffic.cars.filter(c=>c.metres>10)
    assert.ok(rolled.length>traffic.cars.length*.4,rolled.length+' of '+traffic.cars.length)
    assert.ok(traffic.cars.some(c=>start.has(c.seed)))
    for(const c of traffic.cars)for(const o of traffic.cars)if(o.seed>c.seed)
      assert.ok(![-1.24,0,1.24].some(d=>hits(o,c.x+c.u*d,c.z+c.v*d,.9)),'overlap at '+c.x+','+c.z)
  }
})

test('a pre-roll cut short still leaves traffic on the street, and an abandoned one leaves none',()=>{
  const p=new Player(world)
  ;[p.x,p.z]=sobornyi
  const early=traffic.preroll(p)
  assert.equal(runFor(early,0),false)
  assert.equal(runFor(early,0),false)
  assert.equal(traffic.cars.length,0)
  early.return()
  assert.ok(traffic.cars.length>20)
  const left=traffic.preroll(p)
  runFor(left,0)
  traffic.cars=[]
  assert.equal(traffic.obstacle(...sobornyi,300),false)
})

test('traffic leaves the protected driver clear when a map jump reveals the street',()=>{
  const p=new Player(world)
  p.board(0)
  p.protection.spawn()
  p.obstacle=(x,z,r)=>traffic.obstacle(x,z,r,undefined,p.y)
  // A bus already at the Borodynska stop, a car arriving during the
  // invisible six seconds, and a third vehicle crossing only the camera.
  for(const target of [[-2771,-3787],[2860,-2601],[8314.65,6920.27]] as const){
    const spot=arrivalSpot(world,[...target],true)!
    p.x=spot.x;p.z=spot.z;p.yaw=spot.yaw;p.y=world.ground(p.x,p.z)
    const clear=()=>{
      assert.ok(p.ghost)
      assert.ok(traffic.cars.length>0)
      assert.ok(p.free(p.x,p.z),'overlap at '+target)
      for(let d=2;d<=7;d++)
        assert.ok(!traffic.obstacle(p.x-d*Math.sin(p.yaw),p.z+d*Math.cos(p.yaw),.4,undefined,p.y),'camera at '+target)
    }
    traffic.reset(p)
    clear()
    const early=traffic.preroll(p)
    early.next();early.return()
    clear()
    finish(traffic.preroll(p))
    clear()
  }
})
