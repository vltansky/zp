// Trolleybuses in Chrome: a ZiU-682 is dispatched by the airport-road stops,
// its poles stand on the drawn wire pair and it stops for the player.
// node qa/trolleybuses.mjs [outDir]
import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,shot} from './harness.mjs'

const [out]=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{hash:'plane',query:'qa',viewport:{width:640,height:400},console:true,deviceScaleFactor:1,noRaster:!out})
  await settle(page,{timeout:600_000,glazing:false})
  await page.waitForFunction(()=>sim.traffic.cars.some(c=>c.service?.trolleybus),undefined,{timeout:300_000})
  const lines=await page.evaluate(()=>sim.traffic.cars.filter(c=>c.service?.trolleybus).map(c=>c.service.line.ref))
  console.log('trolleybuses',lines.length,'routes',lines.join(' '))
  // Freeze the nearest one as if at a stop, view it from the kerb side
  // three-quarter front, then broadside from across the street.
  const seed=await page.evaluate(()=>{
    const p=sim.player
    const c=sim.traffic.cars.filter(c=>c.service?.trolleybus).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
    c.speed=0;c.cruise=0
    c.service.atStop=c.service.atStop??-1;c.service.remaining=1e9;c.service.door=1
    return c.seed
  })
  const place=async(name,ahead,across,pitch)=>{
    const ok=await page.evaluate(([seed,ahead,across,pitch])=>{
      const c=sim.traffic.cars.find(c=>c.seed===seed),p=sim.player
      for(const s of [1,-1]){
        const x=c.x+c.u*ahead-c.v*across*s,z=c.z+c.v*ahead+c.u*across*s
        if(!p.free(x,z))continue
        p.x=x;p.z=z;p.y=sim.world.ground(x,z)
        p.yaw=Math.atan2(c.x-x,-(c.z-z));p.pitch=pitch
        sim.cam.fov=62;sim.cam.updateProjectionMatrix()
        return true
      }
    },[seed,ahead,across,pitch])
    if(!ok)return console.log('no free spot for',name)
    await settle(page,{frames:3,glazing:false,timeout:600_000})
    await shot(page,out,name)
  }
  await place('trolleybus-front',16,6,.08)
  await place('trolleybus-side',-2,15,.22)
  // Behind and beside it, looking up the poles to the shoes on the wire.
  await place('trolleybus-poles',-13,5,.38)
  await page.evaluate(seed=>{const c=sim.traffic.cars.find(c=>c.seed===seed);c.service.remaining=0;c.cruise=.8},seed)
  assert.deepEqual(errors,[])
})
