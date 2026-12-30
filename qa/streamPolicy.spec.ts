import {surveyWorld} from './surveyWorld.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {entryAltitude,mapTilt,maxAltitude} from '../src/overlookZoom.ts'
import {key,size} from '../src/geography.ts'
import {anchor,drivingBudget,flightPages,hold,inView,lodAt,offscreen,priority,rectDistance,select,streetReach,selectOverlook,urgent,wanted,type Lod} from '../src/streamPolicy.ts'
import {deviceBudget} from '../src/deviceProfile.ts'

const detail=168

test('a new page takes the plain distance bands',()=>{
  assert.equal(lodAt(detail-1,detail),0)
  assert.equal(lodAt(detail,detail),1)
  assert.equal(lodAt(317,detail),1)
  assert.equal(lodAt(318,detail),2)
})

test('promotion keeps the original boundary, demotion waits for the margin',()=>{
  // Approaching: detail arrives exactly where it did without hysteresis.
  assert.equal(lodAt(detail-1,detail,1),0)
  assert.equal(lodAt(317,detail,2),1)
  // Receding: a loaded page holds its LOD inside the margin.
  assert.equal(lodAt(detail+hold-1,detail,0),0)
  assert.equal(lodAt(detail+hold,detail,0),1)
  assert.equal(lodAt(318+hold-1,detail,1),1)
  assert.equal(lodAt(318+hold,detail,1),2)
  // A fast recession may skip a band, but never past the relaxed one.
  assert.equal(lodAt(318+hold-1,detail,0),1)
  assert.equal(lodAt(400,detail,0),2)
})

// Sweep a viewer back and forth across each LOD boundary and count rebuilds.
// Without hysteresis every crossing rebuilds. With it, only the first crossing
// toward detail and a single retreat past the margin do.
test('oscillating across a boundary rebuilds a page at most once each way',()=>{
  for(const boundary of [detail,318]){
    let lod:Lod|undefined,changes=0
    for(let n=0;n<200;n++){
      const d=boundary+Math.sin(n*.7)*(hold*.9)
      const next=lodAt(d,detail,lod)
      if(lod!==undefined&&next!==lod)changes++
      lod=next
    }
    assert.ok(changes<=1,`${boundary}: ${changes} rebuilds`)
  }
})

test('a page is evicted only past the widened limits',()=>{
  const radius=475,reach=radius
  // Distance limit.
  assert.ok(!wanted(radius+53,1,0,radius,reach,false))
  assert.ok(wanted(radius+53,1,0,radius,reach,true))
  assert.ok(!wanted(radius+52+hold+1,1,0,radius,reach,true))
  // Behind the viewer beyond 253 m.
  assert.ok(!wanted(260,-.4,0,radius,reach,false))
  assert.ok(wanted(260,-.4,0,radius,reach,true))
  assert.ok(!wanted(253+hold+1,-.7,0,radius,reach,true))
  // Narrow vista strip and the side-facing limit.
  assert.ok(!wanted(radius+60,.3,0,radius,radius+400,false))
  assert.ok(wanted(radius+60,.3,0,radius,radius+400,true))
  assert.ok(!wanted(radius+60,.9,300,radius,radius+400,false))
  assert.ok(wanted(radius+60,.9,300,radius,radius+400,true))
})

test('the view cone includes cells that only overlap it at the edge',()=>{
  const yaw=0
  // Forward is -z. A cell directly ahead and the cell under the viewer.
  assert.ok(inView(0,-300,yaw))
  assert.ok(inView(40,40,yaw))
  // Directly behind at 300 m is outside, at 100 m its corner reaches round.
  assert.ok(!inView(0,300,yaw))
  assert.ok(!inView(300,0,yaw))
  assert.ok(inView(300,-300,yaw))
  // A wide camera at 62° vertical and 21:9 spans 55°: the cone must cover it.
  const a=55*Math.PI/180
  assert.ok(inView(Math.sin(a)*600,-Math.cos(a)*600,yaw))
})

test('collision cells around the player are always urgent, wherever we look',()=>{
  const x=1000.5,z=1000.5
  for(const yaw of [0,1,2,3,4,5,6]){
    for(let i=Math.floor((x-anchor)/size);i<=Math.floor((x+anchor)/size);i++){
      for(let j=Math.floor((z-anchor)/size);j<=Math.floor((z+anchor)/size);j++){
        if(rectDistance(x,z,i,j)>=anchor)continue
        assert.ok(priority(x,z,i,j,yaw,false,true)<=urgent,`${i},${j} at ${yaw}`)
      }
    }
  }
  assert.equal(rectDistance(x,z,Math.floor(x/size),Math.floor(z/size)),0)
})

test('visible cells queue before offscreen ones at the same distance',()=>{
  const x=64,z=64,yaw=0
  // Two cells 384 m away, one ahead (-z) and one behind (+z).
  const ahead=priority(x,z,0,-3,yaw,false,false),behind=priority(x,z,0,3,yaw,false,false)
  assert.ok(ahead<behind)
  assert.ok(behind-ahead>=offscreen)
  // Offscreen tiles never block an arrival unless they carry collision.
  assert.ok(priority(x,z,0,2,yaw,false,false)>urgent)
})

const {world}=surveyWorld

test('the overhead frustum streams full-detail blocks around its focus and retains the parked street',()=>{
  const parked=world.city.places[0].p
  const at=(x:number,z:number)=>key(Math.floor(x/size),Math.floor(z/size))
  const resident=at(...parked),unrelated=at(parked[0]+2600,parked[1]+2600)
  const pages=new Map([[resident,{lod:0 as const,architecture:0 as const}],[unrelated,{lod:2 as const,architecture:2 as const}]])
  const camera=new PerspectiveCamera(53,1.6,.065,1580)
  const focus=new Vector3(parked[0]+670,0,parked[1]-240)
  focus.y=world.height(focus.x,focus.z)
  camera.position.copy(focus).add(new Vector3(95,200,85))
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  const {keep,required,queue}=selectOverlook(world,pages,camera,focus,parked,2)
  assert.ok(keep.has(resident))
  assert.ok(!keep.has(unrelated))
  assert.ok(required.has(at(focus.x,focus.z)))
  const centre=queue.find(r=>key(r.i,r.j)===at(focus.x,focus.z))
  assert.equal(centre?.lod,0)
  assert.equal(centre?.architecture,0)
})

test('the street horizon prefetches distant pages without blocking a map flight',()=>{
  const [x,z]=world.city.places[0].p,parked=[x,z] as const
  const camera=new PerspectiveCamera(62,1.6,.065,1580)
  const focus=new Vector3(x,world.height(x,z),z),pages=new Map()
  camera.position.set(x,focus.y+2,z)
  camera.updateMatrixWorld()
  const street=selectOverlook(world,pages,camera,focus,parked,1,true)
  const far=street.queue.find(r=>rectDistance(x,z,r.i,r.j)>700)!
  assert.ok(far,'the street horizon continues to prefetch distant terrain')
  assert.ok(!street.required.has(key(far.i,far.j)),'only nearby terrain can hold the first flight frame')

  camera.position.set(x,focus.y+215,z+120)
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  assert.deepEqual(selectOverlook(world,pages,camera,focus,parked,1,true).required,
    selectOverlook(world,pages,camera,focus,parked,1).required,'both aerial poses require the full frustum')
})

// Replay a viewer through select(), committing every request at once. With
// fresh=true each step forgets the loaded pages, which is the selection
// without hysteresis. Thrash counts a page returning to a state it held
// within the last 16 steps, including being released and loaded again.
// Pages that the walk approaches and later leaves behind are not thrash.
function replay(path:[number,number,number][],quality:number,fresh:boolean){
  const pages=new Map<number,{lod:Lod;architecture:Lod}>(),seen=new Map<number,Map<string,number>>()
  let thrash=0,changes=0,step=0
  const enter=(k:number,state:string)=>{
    const past=seen.get(k)??new Map()
    if(step-(past.get(state)??-Infinity)<=16)thrash++
    past.set(state,step);seen.set(k,past);changes++
  }
  for(const [x,z,yaw] of path){
    step++
    for(const [k,page] of pages)seen.get(k)?.set(page.lod+'/'+page.architecture,step)
    const before=new Map(pages)
    const {keep,queue}=select(world,fresh?new Map():pages,x,z,yaw,quality)
    for(const k of before.keys())if(!keep.has(k)){pages.delete(k);enter(k,'gone')}
    for(const r of queue){
      const k=key(r.i,r.j),old=before.get(k),next={lod:r.lod,architecture:r.architecture??r.lod}
      if(old&&old.lod===next.lod&&old.architecture===next.architecture)continue
      pages.set(k,next)
      enter(k,next.lod+'/'+next.architecture)
    }
  }
  return {thrash,changes}
}

test('walking a zigzag along a 128 m boundary while looking around never rebuilds a page twice',()=>{
  const line=19*size,path:[number,number,number][]=[]
  for(let n=0;n<=120;n++){
    // Cross the cell boundary and the 20 m stride lines every few steps,
    // and the 0.25 rad yaw key while walking 240 m along the boundary.
    path.push([line+Math.sin(n*.9)*14,1250+n*2,-.15+Math.sin(n*.6)*.15])
  }
  for(const quality of [0,1,2]){
    const before=replay(path,quality,true),after=replay(path,quality,false)
    assert.ok(before.thrash>0,`quality ${quality}: the path must cross a limit`)
    assert.equal(after.thrash,0,`quality ${quality}: ${JSON.stringify(after)}, without hysteresis ${JSON.stringify(before)}`)
  }
})

test('street pages give way to map blocks as the helicopter climbs',()=>{
  assert.equal(flightPages(44),Infinity)
  assert.ok(flightPages(60)>flightPages(100)&&flightPages(100)>100)
  assert.equal(flightPages(245),0)
  const none=new Map()
  const all=select(world,none,300,-300,0,2,0,Infinity,60),near=select(world,none,300,-300,0,2,0,Infinity,60,1,200)
  assert.ok(near.queue.length>0&&near.queue.length<all.queue.length)
  assert.equal(select(world,none,300,-300,0,2,0,Infinity,300,1,0).queue.length,0)
})

test('looking around on the spot at an arrival keeps the loaded neighbourhood',()=>{
  const [x,z]=world.city.places[0].p,path:[number,number,number][]=[]
  for(let n=0;n<64;n++)path.push([x,z,Math.sin(n*.35)*.15])
  for(const quality of [0,1,2]){
    const after=replay(path,quality,false)
    assert.equal(after.thrash,0,`quality ${quality}: ${JSON.stringify(after)}`)
  }
})

test('the handheld near band holds fewer full-detail pages and leaves desktop selection alone',()=>{
  const nearLimit=deviceBudget(true).nearPages
  assert.equal(deviceBudget(false).nearPages,Infinity)
  let desktop=0,handheld=0
  for(const p of world.city.places.slice(0,12))for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const quality of [1,2]){
    const [x,z]=p.p
    const wide=select(world,new Map(),x,z,yaw,quality),capped=select(world,new Map(),x,z,yaw,quality,yaw,nearLimit)
    assert.deepEqual(select(world,new Map(),x,z,yaw,quality,yaw,Infinity),wide)
    // The same pages stay loaded, only their detail changes.
    assert.deepEqual([...capped.keep].sort(),[...wide.keep].sort())
    desktop+=wide.queue.filter(r=>r.lod===0).length
    handheld+=capped.queue.filter(r=>r.lod===0).length
    for(const r of capped.queue)if(r.lod===0)assert.ok(rectDistance(x,z,r.i,r.j)<nearLimit)
  }
  assert.ok(handheld<desktop*.8,`${handheld} of ${desktop}`)
})

test('zooming out simplifies the focus at every destination and quality without losing coverage',()=>{
  const camera=new PerspectiveCamera(53,1.6,.065,1580)
  for(const {p:[x,z]} of world.city.places){
    const focus=new Vector3(x,world.height(x,z),z)
    const centre=key(Math.floor(x/size),Math.floor(z/size))
    for(const [height,level] of [[entryAltitude,0],[455,1],[maxAltitude,2]] as const){
      camera.position.set(x,focus.y+height,z+height*Math.tan(mapTilt(.7,height)))
      camera.lookAt(focus)
      camera.updateMatrixWorld()
      for(const quality of [0,1,2]){
        const {required,queue}=selectOverlook(world,new Map(),camera,focus,[x,z],quality)
        assert.ok(required.has(centre))
        const page=queue.find(r=>key(r.i,r.j)===centre)
        assert.equal(page?.lod,level)
        assert.equal(page?.architecture,level)
        assert.ok(queue.every(r=>r.lod>=level))
      }
    }
  }
})

test('scaling draw reach shrinks kept pages while preserving every collision anchor cell',()=>{
  for(const p of world.city.places.slice(0,8)){
    const [x,z]=p.p
    for(const quality of [0,1,2]){
      const full=select(world,new Map(),x,z,0,quality)
      const mid=select(world,new Map(),x,z,0,quality,0,Infinity,0,.78)
      const tight=select(world,new Map(),x,z,0,quality,0,Infinity,0,.62)
      const clampedLow=select(world,new Map(),x,z,0,quality,0,Infinity,0,.1)
      const half=select(world,new Map(),x,z,0,quality,0,Infinity,0,.5)
      const clampedHigh=select(world,new Map(),x,z,0,quality,0,Infinity,0,2)
      assert.ok(mid.keep.size<full.keep.size,`quality ${quality}: ${mid.keep.size} < ${full.keep.size}`)
      assert.ok(tight.keep.size<mid.keep.size,`quality ${quality}: ${tight.keep.size} < ${mid.keep.size}`)
      assert.deepEqual([...clampedLow.keep].sort(),[...half.keep].sort())
      assert.deepEqual([...clampedHigh.keep].sort(),[...full.keep].sort())
      for(let i=Math.floor((x-anchor)/size);i<=Math.floor((x+anchor)/size);i++){
        for(let j=Math.floor((z-anchor)/size);j<=Math.floor((z+anchor)/size);j++){
          if(rectDistance(x,z,i,j)<anchor){
            assert.ok(tight.keep.has(key(i,j)),`anchor ${i},${j} kept at reachScale=0.62`)
            assert.ok(half.keep.has(key(i,j)),`anchor ${i},${j} kept at reachScale=0.5`)
          }
        }
      }
    }
  }
})

test('mobile medium streams fewer distant pages while retaining the nearby street',()=>{
  for(const p of world.city.places.slice(0,12)){
    const [x,z]=p.p
    const full=select(world,new Map(),x,z,0,1,0,130)
    const phone=select(world,new Map(),x,z,0,1,0,130,0,streetReach(true,1,1))
    assert.ok(phone.keep.size<full.keep.size)
    for(const r of full.queue)if(r.lod===0)assert.ok(phone.keep.has(key(r.i,r.j)))
  }
  assert.equal(streetReach(false,1,1),1)
  assert.equal(streetReach(true,2,1),1)
  assert.equal(streetReach(true,1,.62),.62)
})

test('driving builds distant crowns along the road even while looking backwards',()=>{
  const drive=(heading:number)=>select(world,new Map(),64,64,Math.PI,1,heading,Infinity,0,1,Infinity,true)
  const walk=select(world,new Map(),64,64,0,1)
  const forward=drive(0),reverse=drive(Math.PI)
  assert.ok(!walk.keep.has(key(0,-5)))
  assert.equal(forward.queue.find(r=>r.i===0&&r.j===-5)?.lod,2)
  assert.ok(!forward.keep.has(key(0,-6)))
  assert.ok(!forward.keep.has(key(5,0)))
  assert.ok(reverse.keep.has(key(0,5)))
  assert.ok(!reverse.keep.has(key(0,-5)))
  const flight=select(world,new Map(),64,64,0,1,0,Infinity,80)
  assert.deepEqual(select(world,new Map(),64,64,0,1,0,Infinity,80,1,Infinity,true),flight)
})

test('drive prefetch leads full crown upgrades and never outranks collision anchors',()=>{
  const pages=new Map([[key(0,-2),{lod:1 as const,architecture:1 as const}]])
  for(const cap of [130,Infinity]){
    const at=(z:number)=>select(world,pages,64,z,0,1,0,cap,0,1,Infinity,true)
    const edge=(cap===130?220:240)-192
    assert.ok(at(edge+10).ahead.some(r=>r.i===0&&r.j===-2))
    const upgrade=at(edge-10).queue.find(r=>r.i===0&&r.j===-2)!
    assert.equal(upgrade.lod,0)
    assert.ok(upgrade.priority>=anchor&&upgrade.priority<urgent)
    assert.ok(!select(world,pages,64,edge-10,0,1,0,cap).queue.some(r=>r.i===0&&r.j===-2))
  }
})

test('a diagonal drive keeps the extra pages confined to the road on phones and desktop',()=>{
  for(const cap of [130,Infinity])for(const scale of [.62,1]){
    const yaw=Math.PI/4
    const walk=select(world,new Map(),0,0,yaw,1,yaw,cap,0,scale)
    const drive=select(world,new Map(),0,0,yaw,1,yaw,cap,0,scale,Infinity,true)
    const extra=drive.queue.filter(r=>!walk.keep.has(key(r.i,r.j)))
    assert.ok(extra.length>0&&extra.length<=6)
    for(const {i,j} of extra){
      assert.ok(i>j)
      assert.ok(Math.abs(i+j+1)*Math.SQRT1_2<1)
    }
    for(const k of walk.keep)assert.ok(drive.keep.has(k))
  }
})

test('road assembly gets the same time per metre at speed despite fewer frames',()=>{
  assert.equal(drivingBudget(0,.1),1.2)
  assert.equal(drivingBudget(0,.1,true),16)
  assert.equal(drivingBudget(0,.02,true),4)
  assert.equal(drivingBudget(42,.1),16)
  assert.equal(drivingBudget(-10,.05),drivingBudget(10,.05))
  for(const hz of [10,20,30,60,90]){
    assert.ok(Math.abs(hz*drivingBudget(36,1/hz)-144)<.001)
  }
})

test('an empty road ahead is built before an upgrade beside the driver',()=>{
  const pages=new Map([[key(1,-1),{lod:1 as const,architecture:1 as const}]])
  const {queue}=select(world,pages,64,32,0,1,0,Infinity,0,1,Infinity,true)
  const priorityAt=(i:number,j:number)=>queue.find(r=>r.i===i&&r.j===j)!.priority
  assert.ok(priorityAt(0,0)<priorityAt(0,-2))
  assert.ok(priorityAt(0,-2)<priorityAt(1,-1))
})

test('resuming a detail upgrade does not grant it the budget of a missing road',()=>{
  assert.equal(drivingBudget(0,1/60,true,true),1.2)
  assert.ok(drivingBudget(0,1/60,true,false)>3)
  assert.equal(drivingBudget(42,.1,true,true),16)
})

test('resuming a distant page cannot turn it into a missing road at the car',()=>{
  assert.equal(drivingBudget(0,1/60,true,false,300),1.2)
  assert.ok(drivingBudget(0,1/60,true,false,32)>3)
  assert.equal(drivingBudget(42,.1,true,false,300),16)
})

test('road catch-up tapers outside collision range without throttling a fast approach',()=>{
  const ahead=drivingBudget(0,1/60,true,false,100)
  assert.ok(ahead>1.2&&ahead<2.5)
  assert.equal(drivingBudget(42,1/60,true,false,100),42*4/60)
})

test('a tighter detail ring lightens the drive but keeps the street under the player',()=>{
  let light=0,heavy=0
  for(const [x,z] of [[64,64],[2,2],[126,64]]){
    const at=(ring:number)=>select(world,new Map(),x,z,0,1,0,130,0,.62,Infinity,true,ring).queue
    const full=at(1),tight=at(.75),near=(list:typeof full)=>list.filter(r=>r.lod===0).length
    assert.equal(tight.length,full.length)
    light+=near(tight);heavy+=near(full)
    for(const r of tight)if(rectDistance(x,z,r.i,r.j)<anchor)assert.equal(r.lod,0)
  }
  // At a corner the four nearest pages stay full either way.
  assert.ok(light<heavy,`${light} of ${heavy} full pages`)
})
