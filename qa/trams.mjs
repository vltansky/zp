// Trams on the lines in Chrome: trams appear by the Damba line, move along the
// track, keep their bogies on the rails and stop for the player on the track.
// node qa/trams.mjs [outDir]
import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,shot} from './harness.mjs'

const [out]=process.argv.slice(2)
await withBrowser(async browser=>{
  // Live traffic (no `reference`), so trams are seeded and move.
  const {page,errors}=await openGame(browser,{hash:'damba',query:'qa',viewport:{width:640,height:400},console:true,deviceScaleFactor:1,noRaster:!out})
  await settle(page,{timeout:600_000,glazing:false})
  await page.waitForFunction(()=>sim.trams.trams.length>0,undefined,{timeout:120_000})
  const first=await page.evaluate(()=>sim.trams.trams.map(t=>({seed:t.seed,metres:t.metres,line:t.line?.ref})))
  console.log('trams',first.length,'lines',first.map(t=>t.line).join(' '))
  await page.waitForFunction(()=>sim.stats.frames>0&&sim.trams.trams.some(t=>t.metres>20),undefined,{timeout:300_000})
  // Hold the nearest moving tram as at a stop, stand on the track 25 m ahead
  // of it, a little to the side, facing it; SwiftShader frames take ~0.6 s.
  const view=await page.evaluate(()=>{
    const p=sim.player
    const t=sim.trams.trams.filter(t=>t.speed>1).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
    if(!t)return
    t.dwell=1e9;t.speed=0
    const x=t.front.x+t.u*25-t.v*2.5,z=t.front.z+t.v*25+t.u*2.5
    p.x=x;p.z=z;p.y=sim.world.ground(x,z)
    p.yaw=Math.atan2(t.x-x,-(t.z-z));p.pitch=-.05
    // The Damba arrival keeps a narrow reference lens; use the game's own.
    sim.cam.fov=62;sim.cam.updateProjectionMatrix()
    return {seed:t.seed,x,z}
  })
  assert.ok(view,'no moving tram near the stop')
  await settle(page,{frames:3,glazing:false,timeout:600_000})
  await shot(page,out,'tram-front')
  // Then from the free side, 16 m off its centre, to see the pantograph and bogies.
  const side=await page.evaluate(seed=>{
    const t=sim.trams.trams.find(t=>t.seed===seed),p=sim.player
    for(const s of [1,-1]){
      const x=t.x-t.v*16*s+t.u*3,z=t.z+t.u*16*s+t.v*3
      if(!sim.player.free(x,z))continue
      p.x=x;p.z=z;p.y=sim.world.ground(x,z)
      p.yaw=Math.atan2(t.x-x,-(t.z-z));p.pitch=.12
      return s
    }
  },view.seed)
  if(side){
    await settle(page,{frames:3,glazing:false,timeout:600_000})
    await shot(page,out,'tram-side')
  }
  await page.evaluate(seed=>{const t=sim.trams.trams.find(t=>t.seed===seed);if(t)t.dwell=0},view.seed)
  // Rail contact: the drawn rail head under each bogie, as tramStreet builds it.
  const fit=await page.evaluate(()=>sim.trams.trams.map(t=>{
    const g=(p)=>sim.trams.railTop(p)
    return {front:t.yFront-g(t.front),rear:t.yRear-g(t.rear),grade:(t.yFront-t.yRear)/6.4}
  }))
  for(const f of fit){
    assert.ok(Math.abs(f.front)<.01&&Math.abs(f.rear)<.01,JSON.stringify(f))
    assert.ok(Math.abs(f.grade)<.13,JSON.stringify(f))
  }
  // Step onto the track in front of a tram: it brakes and holds.
  const blocked=await page.evaluate(()=>{
    const t=sim.trams.trams.filter(t=>t.dwell<=0).sort((a,b)=>b.speed-a.speed)[0]
    if(!t)return
    const p=sim.player
    p.x=t.front.x+t.u*12;p.z=t.front.z+t.v*12;p.y=sim.world.ground(p.x,p.z)
    return t.seed
  })
  assert.ok(blocked!==undefined)
  const start=await page.evaluate(()=>sim.stats.frames)
  await page.waitForFunction(([seed,start])=>sim.stats.frames>start+90&&sim.trams.trams.find(t=>t.seed===seed)?.speed<.05,[blocked,start],{timeout:300_000})
  const held=await page.evaluate(seed=>{
    const t=sim.trams.trams.find(t=>t.seed===seed),p=sim.player
    return Math.hypot(t.x-p.x,t.z-p.z)
  },blocked)
  console.log('held at',held.toFixed(1),'m from the player')
  assert.ok(held>7.3,'tram ran into the player')
  await shot(page,out,'tram-held')
  assert.deepEqual(errors,[])
})
