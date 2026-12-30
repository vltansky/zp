import assert from 'node:assert/strict'
import {withBrowser,openGame,jumpTo,shot,settle} from './harness.mjs'

// Ring a buzzer on Sobornyi until a neighbour opens, walk into the hall and
// out again, then into the bookshop next door. Issue #257.
const [out]=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{viewport:{width:640,height:400},query:'qa&reference',hash:'home',idle:true,drain:true,timeout:150000})
  await jumpTo(page,{x:1291.7,z:558.3,yaw:0},undefined,{drain:true,timeout:120000})
  const stand=(x,z)=>page.evaluate(([x,z])=>{
    const d=[...sim.district.doors()].flat().sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0],p=sim.player
    sim.sky.hour=14;sim.sky.set()
    Object.assign(p,{drive:false,x:d.x+1.1*d.nx,z:d.z+1.1*d.nz,yaw:Math.atan2(-d.nx,d.nz),pitch:0})
    p.y=p.world.ground(p.x,p.z)
    return [p.x,p.y,p.z]
  },[x,z])
  const at=()=>page.evaluate(()=>[sim.player.x,sim.player.y,sim.player.z])
  const prompt=text=>page.waitForFunction(t=>{const e=document.getElementById('ride');return !e.hidden&&e.innerText.includes(t)},text,{timeout:60000})
  const inside=on=>page.waitForFunction(on=>!!sim.player.room===on,on,{timeout:60000})
  let before=await stand(1290.96,559.22)
  await prompt('Подзвонити в домофон')
  if(out)await shot(page,out,'buzzer')
  // The software renderer is slow, so the talk runs ahead of the frames.
  const hurry=()=>page.evaluate(()=>{for(let i=0;i<20;i++)sim.ui.door.frame(.1)})
  for(let i=0;i<40&&!await page.evaluate(()=>!!sim.player.room);i++){
    await page.evaluate(()=>sim.ui.door.use())
    await page.waitForTimeout(i?20:1500)
    await hurry()
  }
  await inside(true)
  await settle(page,{frames:3,glazing:false,drain:true})
  if(out)await shot(page,out,'hall')
  await page.keyboard.press('KeyE')
  await inside(false)
  assert.deepEqual(await at(),before)
  before=await stand(1282.2,532.1)
  await prompt('Лексика')
  await page.keyboard.press('KeyE')
  await inside(true)
  await settle(page,{frames:3,glazing:false,drain:true})
  if(out)await shot(page,out,'shop')
  const shop=await at()
  await page.keyboard.down('KeyW')
  try{await page.waitForFunction(([x,z])=>Math.hypot(sim.player.x-x,sim.player.z-z)>1,[shop[0],shop[2]],{timeout:60000})}
  finally{await page.keyboard.up('KeyW')}
  // The counter takes E, a step back gives it to the way out.
  await page.evaluate(()=>{sim.player.yaw+=Math.PI})
  await page.locator('#mode').click()
  await inside(false)
  assert.deepEqual(await at(),before)
  assert.deepEqual(errors,[])
})
