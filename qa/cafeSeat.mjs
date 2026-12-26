// Sits at a Dumka terrace chair with E, sips beer with Space and gets up
// with W. Pass an output folder to keep the seated and mid-sip frames.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {withBrowser,openGame,jumpTo,shot,settle} from './harness.mjs'
import {World} from '../src/geography.ts'
import {cafeSeats,nearestSeat} from '../src/cafeSeats.ts'

const [out]=process.argv.slice(2)
const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const seat=cafeSeats(world).find(s=>s.venue==='Думка')
// Approach diagonally through the open end, clear of the wall.
const from=[seat.x-Math.sin(seat.yaw)*.68+Math.cos(seat.yaw)*.75,seat.z+Math.cos(seat.yaw)*.68+Math.sin(seat.yaw)*.75]

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{viewport:{width:960,height:640},console:true})
  await jumpTo(page,{id:'dumka-terrace',name:'Думка',current:'',p:from,target:[seat.x,seat.z],note:''},undefined,{glazing:false,timeout:180_000})
  await page.evaluate(()=>document.body.focus())
  await page.waitForFunction(()=>!document.getElementById('sit').hidden,null,{timeout:5000})
  assert.match(await page.textContent('#sit'),/Сісти/)
  const approach=await page.evaluate(()=>[sim.player.x,sim.player.z])
  await page.keyboard.press('KeyE')
  const seated=await page.evaluate(()=>({seat:sim.player.seat,y:sim.cam.position.y,drink:sim.drink.group.visible}))
  assert.equal(seated.seat?.venue,'Думка')
  // The diagonal approach can put the adjacent booth chair closer.
  // Check the seat at the actual standing point after collision resolution.
  const expected=nearestSeat(world,approach)
  assert.equal(seated.seat.x,expected.x)
  assert.equal(seated.seat.z,expected.z)
  assert.equal(seated.seat.drink,'beer')
  assert.ok(seated.drink)
  await page.waitForFunction(()=>/Ковток пива/.test(document.getElementById('sip').textContent),null,{timeout:5000})
  // Seated eye: 0.76 m over a 0.495 m cushion, well under the standing 1.64 m.
  await page.waitForFunction(()=>Math.abs(sim.cam.position.y-sim.player.seat.y-.76)<.001)
  const eye=await page.evaluate(()=>sim.cam.position.y-sim.world.height(sim.player.x,sim.player.z))
  assert.ok(Math.abs(eye-1.255)<.03,`eye ${eye}`)
  await shot(page,out,'dumka-seated')
  await page.keyboard.press('Space')
  // Software rendering runs slower than real time: wait on game time.
  await page.waitForFunction(()=>sim.drink.raise>.99,null,{timeout:30_000})
  const sipping=await page.evaluate(()=>({raise:sim.drink.raise,level:sim.drink.level}))
  assert.ok(sipping.raise>.9,`raise ${sipping.raise}`)
  const checkGrip=async()=>page.evaluate(()=>{
    const {walker,drink}=sim,g=drink.group
    const at=name=>walker.body.getObjectByName(name).getWorldPosition(g.position.clone())
    const palm=at('hand_r').lerp(at('middle_01_r'),.78)
    return {visible:!!walker.arms?.visible,offset:palm.distanceTo(g.localToWorld(drink.grip.clone()))}
  })
  const grip=await checkGrip()
  assert.ok(grip.visible&&grip.offset<.025,JSON.stringify(grip))
  await shot(page,out,'dumka-sip')
  await page.waitForFunction(()=>sim.drink.raise===0,null,{timeout:30_000})
  const after=await page.evaluate(()=>({raise:sim.drink.raise,level:sim.drink.level,x:sim.player.x}))
  assert.equal(after.raise,0)
  assert.ok(after.level<.95&&after.level>.85,`level ${after.level}`)
  // A toast alone still raises the glass over the table centre.
  await page.waitForFunction(()=>/Будьмо/.test(document.getElementById('cheer').textContent),null,{timeout:5000})
  await page.keyboard.press('KeyG')
  await page.waitForFunction(()=>sim.drink.raise>.99,null,{timeout:30_000})
  const toast=await checkGrip()
  assert.ok(toast.visible&&toast.offset<.025,JSON.stringify(toast))
  await shot(page,out,'dumka-cheers')
  assert.equal(await page.evaluate(()=>sim.drink.cheers),1)
  await page.waitForFunction(()=>sim.drink.raise===0,null,{timeout:30_000})
  // Freeze mid-sip in photo mode and look at the body from the side, as
  // another player at the next table would.
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>sim.drink.raise>.99,null,{timeout:30_000})
  await page.keyboard.press('KeyP')
  await page.evaluate(()=>{
    const s=sim.player.seat,side=s.yaw+Math.PI/2+.5
    sim.cam.position.set(s.x+Math.sin(side)*1.9,s.y+.75,s.z-Math.cos(side)*1.9)
    sim.ui.photo.yaw=Math.atan2(s.x-sim.cam.position.x,sim.cam.position.z-s.z);sim.ui.photo.pitch=-.12
  })
  await page.evaluate(()=>new Promise(r=>{let n=0;const f=()=>++n>6?r(1):requestAnimationFrame(f);f()}))
  assert.ok(await page.evaluate(()=>sim.walker.body.visible),'seated body shows in photo mode')
  await shot(page,out,'dumka-third-person')
  await page.evaluate(()=>{
    const s=sim.player.seat,a=s.yaw+1.02
    sim.cam.position.set(s.x+Math.sin(a)*1.28,s.y+.86,s.z-Math.cos(a)*1.28)
    sim.ui.photo.yaw=a+Math.PI;sim.ui.photo.pitch=-.14
  })
  await settle(page,{glazing:false})
  const contact=await page.evaluate(()=>{
    const {body}=sim.walker,d=sim.drink,g=d.group
    const bone=name=>body.getObjectByName(name).getWorldPosition(g.position.clone())
    const hand=bone('hand_r'),palm=hand.clone().lerp(bone('middle_01_r'),.78)
    const handle=g.localToWorld(d.grip.clone())
    const foam=g.children.find(o=>o.visible).getObjectByName('Foam')
    const p=foam.geometry.attributes.position,levels=[]
    for(let i=p.count/2;i<p.count;i++)levels.push(foam.localToWorld(hand.fromBufferAttribute(p,i)).y)
    // Compare the rendered lip to the near rim independently of the IK
    // target. Vertex 869 is on Sam's lower lip in the full GLB topology.
    const face=body.getObjectByName('Sam_|_anatomical_body')
    const lip=face.getVertexPosition(869,hand.clone()).applyMatrix4(face.matrixWorld)
    const rim=g.localToWorld(hand.clone().set(0,.15,.043))
    return {lips:rim.distanceTo(lip),grip:palm.distanceTo(handle),tilt:Math.max(...levels)-Math.min(...levels)}
  })
  assert.ok(contact.lips<.012&&contact.grip<.025&&contact.tilt<1e-5,JSON.stringify(contact))
  assert.equal(await page.evaluate(()=>sim.walker.arms.visible),false)
  await shot(page,out,'dumka-grip')
  await page.keyboard.press('KeyP')
  await page.waitForFunction(()=>sim.drink.raise===0,null,{timeout:30_000})
  await page.keyboard.down('KeyW');await page.waitForFunction(()=>!sim.player.seat);await page.keyboard.up('KeyW')
  const stood=await page.evaluate(()=>({seat:sim.player.seat,x:sim.player.x,z:sim.player.z,drink:sim.drink.group.visible}))
  assert.equal(stood.seat,undefined)
  assert.equal(stood.drink,false)
  assert.equal(await page.evaluate(()=>sim.walker.arms.visible),false)
  // W also walks towards the table. Check the actual return point before
  // that first step instead of measuring after a machine-dependent delay.
  assert.ok(Math.hypot(stood.x-approach[0],stood.z-approach[1])<.6,'returned to the approach')
  assert.ok(await page.evaluate(()=>sim.player.free(sim.player.x,sim.player.z)))
  assert.deepEqual(errors,[])
  console.log('cafe seat ok',JSON.stringify({contact,grip,toast,eye:+eye.toFixed(3),level:+after.level.toFixed(3)}))
})
