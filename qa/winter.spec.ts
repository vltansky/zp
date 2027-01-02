// Own process: src/season.ts reads the address once, while loading.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// The season is fixed when the page loads, so this file asks for winter first.
Object.assign(globalThis,{location:{search:'?qa&season=winter'}})
const {defaultSeason,pickSeason,winter}=await import('../src/season.ts')
const {forecasts,winterNames,winterPresets,seasons}=await import('../src/pauseMenu.ts')
const {falls,farView,raining,slippery,settleWetness,damp,pools,rainfall,snowfall}=await import('../src/wetness.ts')
const {initialAtmosphere,lightingProfile}=await import('../src/lightingProfile.ts')
const {growCrown}=await import('../src/winterCrown.ts')
const {World,nearest,distance}=await import('../src/geography.ts')
const {girth}=await import('../src/newYear/spruce.ts')
const {sites}=await import('../src/newYear/plan.ts')

test('an address wins over a saved season, and checks ignore what was saved',()=>{
  assert.ok(winter)
  assert.equal(pickSeason('?season=winter','summer'),'winter')
  assert.equal(pickSeason('?season=summer','winter'),'summer')
  assert.equal(pickSeason('','winter'),'winter')
  assert.equal(pickSeason('?qa','winter'),'summer')
  assert.equal(pickSeason('',null),defaultSeason)
  assert.equal(pickSeason('?season=autumn','spring'),defaultSeason)
  assert.deepEqual(seasons.map(s=>s[0]),['summer','winter'])
})

// Player note #241: the far blocks hung crisp above a street lost in the snow,
// because the horizon asked for rain and it never rains in winter.
test('snowfall closes the far city as rain does',()=>{
  assert.deepEqual(forecasts.map(f=>f[0]).filter(farView),['Clear','Overcast'])
})

test('in winter it snows where it would rain, and nothing gets wet',()=>{
  assert.deepEqual(forecasts.map(f=>f[0]).filter(falls),['Rain','Storm'])
  assert.deepEqual(Object.keys(winterNames).sort(),forecasts.map(f=>f[0]).filter(falls).sort())
  for(const [w] of forecasts){assert.ok(!raining(w));assert.ok(slippery(w))}
  settleWetness('Storm')
  assert.deepEqual([damp.value,pools.value,rainfall.value],[0,0,0])
  const blizzard=snowfall.value
  settleWetness('Rain')
  assert.ok(blizzard>snowfall.value&&snowfall.value>0)
  settleWetness('Clear')
  assert.equal(snowfall.value,0)
})

test('winter opens in clear low afternoon sun for performance and visual depth, and the December day is short',()=>{
  assert.equal(initialAtmosphere.weather,'Clear')
  assert.ok(!falls(initialAtmosphere.weather))
  const day=(h:number)=>lightingProfile(h,'Clear').day
  assert.ok(day(12)>.8)
  // In June both hours are broad daylight.
  assert.ok(day(17.5)<.05&&day(6)<.05)
  for(const [,h] of winterPresets)assert.ok(h>=0&&h<24)
})

test('bare crowns are full trees that fit their picture',()=>{
  for(const species of [0,1,2,3,5,6,7,8,9,10,11]){
    const crown=growCrown(species)
    assert.ok(crown.length>300,`species ${species}`)
    assert.deepEqual(crown,growCrown(species))
    for(const [i,node] of crown.entries()){
      assert.ok(node.x>=0&&node.x<=1&&node.y>=0&&node.y<=1)
      assert.ok(node.parent<i&&node.load>0)
    }
  }
})

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
test('the illuminated tree stands between the clock and Sobornyi with space to walk around it',()=>{
  const clock=city.items.find((item:{type:string})=>item.type==='clock').p
  const {at:[x,z],out}=sites.find(t=>t.id==='boulevard')!
  const road=world.near(x,z).edges.filter(e=>e.r.name==='Соборний проспект')
  assert.ok(road.length)
  const toAvenue=(u:number,v:number)=>Math.min(...road.map(e=>distance([u,v],nearest(u,v,e.a,e.b))-e.r.w/2))
  assert.ok(toAvenue(x,z)>Math.SQRT2*out!+2)
  assert.ok(toAvenue(x,z)+out!<toAvenue(clock[0],clock[1]))
  assert.ok(Math.hypot(x-clock[0],z-clock[1])>out!+1.85+1.4)
  assert.ok(world.street(x,z).d>out!+1.4)
})

test('every New Year tree stands clear of walls, water and carriageways',()=>{
  assert.ok(sites.length>=11)
  for(const {id,name,at:[x,z],out=0,...tree} of sites){
    const reach=Math.max(girth(tree,.05),out)
    // The fair tree stood on the drained fountain.
    const basin=id==='fair'
    for(let a=0;a<16;a++){
      const u=x+Math.cos(a*Math.PI/8)*reach,v=z+Math.sin(a*Math.PI/8)*reach
      assert.ok(basin||!world.wet(u,v),`${name}: water`)
      assert.ok(!world.wall(u,v,.2),`${name}: wall`)
      const walk=world.street(u,v)
      assert.ok(!walk.edge||walk.d>.5,`${name}: footway`)
      const {edge,d}=world.street(u,v,false,true)
      assert.ok(!edge||d>edge.r.w/2,`${name}: carriageway`)
    }
  }
})

test('the snow shader protects both café floors, the covered terrace and the pitched hangar',async()=>{
  const {nearbyRoofs,snowRooms}=await import('../src/snowShelter.ts')
  const {inHangar}=await import('../src/khortytsia/plans/horseTheatre.ts')
  // Evaluate the uploaded half-planes at surveyed points, including the open
  // driveway below the party room and the air above each roof.
  function covered(x:number,z:number,y:number){
    const count=nearbyRoofs(world.rooms,x,z),p=snowRooms.value
    const gap=(i:number)=>x*p[i]+z*p[i+1]+p[i+2]
    for(let k=0;k<count*20;k+=20){
      const side=Math.min(gap(k),gap(k+8))
      if(Math.min(side,gap(k+4),gap(k+12))>=0&&y>=p[k+16]&&y<p[k+17]+side*p[k+18])return true
    }
    return false
  }
  const cafe=(s:number,d:number,y:number)=>covered(280.149+.7795*s+.6264*d,-349.63+.6264*s-.7795*d,y)
  assert.ok(cafe(0,2,69.63)&&cafe(1,6,74)&&cafe(1,11,71))
  assert.ok(!cafe(0,-.2,71)&&!cafe(1,6,76))
  assert.ok(cafe(8,3,74)&&!cafe(8,3,71))
  assert.ok(covered(-830,1373,18)&&!covered(-830,1373,20))
  assert.ok(covered(...inHangar(20,0),42)&&!covered(...inHangar(20,9),42))
  assert.ok(!covered(...inHangar(-1,0),37))
  assert.equal(nearbyRoofs(world.rooms,0,0),0)
})

test('street shelter planes follow a rising deck and leave the roof and car bonnet exposed',async()=>{
  const {nearbyRoofs,snowRooms}=await import('../src/snowShelter.ts')
  const r={bridge:true,w:6},edge={a:[0,0],b:[20,0],len:20,r}
  const stop={p:[[5,9]],shelterRoof:{length:4,depth:2}}
  const cell={edges:[edge],details:[stop],parked:[{x:5,z:5,dx:1,dz:0}]}
  const w={rooms:new Map(),cells:new Map([[0,cell],[-1,cell]]),height:()=>0,
    bridges:new Map([[r,[5,9]]]),deck:(_:unknown,t:number)=>5+t*4} as unknown as InstanceType<typeof World>
  assert.equal(nearbyRoofs(w.rooms,5,1),0)
  const count=nearbyRoofs(w.rooms,5,1,w),p=snowRooms.value
  assert.equal(count,3)
  function covered(x:number,z:number,y:number){
    const gap=(i:number)=>x*p[i]+z*p[i+1]+p[i+2]
    for(let k=0;k<20*count;k+=20){
      if(Math.min(gap(k),gap(k+4),gap(k+8),gap(k+12))>=0&&y>=p[k+16]&&y<p[k+17]+gap(k+12)*p[k+19])return true
    }
    return false
  }
  assert.ok(covered(18,1,7)&&!covered(2,1,7)&&!covered(18,1,8.6))
  assert.ok(covered(5,9,1)&&!covered(5,9,2.3)&&!covered(5,10.1,1))
  assert.ok(covered(5,5,0)&&!covered(5,5,.6))
})

test('passing pedestrians leave alternating prints that fill in only in falling snow',async()=>{
  const {footprints}=await import('../src/footprints.ts')
  const p={world:{rooms:new Map()},x:0,y:0,z:0,vertical:0} as import('../src/motion.ts').Player
  const w={x:0,y:0,z:0,scale:1,heading:0} as import('../src/footTraffic.ts').Person
  const {mesh,update}=footprints(()=>0)
  settleWetness('Clear')
  const tick=()=>update(p,0,1,.4,[w])
  tick();w.z=-.7;tick();w.z=-1.4;tick()
  w.z=-7;tick();w.seated=true;w.z=-8;tick()
  assert.equal(mesh.geometry.instanceCount,2)
  const at=mesh.geometry.getAttribute('at')
  assert.ok(at.getX(0)*at.getX(1)<0)
  assert.equal(mesh.material.uniforms.deposit.value,0)
  settleWetness('Storm')
  tick()
  assert.ok(mesh.material.uniforms.deposit.value>.4)
  settleWetness('Clear')
})

test('passing cars sample ground only when exhaust is emitted',async()=>{
  const {winterStreet}=await import('../src/winterStreet.ts')
  let samples=0
  const street=winterStreet((x,z)=>{assert.equal(x,2);assert.equal(z,3);samples++;return 0})
  const player={x:0,y:0,z:0,world:{rooms:new Map()},inClub:true,vertical:0} as unknown as import('../src/motion.ts').Player
  const cars=[{x:2,z:3,u:1,v:0}]
  for(let i=0;i<600;i++)street.frame(player,1/60,0,0,1,true,[],cars)
  assert.ok(samples>=18&&samples<=27,String(samples))
})

test('steam rises from nearby winter manhole lids in the existing breath pool',async()=>{
  const {streetFittings}=await import('../src/streetFittings.ts')
  const {winterStreet}=await import('../src/winterStreet.ts')
  const street=winterStreet(world.height)
  settleWetness('Clear')
  for(const c of world.cells.values()){
    const lid=streetFittings(world,c).find(f=>f.kind==='lid'&&f.seed%3===0)
    if(!lid)continue
    const {x,z}=lid,y=world.height(x,z)
    const p={world,x,y,z,vertical:0,yaw:0} as import('../src/motion.ts').Player
    for(let i=0;i<30;i++)street.frame(p,1/30,0,0,1,true,[],[])
    const mesh=street.group.getObjectByName('Breath in the frost') as import('three').Mesh
    const {powder,from,push}=mesh.geometry.attributes
    const emitters=new Set<string>()
    for(let i=0;i<powder.count;i++)if(powder.getX(i)<0){
      const a=from.getX(i),b=from.getZ(i)
      assert.ok(streetFittings(world,world.near(a,b)).some(f=>f.kind==='lid'&&Math.hypot(f.x-a,f.z-b)<.01))
      assert.ok(push.getY(i)>.7)
      emitters.add(a+','+b)
    }
    assert.ok(emitters.size>0&&emitters.size<=2)
    return
  }
  assert.fail('no eligible manhole lid')
})

test('winter light crosses the southern sky and keeps long shadows through noon',async()=>{
  const {Vector3}=await import('three')
  const {sunDirection}=await import('../src/lightingProfile.ts')
  let east=1
  for(let hour=7.5;hour<=15.9;hour+=.05){
    const dir=sunDirection(new Vector3(),lightingProfile(hour,'Clear'))
    assert.ok(dir.x<east&&dir.z>.5)
    assert.ok(dir.y>0&&dir.y<.41)
    assert.ok(Math.abs(dir.length()-1)<1e-6)
    east=dir.x
  }
  assert.ok(east<-.75)
})

test('eight market huts leave room for park lanterns and each other',async()=>{
  const {marketSites}=await import('../src/newYear/market.ts')
  const {parkWalks}=await import('../src/parkWalks.ts')
  const [x,z]=sites.find(t=>t.id==='fair')!.at
  const huts=marketSites(world,x,z)
  assert.equal(huts.length,8)
  for(const [i,hut] of huts.entries()){
    const u=x+hut.x,v=z+hut.z
    for(const p of parkWalks(world,world.near(u,v))){
      if(p.kind==='lamp')assert.ok(Math.hypot(p.x-u,p.z-v)>=3)
    }
    for(const other of huts.slice(i+1))assert.ok(Math.hypot(hut.x-other.x,hut.z-other.z)>4.5)
    assert.ok(hut.x*Math.sin(hut.yaw)+hut.z*Math.cos(hut.yaw)<0,'counter must face the fountain')
  }
})
