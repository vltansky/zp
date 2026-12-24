import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

// Boards, drives and leaves the motorboat and the helicopter in the built game:
// `node qa/craft.mjs [dir] [file] [phone] [air]`, where air skips the boat. The simulation is stepped between
// drawn frames, because software rendering is far slower than real time.
const args=process.argv.slice(2),air=args.includes('air'),phone=args.includes('phone')
const [dir,file]=args.filter(a=>a!=='air'&&a!=='phone')
if(dir)await mkdir(dir,{recursive:true})
// A software frame over the open city can take longer than the harness allows.
const shot=(page,dir,name)=>dir&&page.screenshot({path:dir+'/'+name+'.png',timeout:180_000})
const view=phone?{viewport:{width:390,height:700},hasTouch:true,isMobile:true}:{viewport:{width:640,height:400}}
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,query:'qa',...view,console:true,maxLength:500,setup:p=>p.setDefaultTimeout(600_000)})
  const draw=(n=4)=>page.evaluate(async n=>{
    sim.district.load(Infinity)
    for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)
  },n)
  const sky=(hour,weather='Clear')=>page.evaluate(([hour,weather])=>{sim.sky.hour=hour;sim.sky.weather=weather;sim.sky.set()},[hour,weather])
  // Steps the player's own tick, which hands the input to the craft.
  const run=(seconds,f,s,lift)=>page.evaluate(([seconds,f,s,lift])=>{
    const p=sim.player
    p.lift=lift
    for(let i=0;i<seconds*30;i++)p.tick(1/30,f,s,false,false,false)
    const {boat,heli,readout}=sim.vessels.craft
    return {readout,x:p.x,z:p.z,yaw:p.yaw,boat:boat.speed,rotor:heli.rotor}
  },[seconds,f,s,lift])
  const cost=label=>page.evaluate(async label=>{
    const t=performance.now()
    for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)
    return {label,frame:Math.round((performance.now()-t)/3),draws:sim.stats.draws,triangles:sim.stats.triangles,pages:sim.district.pages.size}
  },label)
  const beside=kind=>page.evaluate(kind=>{
    // The first berth with a free place to stand next to it.
    const {vessels,player,city}=sim
    for(const m of vessels.craft.markers().filter(m=>m.kind===kind)){
      for(let k=0;k<24;k++){
        const r=kind==='boat'?2.2:3.4,x=m.x+Math.sin(k*.26)*r,z=m.z-Math.cos(k*.26)*r
        if(player.world.wet(x,z)&&!player.world.pierStep(x,z))continue
        sim.jump({...city.places[0],id:'craft',p:[x,z],target:[m.x,m.z]})
        if(vessels.craft.nearby(player)?.kind===kind)return m
      }
    }
  },kind)
  const rows=[]
  const press=()=>page.evaluate(()=>sim.ui.vessels.use())

  await sky(16)
  if(!air){
    assert.ok(await beside('boat'),'a berth can be reached on foot')
    await draw()
    await shot(page,dir,'boat-prompt')
    assert.ok(await press(),'boarded the boat')
    const boat=await run(6,1,.25,0)
    assert.ok(boat.boat>4,'the boat gathers speed: '+boat.boat)
    await draw();await shot(page,dir,'boat-drive')
    await page.evaluate(()=>sim.vessels.craft.leave(sim.player))
    assert.equal(await page.evaluate(()=>sim.vessels.craft.active),'boat','nobody steps off a moving boat')
    // Watch a passing tour boat from the water beside its lane.
    await page.evaluate(()=>{
      const {vessels,player,world}=sim,b=vessels.fleet.boats.filter(b=>b.shown).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0]
      window.tour=b&&{x:b.x,z:b.z,kind:b.route.kind,d:Math.hypot(b.x-player.x,b.z-player.z)}
    })
    console.log('closest vessel',await page.evaluate(()=>window.tour))
  }

  assert.ok(await beside('heli'),'a helicopter can be reached on foot')
  await draw();await shot(page,dir,'heli-prompt')
  rows.push(await cost('ground'))
  assert.ok(await press(),'boarded the helicopter')
  let h=await run(8,0,0,0)
  assert.ok(h.rotor>.94&&h.readout.landed)
  for(const [height,seconds] of [[50,60],[150,60],[300,120]]){
    for(let i=0;i<seconds&&h.readout.altitude<height;i++)h=await run(1,0,0,1)
    assert.ok(Math.abs(h.readout.altitude-height)<25,'climbs to '+height+': '+h.readout.altitude)
    // Several frames build the simplified city, 2 ms each.
    await page.evaluate(async()=>{for(let i=0;i<400&&!sim.vessels.stats?.ready;i++)sim.vessels.frame(sim.cam,sim.sky,.1,performance.now())})
    await draw(5);await shot(page,dir,'heli-'+height)
    rows.push(await cost(height+' m'))
  }
  // Over the dam, by day and at night.
  await page.evaluate(()=>{
    const {heli}=sim.vessels.craft
    heli.x=-1430;heli.z=-1330;heli.yaw=-.5;heli.y=105
    sim.player.tick(1/30,0,0,false,false,false)
  })
  await draw(5);await shot(page,dir,'dam-day')
  await sky(22);await draw(5);await shot(page,dir,'dam-night')
  await sky(19.6);await draw(5);await shot(page,dir,'dam-sunset')
  assert.equal(await page.evaluate(()=>sim.vessels.craft.leave(sim.player)),'air','nobody steps out in the air')
  // Land where it took off.
  await sky(16)
  await page.evaluate(()=>{
    const {craft}=sim.vessels,m=craft.markers().find(m=>m.kind==='heli')
    craft.heli.x=m.x;craft.heli.z=m.z;craft.heli.y=sim.world.height(m.x,m.z)+18
    craft.heli.speed=craft.heli.side=0
  })
  for(let i=0;i<40&&!h.readout?.landed||i<2;i++)h=await run(1,0,0,-1)
  assert.ok(h.readout.landed,'lands on the open ground')
  assert.equal(await page.evaluate(()=>sim.vessels.craft.leave(sim.player)),undefined)
  await draw(3);await shot(page,dir,'heli-left')
  // The middle of the avenue, then the roof of a tall block beside it. Both
  // descents start off the final place and use nothing but the down key.
  const drop=(x,z,up)=>page.evaluate(([x,z,up])=>{
    const {vessels,player,world,sky}=sim,{craft}=vessels,m=craft.markers().find(m=>m.kind==='heli')
    if(!craft.active){player.roof=undefined;player.x=m.x+2;player.z=m.z;player.y=world.height(m.x,m.z);player.speed=0;craft.board(craft.nearby(player),player)}
    Object.assign(craft.heli,{x,z,y:up,yaw:.9,speed:0,side:0,climb:0,rotor:1,landed:false})
    player.tick(1/30,0,0,false,false,false)
    sim.district.update(x,z,player.yaw,sky.quality);sim.district.load(Infinity,true)
    return craft.active
  },[x,z,up])
  const settle=async()=>{
    let r
    for(let i=0;i<40&&!r?.readout?.landed;i++){r=await run(1,0,0,-1);if(i%4===0)await draw(1)}
    return r
  }
  const street=await page.evaluate(()=>{
    const {world}=sim,{edge}=world.street(80,-472,false,true),t=.5
    const x=edge.a[0]+(edge.b[0]-edge.a[0])*t,z=edge.a[1]+(edge.b[1]-edge.a[1])*t
    return {x,z,y:world.height(x,z),name:edge.r.name}
  })
  assert.equal(await drop(street.x,street.z,street.y+30),'heli')
  h=await settle()
  assert.ok(h.readout.landed,'lands in the street')
  console.log('street',street.name,'aside',Math.hypot(h.x-street.x,h.z-street.z).toFixed(1))
  await draw(6);await shot(page,dir,'street-landed')
  assert.equal(await page.evaluate(()=>sim.vessels.craft.leave(sim.player)),undefined)
  await page.evaluate(()=>{const {player:p,vessels}=sim,{heli}=vessels.craft;p.yaw=Math.atan2(heli.x-p.x,p.z-heli.z)})
  await draw(4);await shot(page,dir,'street-left')
  // Move the machine by hand: the walk back to a pad is not part of this check.
  assert.ok(await page.evaluate(()=>sim.vessels.craft.board(sim.vessels.craft.nearby(sim.player),sim.player)))
  const roof=await page.evaluate(()=>{
    const {world}=sim,{air}=sim.vessels.craft
    let best
    for(let x=-250;x<400;x+=6)for(let z=-800;z<-150;z+=6){
      const l=air.landing(x,z,.9,200)
      if(l?.roof&&l.y-world.height(x,z)>(best?.up??12))best={x,z,y:l.y,up:l.y-world.height(x,z)}
    }
    return best
  })
  assert.ok(roof,'a roof takes a landing')
  await drop(roof.x,roof.z,roof.y+22)
  h=await settle()
  assert.ok(h.readout.landed,'lands on the roof')
  await draw(6);await shot(page,dir,'roof-landed')
  assert.equal(await page.evaluate(()=>sim.vessels.craft.leave(sim.player)),undefined)
  await page.evaluate(()=>{sim.player.yaw+=2})
  await run(20,1,0,0)
  const top=await page.evaluate(()=>{const p=sim.player,{heli}=sim.vessels.craft;p.yaw=Math.atan2(heli.x-p.x,p.z-heli.z);return [p.y,heli.y]})
  assert.equal(top[0],top[1],'walks on the roof')
  await draw(6);await shot(page,dir,'roof-walk')
  console.table(rows)
  assert.deepEqual(errors,[])
})
