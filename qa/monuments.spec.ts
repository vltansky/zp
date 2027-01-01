import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {surveyWorld} from './surveyWorld.ts'
import {monuments} from '../src/monumentPlan.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'

const {city,world}=surveyWorld
const blocked=buildLandmarkObstacles(city)
test('Pedestals stop walkers and vehicles but leave space around the sculpture',()=>{
  for(const [x,z] of [[5513.74,4433.99],[5488.88,4403.44],[-465.94,-862.21],[577.91,1846.13],[19.28,454.73],[-68.07,-646.51],[141.38,-1609.36],[2198.21,1380.18],[5288.4,3562.74]]){
    for(const r of [.32,.95]){
      assert.ok(blocked(x,z,r),String([x,z,r]))
      assert.ok(!blocked(x,z+5,r),String([x,z+5,r]))
    }
  }
})

test('Monuments have unique source anchors and dry ground clear of buildings',()=>{
  assert.equal(new Set(monuments.map(m=>m.node)).size,monuments.length)
  for(const {node,p,depth,form} of monuments){
    if(node==='maps:11f333p1l0')assert.deepEqual(p,[576.94,-12.14])
    else if(node==='commons:Cosmic_Street_in_Zaporizhia')assert.deepEqual(p,[9427.79,7115.52])
    else if(form!=='egg')assert.ok(world.city.items.some(i=>i.type==='monument'&&i.p[0]===p[0]&&i.p[1]===p[1]),String(node))
    assert.ok(!world.wet(...p)&&!world.wall(...p,depth/2),String(node))
    assert.ok(blocked(...p,.32),String(node))
  }
})

test('The Kombat memorial occupies its mapped centre and leaves both side paths clear',()=>{
  const m=monuments.find(m=>m.node===429164405)
  assert.ok(m)
  assert.deepEqual(m.p,[704.73,-209.84])
  for(const side of [-1,1]){
    const [x,z]=m.p
    assert.ok(blocked(x+side*3*Math.cos(m.yaw),z-side*3*Math.sin(m.yaw),.32))
    assert.ok(!blocked(x+side*9*Math.cos(m.yaw),z-side*9*Math.sin(m.yaw),.32))
  }
})

test('Mapped memorials in the two squares have solid bases and open approaches',()=>{
  for(const id of [2900787244,2900787243]){
    const m=monuments.find(m=>m.node===id)
    assert.ok(m,String(id))
    const [x,z]=m.p
    const front=(d:number)=>blocked(x+d*Math.sin(m.yaw),z+d*Math.cos(m.yaw),.32)
    assert.ok(front(m.depth/2))
    assert.ok(!front(m.depth/2+1))
  }
})

test('The University Square tank has a solid centre and the Metalurhiv ring path stays open',()=>{
  const site=monuments.find(m=>m.node===1509757717)
  assert.ok(site)
  assert.ok(blocked(...site.p,.32))
  for(const [x,z] of [[-1238.87,-1177.93],[3335.37,2132.14]])assert.ok(!blocked(x,z,.32))
  for(const [x,z] of [[-1238.55,-1188.63],[-1249.56,-1179.84],[-1257.28,-1195.95]])assert.ok(!blocked(x,z,.32))
})

test('Inferred trees keep the entrance to the University Square plinth visible',async()=>{
  const {parkWalks}=await import('../src/parkWalks.ts')
  const trees=parkWalks(world,world.near(5002.45,3560.54)).filter(t=>t.kind==='tree')
  assert.ok(!trees.some(t=>Math.hypot(t.x-4998.94,t.z-3567.36)<.1))
  assert.ok(trees.some(t=>Math.hypot(t.x-4996.65,t.z-3556.2)<.1))
})

test('Voli and Enerhetykiv keep separate memorial footprints and a clear axial approach',()=>{
  for(const id of [7445073313,7445073314,8277401252,1026369794]){
    const site=monuments.find(m=>m.node===id)
    assert.ok(site,String(id))
    assert.ok(blocked(...site.p,.32))
  }
  for(const [x,z] of [[4955.84,3782.39],[4948.16,3772.87]])assert.ok(blocked(x,z,.32))
  for(const [x,z] of [[4955.34,3774.22],[-2408.5,-2610]])assert.ok(!blocked(x,z,.32))
})

test('The central line of a bust stays clear beyond the edge of the first six metres',async()=>{
  const {parkWalks}=await import('../src/parkWalks.ts')
  const trees=parkWalks(world,world.near(-2410.79,-2612.76)).filter(t=>t.kind==='tree')
  for(const t of trees){
    const dx=t.x+2415.45,dz=t.z+2618.96
    const ahead=dx*Math.sin(.72)+dz*Math.cos(.72)
    if(ahead>0&&ahead<11)assert.ok(Math.abs(dx*Math.cos(.72)-dz*Math.sin(.72))>1)
  }
})

test('Labour Glory sculptures occupy two distinct bases clear of both paths',()=>{
  for(const [x,z] of [[532.38,1.69],[576.94,-12.14]])assert.ok(blocked(x,z,.32))
  for(const [x,z] of [[541.97,7.29],[550.03,-3.11],[560.72,-16.52],[570.8,-29.24]])assert.ok(!blocked(x,z,.32))
})

test('Labour Glory beds protect the figures and leave the promenade open',()=>{
  for(const [x,z] of [[554,-31],[564,-5],[572.37,-7.82]])assert.ok(blocked(x,z,.32))
  for(const [x,z] of [[541.09,-28.96],[550.03,-3.11],[560.72,-16.52],[570.8,-29.24]])assert.ok(!blocked(x,z,.32))
})

test('Both swan bodies read separately from the promenade',async()=>{
  const {labourBeds}=await import('../src/monumentPlan.ts')
  const {p:[x,z],yaw}=labourBeds[1]
  const bearing=Math.atan2(x-559.5,-10.5-z)
  assert.ok(1.84*Math.abs(Math.cos(bearing+yaw))>1.32)
})

test('The 2014 Defenders Alley frames occupy the verge and keep the mapped bend walkable',()=>{
  const frames=monuments.find(m=>m.node===6514842637)
  assert.ok(frames)
  assert.equal(frames.form,'memoryFrames')
  const [x,z]=frames.p
  for(const u of [-1.08,0,1.08]){
    for(const radius of [.32,.95])assert.ok(blocked(x+u*Math.cos(frames.yaw),z-u*Math.sin(frames.yaw),radius))
  }
  const path=world.city.roads.find(r=>r.type==='footway'&&r.p.some(([a,b])=>a===-1257.28&&b===-1195.95))
  assert.ok(path)
  for(let i=1;i<path.p.length;i++){
    const [a,b]=path.p[i-1],[c,d]=path.p[i]
    const steps=Math.ceil(Math.hypot(c-a,d-b)/.25)
    for(let j=0;j<=steps;j++){
      const px=a+(c-a)*j/steps,pz=b+(d-b)*j/steps
      if(Math.hypot(px-x,pz-z)<8)assert.ok(!blocked(px,pz,.32),String([px,pz]))
    }
  }
})

test('Metalurhiv twin lamps stop vehicles and leave the median crossing open',()=>{
  for(const sign of [-1,1]){
    const x=-460.14+sign*2.99,z=-869.35+sign*2.43
    assert.ok(blocked(x,z,.32))
    assert.ok(!blocked(x,z+2,.32))
  }
  assert.ok(!blocked(-460.14,-869.35,.95))
})

test('the Kosmichna entrance marker faces approaching drivers and stays on the island',()=>{
  const m=monuments.find(m=>m.form==='orikhiv')!
  const [x,z]=m.p
  assert.ok(Math.sin(m.yaw)*(9514-x)+Math.cos(m.yaw)*(7132-z)>86)
  for(const r of [.32,1.5]){
    assert.ok(blocked(x,z,r))
    for(const offset of [-10,-5,5,10])assert.ok(!blocked(x,z+offset,r))
  }
})
