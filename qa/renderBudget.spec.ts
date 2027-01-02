import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {FrameBudget,RetinaBudget} from '../src/frameBudget.ts'
import {SkylineBatches} from '../src/skylineBatches.ts'
import {sunCascade} from '../src/sunCascade.ts'

function feed(b:FrameBudget,n:number,dt:number,active=true){
  let changes=0
  for(let i=0;i<n;i++)if(b.sample(dt,active))changes++
  return changes
}

// A frame that waits for pixels gets shorter with the picture. The processor
// part does not, so no resolution cut can shorten it.
function play(b:FrameBudget,seconds:number,cpu:number,gpu:number){
  let blurred=0,time=0
  for(let t=0;t<seconds;){
    const dt=cpu+gpu*b.scale**2
    t+=dt;time+=dt
    if(b.scale<1)blurred+=dt
    b.sample(dt)
  }
  return {blurred:blurred/time}
}

test('a busy processor keeps the picture sharp because fewer pixels cannot help',()=>{
  for(const cpu of [.040,.047,.080,.2]){
    const b=new FrameBudget()
    play(b,8,cpu,.001)
    assert.equal(b.scale,1,'scale after '+cpu)
    assert.ok(b.reduced)
    // Later retries are rare, short and rarer each time.
    const {blurred}=play(b,120,cpu,.001)
    assert.ok(blurred<.12,cpu+' blurred for '+blurred)
  }
})

test('a phone limited by pixels still trades them for speed',()=>{
  for(const gpu of [.045,.08,.3]){
    const b=new FrameBudget()
    play(b,8,.004,gpu)
    assert.ok(b.scale<=.82,'scale for '+gpu)
    let low=0,n=0
    for(let t=0;t<120;n++){const dt=.004+gpu*b.scale**2;t+=dt;if(b.scale<1)low++;b.sample(dt)}
    assert.ok(low/n>.85,gpu+' low for '+low/n)
  }
})

test('a wrong verdict costs a pixel-limited phone only moments',()=>{
  // The cut happens while loading is cheap to draw, then the pixels get heavy.
  for(const [cpu,gpu] of [[.04,.001],[.1,.001],[.004,.045]]){
    const b=new FrameBudget()
    play(b,4,cpu,gpu)
    let slow=0
    for(let t=0;t<40;){const dt=.02+.06*b.scale**2;t+=dt;if(b.scale===1)slow+=dt;b.sample(dt)}
    assert.ok(slow<5,`${cpu}/${gpu} full size for ${slow}`)
  }
  // The same change late, when the wait between attempts has grown long.
  const b=new FrameBudget()
  play(b,200,.05,.001)
  play(b,8,.02,.08)
  assert.ok(b.scale<.75)
})

test('slow loading does not leave a processor-limited phone blurred',()=>{
  const b=new FrameBudget()
  play(b,6,.15,.05)
  play(b,12,.06,.001)
  assert.equal(b.scale,1)
})

test('a scene that became lighter gets its pixels back even below the recovery rate',()=>{
  const b=new FrameBudget()
  play(b,6,.004,.08)
  assert.ok(b.scale<1)
  play(b,60,.0355,.0001)
  assert.equal(b.scale,1)
})

test('steady fast frames earn a sharper picture and slower ones give it back',()=>{
  const b=new FrameBudget(1.27)
  play(b,4,.0167,0)
  assert.equal(b.scale,1)
  // Half of the extra pixels first, the rest once those have held.
  play(b,3,.0167,0)
  assert.equal(b.scale,1.135)
  play(b,14,.0167,0)
  assert.equal(b.scale,1.27)
  assert.ok(!b.reduced)
  // One slower window is a street being built. Two return the normal size
  // before effects go.
  feed(b,60,.0167)
  feed(b,240,.0167)
  feed(b,30,.0215)
  assert.equal(b.scale,1.27)
  feed(b,30,.0215)
  assert.equal(b.scale,1)
  assert.ok(!b.reduced)
  // A 120 Hz screen loses frames well under the 60 Hz limits.
  const fast=new FrameBudget(1.27)
  play(fast,9,.0043,.0042)
  assert.equal(fast.scale,1)
  // Without a higher ceiling nothing changes.
  const plain=new FrameBudget()
  assert.equal(feed(plain,3000,1/60),0)
})

test('sustained driving load reduces shadows before deeper resolution cuts',()=>{
  for(const dt of [.05,.10,.30]){
    const b=new FrameBudget()
    let n=0
    while(!b.reduced&&n<24){b.sample(dt);n++}
    assert.ok(n*dt<=1.5&&b.reduced)
    assert.equal(b.scale,1)
    play(b,6,0,dt*2)
    assert.ok(b.scale>=.55&&b.scale<.75)
    b.reset()
    assert.equal(b.scale,1)
    assert.ok(!b.reduced)
  }
})

test('mixed vsync misses get one cut, stable 40 fps keeps full quality and isolated stalls never lower quality',()=>{
  assert.equal(feed(new FrameBudget(),600,.025),0)
  const b=new FrameBudget()
  for(let i=0;i<8;i++){feed(b,40,1/60);b.sample(.3)}
  assert.equal(b.scale,1)
  for(let i=0;i<300;i++){b.sample(1/60);b.sample(1/30)}
  // 40 frames a second on average, and fewer pixels do not help.
  assert.ok(b.reduced&&b.scale===1)
})

test('a 20 fps card reaches a playable rate and full effects return within twelve seconds',()=>{
  const b=new FrameBudget()
  play(b,10,.004,.05)
  assert.ok(.004+.05*b.scale**2<.0235,'frame at '+b.scale)
  feed(b,55*12,1/55)
  assert.equal(b.scale,1)
  assert.equal(b.reduced,false)
})

test('a screen paced at 30 fps keeps its pixels and streets, a severe slowdown can still recover',()=>{
  // Battery saving on an iPhone. Script has time to spare, so nothing is slow.
  const b=new FrameBudget()
  let blurred=0
  for(let i=0;i<30*120;i++){b.sample(1/30,true,.008);if(b.scale<1)blurred++}
  assert.ok(blurred<30*8,'blurred for '+blurred)
  assert.equal(b.relief.parts,0)
  play(b,12,.004,.16)
  assert.equal(b.scale,.60)
  feed(b,60*20,1/60)
  assert.equal(b.scale,1)
  assert.equal(b.reduced,false)
})

test('menu, hidden and paused intervals discard partial pressure and the first resumed delta',()=>{
  const b=new FrameBudget()
  for(let i=0;i<20;i++){
    feed(b,3,.10)
    feed(b,15,.3,false)
    b.sample(3)
  }
  assert.equal(b.scale,1)
  play(b,3,.004,.1)
  const floor=b.scale
  feed(b,900,1/60,false)
  assert.equal(b.scale,floor)
  assert.equal(feed(b,90,1/60),0)
  assert.equal(feed(b,60,1/60),1)
  assert.ok(b.scale>floor&&b.scale<1)
  feed(b,2200,1/60)
  assert.equal(b.scale,1)
})

test('failed recovery backs off before retrying an expensive tier',()=>{
  const b=new FrameBudget()
  play(b,5,.004,.1)
  while(!feed(b,1,1/60));
  assert.equal(feed(b,11,.05),1)
  assert.equal(feed(b,900,1/60),0)
  assert.equal(feed(b,380,1/60),1)
  // The next failure doubles the wait.
  assert.equal(feed(b,11,.05),1)
  assert.equal(feed(b,60*38,1/60),0)
})

test('distant batch retains per-object culling and restores survivors on promotion',()=>{
  const scene=new T.Scene(),batches=new SkylineBatches(scene)
  const material=new T.MeshStandardMaterial()
  function tile(i:number){
    const group=new T.Group()
    const mesh=new T.Mesh(new T.PlaneGeometry().translate(i*128,0,0),material)
    mesh.receiveShadow=true
    group.add(mesh)
    return {mesh,leave:batches.join(i,0,group)}
  }
  const a=tile(0),b=tile(1),c=tile(4)
  batches.flush()
  const batch=scene.children[0] as T.BatchedMesh
  assert.ok(batch.perObjectFrustumCulled)
  assert.equal(batch.instanceCount,2)
  assert.equal(a.mesh.visible,false)
  assert.equal(c.mesh.visible,true)
  b.leave()
  assert.equal(a.mesh.visible,true)
  assert.equal(scene.children.length,0)
  a.leave();c.leave()
  batches.flush()
  assert.equal(scene.children.length,0)
})

test('distant shadow waits for settled tiles and switches off with the preset',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  scene.add(sun)
  const cascade=sunCascade(scene),eye=new T.Vector3(),dir=new T.Vector3(0,1,0)
  const far=scene.children[1] as T.DirectionalLight
  cascade.set(sun,true)
  assert.ok(far.visible)
  cascade.frame(eye,dir,1,true)
  far.shadow.needsUpdate=false
  cascade.frame(eye,dir,2,false)
  assert.equal(far.shadow.needsUpdate,false)
  cascade.frame(eye,dir,2,true)
  assert.equal(far.shadow.needsUpdate,true)
  // Reduced mode widens the far-shadow snap grid so short steps skip rebuilds.
  far.shadow.needsUpdate=false
  cascade.frame(new T.Vector3(20,0,0),dir,2,true,false,true)
  assert.equal(far.shadow.needsUpdate,false)
  cascade.set(sun,0)
  assert.equal(far.visible,false)
})

test('mobile reduced mode widens the far-cascade grid to 96 m and follows it gradually while streets stream',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  scene.add(sun)
  const cascade=sunCascade(scene,true),dir=new T.Vector3(0,1,0)
  const far=cascade.shadow.light
  cascade.set(sun,1024)
  assert.equal(far.visible,true)
  cascade.frame(new T.Vector3(0,0,0),dir,1,true,true,true)
  far.shadow.needsUpdate=false
  // Within the 96 m grid hold window (60 m) and 32 m rise hold (20 m): no rebuild.
  cascade.frame(new T.Vector3(55,19,0),dir,1,true,false,true)
  assert.equal(far.shadow.needsUpdate,false)
  assert.equal(far.target.position.x,0)
  // The queue can stay busy for a whole drive. Waiting for it would uncover
  // the street ahead and end in one synchronous redraw.
  cascade.frame(new T.Vector3(70,0,0),dir,1,false,false,true)
  assert.equal(far.shadow.needsUpdate,true)
  assert.equal(cascade.shadow.gradual,true)
  assert.equal(far.target.position.x,96)
  // Jumps (step > 1) and whole updates still refresh immediately even while unsettled.
  far.shadow.needsUpdate=false
  cascade.frame(new T.Vector3(290,0,0),dir,1,false,false,true)
  assert.equal(far.shadow.needsUpdate,true)
  assert.equal(cascade.shadow.gradual,false)
  assert.equal(far.target.position.x,288)
  far.shadow.needsUpdate=false
  cascade.frame(new T.Vector3(384,0,0),dir,1,false,true,true)
  assert.equal(far.shadow.needsUpdate,true)
  assert.equal(cascade.shadow.gradual,false)
  assert.equal(far.target.position.x,384)
  // Keeping cached maps on reduced toggle avoids a synchronous rebuild spike.
  far.shadow.map={} as T.WebGLRenderTarget
  far.shadow.needsUpdate=false
  cascade.set(sun,1024,true)
  assert.equal(far.shadow.needsUpdate,false)
  assert.equal(far.visible,true)
})

test('a fast screen that cannot show every pixel keeps half of the extra ones',()=>{
  const b=new FrameBudget(1.77)
  // Vsync at 120 Hz: the full size misses every second refresh, half fits.
  const seen=new Set<number>()
  let longest=0,since=0
  for(let i=0;i<120*400;i++){
    const dt=b.scale>1.5?1/60:1/120
    b.sample(dt)
    seen.add(+b.scale.toFixed(2))
    since=b.scale>1.5?since+dt:0
    longest=Math.max(longest,since)
  }
  assert.deepEqual([...seen],[1,1.39,1.77])
  assert.equal(+b.scale.toFixed(2),1.39)
  assert.ok(longest<2.5,'the slow size leaves within two and a half seconds')
  assert.equal(b.reduced,false)
})

test('the stall of the switch itself does not end the sharper picture',()=>{
  const b=new FrameBudget(1.77)
  while(b.scale===1)b.sample(1/120)
  for(let i=0;i<6;i++)b.sample(.06)
  feed(b,120*60,1/120)
  assert.equal(b.scale,1.77)
})

test('a card far too weak for the pixels gives them back in about a second',()=>{
  const b=new FrameBudget(1.77)
  while(b.scale===1)b.sample(1/60)
  let time=0
  while(b.scale>1&&time<9){b.sample(.05);time+=.05}
  assert.ok(time<1.3,`${time.toFixed(1)} s`)
  assert.equal(b.reduced,false)
})

test('the lock to 60 on a 120 Hz screen keeps the sharper picture',()=>{
  const b=new FrameBudget(1.77),run=(seconds:number,dt:number,locked:boolean)=>{
    for(let t=0;t<seconds;t+=dt){b.pace(locked);b.sample(dt)}
  }
  run(20,1/120,false)
  assert.equal(b.scale,1.77)
  // A busy street locks. A try at 120 that ends in the lock changes nothing.
  run(30,1/60,true)
  assert.equal(b.scale,1.77)
  run(1.5,1/110,false)
  run(30,1/60,true)
  assert.equal(b.scale,1.77)
  // When 120 would hold without the extra pixels, frames win over sharpness.
  run(5,1/90,false)
  assert.ok(b.scale<1.77)
  // The lock is a fresh start for a picture that was refused at 120 Hz.
  run(20,1/60,true)
  assert.equal(b.scale,1.77)
})

test('a reduced start recovers resolution with stable fast frames',()=>{
  const budget=new FrameBudget()
  budget.startReduced()
  assert.ok(budget.reduced&&budget.scale<1)
  assert.equal(budget.relief.reach,1)
  feed(budget,1000,1/60)
  assert.equal(budget.scale,1)
  assert.equal(budget.reduced,false)
})

test('a street that is heavy behind the loading screen opens light, and a fast one in full',()=>{
  const fast=new FrameBudget()
  assert.equal(fast.startFor(.02),false)
  assert.deepEqual(fast.steps,[0,0])
  const slow=new FrameBudget()
  assert.equal(slow.startFor(.04),true)
  // Relief above one would also hide players and thin out traffic.
  assert.deepEqual(slow.steps,[4,1])
  feed(slow,1500,1/60)
  assert.deepEqual(slow.steps,[0,0],'a wrong guess does not last')
})

test('startFor restores sharp pixels when cutting resolution did not shorten frames',()=>{
  const cpuBound=new FrameBudget()
  assert.equal(cpuBound.startFor(.04),true)
  assert.equal(cpuBound.scale,.70)
  // Cutting resolution cannot shorten a 40 ms CPU-bound frame; restore scale=1
  // instead of climbing to step 5 (0.60) and staying permanently blurred.
  play(cpuBound,6,.040,.001)
  assert.equal(cpuBound.scale,1)
})

test('30 Hz battery pacing with small jitter stays sharp and never exhausts to low',()=>{
  const b=new FrameBudget()
  let blurred=0
  for(let i=0;i<30*30;i++){
    const dt=i%11===0?.0365:1/30
    b.sample(dt,true,.008)
    if(b.scale<1)blurred++
  }
  assert.equal(blurred,0,'30 Hz pacing with light script must not cut resolution')
  assert.equal(b.exhausted,false,'30 Hz pacing must not trigger low preset fallback')
  // Even if startup gauge jumped to step 4, steady 30 Hz pacing restores sharp pixels.
  const started=new FrameBudget()
  assert.equal(started.startFor(.04),true)
  for(let i=0;i<30*3;i++)started.sample(1/30,true,.008)
  assert.equal(started.scale,1)
})

test('a busy processor drops small parts and distant streets, and gets them back',()=>{
  const b=new FrameBudget()
  assert.deepEqual(b.relief,{reach:1,ring:1,parts:0})
  const run=(seconds:number,cpu:number)=>{for(let t=0;t<seconds;t+=Math.max(cpu,1/60))b.sample(Math.max(cpu,1/60),true,cpu*.9)}
  // Measured script time names the processor at once, before any blur.
  run(3,.05)
  assert.equal(b.scale,1)
  assert.ok(b.relief.parts>0)
  run(5,.05)
  assert.equal(b.relief.reach,.5)
  assert.ok(b.relief.ring<1)
  // A heavy moment leaves no trace.
  run(16,.005)
  assert.deepEqual(b.relief,{reach:1,ring:1,parts:0})
  assert.equal(b.reduced,false)
  // Without a script time the same verdict comes from a cut that did not help.
  const blind=new FrameBudget()
  play(blind,12,.055,.001)
  assert.equal(blind.scale,1)
  assert.equal(blind.relief.reach,.5)
  // A card short of pixels trades those and keeps the whole street.
  const gpu=new FrameBudget(1,true)
  for(let t=0;t<12;){const dt=.004+.05*gpu.scale**2;t+=dt;gpu.sample(dt,true,.004)}
  assert.ok(gpu.scale<1)
  assert.equal(gpu.relief.reach,1)
  b.reset()
  assert.equal(b.relief.reach,1)
})

test('a card too weak for the smallest picture also gets a lighter street',()=>{
  const b=new FrameBudget(1,true)
  for(let t=0;t<30;){const dt=.02+.06*b.scale**2;t+=dt;b.sample(dt,true,.006)}
  assert.equal(b.scale,.60)
  assert.equal(b.relief.reach,.5)
})

test('high DPI waits for steady 60 Hz and backs off if the trial halves FPS',()=>{
  const b=new FrameBudget(1.77)
  feed(b,55*20,1/55)
  assert.equal(b.scale,1)
  for(let i=0;i<480&&b.scale===1;i++)b.sample(1/60)
  assert.ok(b.scale>1)
  feed(b,33,1/30)
  assert.equal(b.scale,1)
  assert.equal(b.reduced,false)
  feed(b,60*140,1/60)
  assert.equal(b.scale,1.77)
})

test('retina high recovers after each drive, including reverse and brief stops',()=>{
  const b=new RetinaBudget()
  const cruise=(frames:number,speed:number,dt=1/60)=>{
    let changes=0
    for(let i=0;i<frames;i++)if(b.sample(dt,speed,false))changes++
    return changes
  }
  for(const speed of [12,-8,24]){
    assert.equal(cruise(180,0),1)
    assert.equal(b.native,true)
    assert.equal(cruise(1,speed),1)
    assert.equal(cruise(90,0),0)
    assert.equal(cruise(60,speed),0)
    assert.equal(b.native,false)
  }
  assert.equal(cruise(180,0),1)
  // A partial window may already contain fast frames. Two windows cover any phase.
  assert.equal(cruise(60,0,.033),1)
  assert.equal(b.native,false)
  assert.equal(cruise(150,0),0)
  assert.equal(cruise(150,0),1)
  assert.equal(b.sample(.016,0,true),true)
  assert.equal(b.native,false)
})

test('native 45 Hz cadence leaves the base effects budget intact',()=>{
  const b=new RetinaBudget(),base=new FrameBudget()
  for(let i=0;i<150;i++)b.sample(1/60,0,false)
  for(let i=0;i<600;i++){
    const dt=i%3===2?1/30:1/60
    base.sample(dt,!b.native)
    b.sample(dt,0,base.reduced)
    assert.ok(b.native&&!base.reduced)
  }
})

test('retina high returns after a 52 Hz drive but waits at 40 Hz',()=>{
  const b=new RetinaBudget()
  for(let i=0;i<100;i++)b.sample(.025,0,false)
  assert.equal(b.native,false)
  for(let i=0;i<3;i++){
    b.sample(.02,5,false)
    assert.equal(b.native,false)
    for(let j=0;j<106;j++)b.sample(j%2?.017:.0215,0,false)
    for(let j=0;j<150;j++)b.sample(.027,0,false)
    assert.equal(b.native,true)
  }
})

test('update-bound mobile frames relieve load at step 0 without blurring pixels first',()=>{
  const b=new FrameBudget(1,true)
  for(let i=0;i<20;i++)b.sample(.042,true,.038,.032)
  assert.ok(b.reliefLevel>=1,'update-bound frames raise relief')
  assert.equal(b.scale,1,'keeps native scale while update-bound')
  assert.equal(b.reduced,false,'does not drop effects just because simulation was slow')
})
