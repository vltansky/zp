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
    // A mapped lamp faces a glass shop bay. Send a driving approach
    // before contact so the real relay has two velocity samples.
    const lamp=[194.359,-257.1578,-.2400604278]
    const approach=async(page,distance)=>page.evaluate(([x,z,a,d])=>{
      Object.assign(sim.player,{drive:true,x:x-d*Math.sin(a),z:z+d*Math.cos(a),yaw:a,speed:0,side:0,model:1})
    },[...lamp,distance])
    await approach(driver,9)
    await observer.waitForFunction(([x,z])=>sim.ui.others().some(p=>p.drive&&Math.abs(Math.hypot(p.x-x,p.z-z)-9)<.6),lamp,{timeout:45000})
    await driver.bringToFront()
    await driver.evaluate(()=>{sim.player.speed=24})
    const chain=page=>page.waitForFunction(()=>sim.district.damage.snapshot().some(h=>h.kind==='window'&&h.via==='lamp/19436/-25716'),null,{timeout:45000})
    await chain(observer)
    await chain(driver)
    const events=page=>page.evaluate(()=>sim.district.damage.snapshot().filter(h=>h.kind==='lamp'||h.kind==='window'))
    assert.deepEqual(await events(observer),await events(driver))
    await observer.close()
    const late=await join()
    assert.equal(await blocked(late),false)
    await chain(late)
    assert.deepEqual(await events(late),await events(driver))
    console.log('One shared lamp and shop damage chain, including late join')
    console.log('Driver, observer and late joiner agree on the opening at the crossing')
  })
}finally{await servers.stop()}
