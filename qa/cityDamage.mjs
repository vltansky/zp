import assert from 'node:assert/strict'
import {withBrowser,openGame,jumpTo} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

const servers=await cityServers()
try{
  await withBrowser(async browser=>{
    const x=242.38653215343453,z=-328.9758677161111
    const join=async()=>{
      const {page,errors}=await openGame(browser,{base:servers.dev.url,query:'qa&multiplayer=local&traffic=off',
        init:relayInit(servers.relay.port),waitUntil:'commit',timeout:300000,viewport:{width:640,height:400}})
      await page.waitForFunction(()=>sim.district.damage.managed)
      await jumpTo(page,{x,z:z+7,yaw:0},undefined,{timeout:120000})
      console.log('Joined at the crossing')
      assert.deepEqual(errors,[])
      return page
    }
    const blocked=page=>page.evaluate(([x,z])=>sim.district.obstacle(x,z,.1),[x,z])
    const driver=await join(),observer=await join()
    assert.ok(await blocked(driver)&&await blocked(observer))
    await driver.bringToFront()
    await driver.evaluate(([x,z])=>{
      const p=sim.player
      Object.assign(p,{drive:true,x,z:z+3.1,yaw:0,speed:0,side:0,model:1})
    },[x,z])
    // Wait for the new driving pose to reach the relay before contact.
    await observer.waitForFunction(([x,z])=>sim.ui.others().some(p=>p.drive&&Math.hypot(p.x-x,p.z-z-3.1)<.5),[x,z],{timeout:45000})
    await driver.evaluate(()=>{sim.player.speed=8})
    await observer.waitForFunction(()=>sim.district.damage.snapshot().some(hit=>hit.kind==='sign'),null,{timeout:45000})
    assert.ok(!await blocked(driver)&&!await blocked(observer))
    await observer.close()
    const late=await join()
    assert.equal(await blocked(late),false)
    console.log('Driver, observer and late joiner agree on the opening at the crossing')
  })
}finally{await servers.stop()}
