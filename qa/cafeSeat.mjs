// Sits at a Dumka terrace chair with R, sips beer with Space and gets up
// with W. Pass an output folder to keep the seated and mid-sip frames.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {withBrowser,openGame,jumpTo,shot} from './harness.mjs'
import {World} from '../src/geography.ts'
import {cafeSeats} from '../src/cafeSeats.ts'

const [out]=process.argv.slice(2)
const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const seat=cafeSeats(world).find(s=>s.venue==='Думка')
// Stand a metre behind the chair, looking over it at the table.
const from=[seat.x-Math.sin(seat.yaw)*1.05,seat.z+Math.cos(seat.yaw)*1.05]
const wait=ms=>new Promise(r=>setTimeout(r,ms))

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{viewport:{width:960,height:640},console:true})
  await jumpTo(page,{id:'dumka-terrace',name:'Думка',current:'',p:from,target:[seat.x,seat.z],note:''},undefined,{glazing:false,timeout:180_000})
  await page.evaluate(()=>document.body.focus())
  await page.waitForFunction(()=>!document.getElementById('sit').hidden,null,{timeout:5000})
  assert.match(await page.textContent('#sit'),/Сісти/)
  await page.keyboard.press('KeyR')
  const seated=await page.evaluate(()=>({seat:sim.player.seat,y:sim.cam.position.y,drink:sim.drink.group.visible}))
  assert.equal(seated.seat?.venue,'Думка')
  assert.equal(seated.seat.drink,'beer')
  assert.ok(seated.drink)
  await page.waitForFunction(()=>/Ковток пива/.test(document.getElementById('sip').textContent),null,{timeout:5000})
  // Seated eye: 0.76 m over a 0.495 m cushion, well under the standing 1.64 m.
  const eye=await page.evaluate(()=>sim.cam.position.y-sim.world.height(sim.player.x,sim.player.z))
  assert.ok(Math.abs(eye-1.255)<.03,`eye ${eye}`)
  await shot(page,out,'dumka-seated')
  await page.keyboard.press('Space')
  // Software rendering runs slower than real time: wait on game time.
  await page.waitForFunction(()=>sim.drink.raise>.99,null,{timeout:30_000})
  const sipping=await page.evaluate(()=>({raise:sim.drink.raise,level:sim.drink.level}))
  assert.ok(sipping.raise>.9,`raise ${sipping.raise}`)
  await shot(page,out,'dumka-sip')
  await page.waitForFunction(()=>sim.drink.raise===0,null,{timeout:30_000})
  const after=await page.evaluate(()=>({raise:sim.drink.raise,level:sim.drink.level,x:sim.player.x}))
  assert.equal(after.raise,0)
  assert.ok(after.level<.95&&after.level>.85,`level ${after.level}`)
  // A toast alone still raises the glass over the table centre.
  await page.waitForFunction(()=>/Будьмо/.test(document.getElementById('cheer').textContent),null,{timeout:5000})
  await page.keyboard.press('KeyK')
  await page.waitForFunction(()=>sim.drink.raise>.99,null,{timeout:30_000})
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
  await page.keyboard.press('KeyP')
  await page.waitForFunction(()=>sim.drink.raise===0,null,{timeout:30_000})
  await page.keyboard.down('KeyW');await wait(250);await page.keyboard.up('KeyW')
  const stood=await page.evaluate(()=>({seat:sim.player.seat,x:sim.player.x,z:sim.player.z,drink:sim.drink.group.visible}))
  assert.equal(stood.seat,undefined)
  assert.equal(stood.drink,false)
  assert.ok(Math.hypot(stood.x-seat.x,stood.z-seat.z)>.8,'stood up beside the chair')
  assert.deepEqual(errors,[])
  console.log('cafe seat ok',JSON.stringify({eye:+eye.toFixed(3),level:+after.level.toFixed(3)}))
})
