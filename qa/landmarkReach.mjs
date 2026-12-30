// Tall blocks beyond the load radius stay on the horizon away from the river.
// Usage: node qa/landmarkReach.mjs [html] [out-dir] [ids,...]
import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,shot} from './harness.mjs'

const [file,out,only]=process.argv.slice(2)
// Inland views must keep ground below distant walls even outside the shore mask.
const views=[['home',0],['plane',Math.PI],['metalurh',-.6],['industry',.6],['cross',0]]
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,hash:'home',viewport:out?{width:1120,height:680}:{width:480,height:300},console:true,frames:6})
  for(const [id,yaw] of views.filter(([id])=>!only||only.split(',').includes(id))){
    // The skyline is one mesh for the whole map, so the count needs no
    // streamed pages. Screenshots wait for the neighbourhood to load.
    await page.evaluate(([id,yaw])=>{
      const {sky}=sim;sky.hour=8;sky.weather='Clear';sky.quality=1;sky.set();sim.resize()
      sim.jump(sim.city.places.find(p=>p.id===id),{yaw,pitch:.05,fov:62})
    },[id,yaw])
    if(out)await settle(page,{glazing:false,timeout:900_000})
    else await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
    const state=await page.evaluate(()=>{
      const {sky,cam}=sim,towers=sky.scene.getObjectByName('distant-skyline'),shore=sky.scene.getObjectByName('distant-shore')
      const pos=towers?.geometry.getAttribute('position'),edge=[315,475,640][sky.quality]+120
      const yaw=Math.atan2(-cam.matrixWorld.elements[8],cam.matrixWorld.elements[10])
      let ahead=0
      // Count wall corners past the faded edge inside the horizontal view.
      // The vertex buffer stores the whole city. Only submitted indices count.
      const active=towers?.geometry.index.array.subarray(0,towers.geometry.drawRange.count)
      if(pos)for(const i of new Set(active)){
        const dx=pos.getX(i)-cam.position.x,dz=pos.getZ(i)-cam.position.z,d=Math.hypot(dx,dz)
        if(d<edge||d>3460)continue
        const a=Math.atan2(dx,-dz)-yaw
        if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.5)ahead++
      }
      // Drawn only if every ancestor is visible and the shader does not fade it out.
      let shown=!!towers
      for(let o=towers;o;o=o.parent)shown&&=o.visible
      shown&&=towers.material.uniforms.strength.value>.5
      return {skyline:shown,ground:shore?.visible&&shore.material.uniforms.strength.value===1,ahead}
    })
    console.log(id,state)
    await shot(page,out,id)
    assert.ok(state.skyline,`${id}: skyline shown inland`)
    assert.ok(state.ground,`${id}: distant terrain under the skyline`)
    assert.ok(state.ahead>0,`${id}: tall blocks lie ahead past the load radius`)
  }
  for(const weather of ['Mist','Rain']){
    const hidden=await page.evaluate(w=>{sim.sky.weather=w;sim.sky.set();return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const towers=sim.sky.scene.getObjectByName('distant-skyline')
      r(towers.visible||sim.sky.scene.getObjectByName('distant-shore').visible)
    })))},weather)
    assert.equal(hidden,false,weather)
  }
  assert.deepEqual(errors,[])
})
