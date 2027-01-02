import {withBrowser,openGame,loadGame} from './harness.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [d='dist/traffic',n='drive',source]=process.argv.slice(2)
mkdirSync(d,{recursive:true})
const q=JSON.parse(readFileSync('qa/trafficViews.json'))
await withBrowser(async b=>{
  // Own handlers, not console:true: the audit keeps console errors truncated to 200 characters.
  const errors=[]
  const {page:p}=await openGame(b,{noRaster:'runner',file:source,query:'qa',viewport:{width:1120,height:680},frames:0,setup:p=>{
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
  }})
  const wait=async(f=0)=>p.waitForFunction(f=>window.sim?.stats.frames>f+8&&!sim.district.queue.length&&!sim.glazing.busy,f)
  await wait()
  const snap=()=>p.evaluate(()=>({f:sim.stats.frames,x:sim.player.x,z:sim.player.z,cars:sim.traffic.cars.map(c=>[c.seed,c.metres]),free:sim.player.free(sim.player.x,sim.player.z),lost:sim.renderer.getContext().isContextLost()}))
  const start=await snap(); await wait(start.f+10); const later=await snap()
  assert.ok(later.cars.some(([k,m])=>m>0&&start.cars.some(([id,v])=>id===k&&m>v)))
  await p.keyboard.press('c')
  await p.locator('#settings').waitFor()
  const paused=await snap()
  await wait(paused.f)
  assert.deepEqual(paused.cars,(await snap()).cars)
  await p.locator('#tab-transport').click()
  await p.locator('#traffic').uncheck()
  // Parked cars share the fleet and remain when moving traffic is off.
  await p.waitForFunction(()=>!sim.traffic.cars.length&&!sim.trams.trams.length)
  const parked=await p.evaluate(()=>({visible:sim.fleet.group.visible,n:sim.fleet.nearby.length}))
  assert.equal(parked.visible,parked.n>0)
  await p.locator('#traffic').check()
  await p.waitForFunction(()=>sim.traffic.cars.length>0&&sim.fleet.group.visible)
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!sim.ui.paused)
  await p.keyboard.down('w');await p.waitForFunction(x=>Math.abs(sim.player.x-x)>1,start.x);await p.keyboard.up('w')
  const drove=await snap()
  console.log('driving',drove.x-start.x,drove.z-start.z,drove.free,drove.lost)
  assert.ok(Math.hypot(start.x-drove.x,start.z-drove.z)>.4&&drove.free&&!drove.lost)
  await p.keyboard.press('f');await p.waitForFunction(()=>!sim.player.drive)
  await p.keyboard.down('w');await wait((await snap()).f+10);await p.keyboard.up('w')
  const walked=await snap()
  assert.ok(Math.hypot(walked.x-drove.x,walked.z-drove.z)>.05&&walked.free&&!walked.lost)
  console.log('live',start.cars.length,drove.x-start.x,drove.z-start.z,walked.x-drove.x,walked.z-drove.z)
  // Reference mode fixes the camera and leaves advancement to the test.
  // Exercise the same traffic model in exact 40 ms slices on all machines.
  await loadGame(p,{noRaster:'runner',file:source,frames:0})
  await wait()
  const out=[]
  // Hold each chassis still while varying distance travelled. A wrong pivot
  // sends the wheel centre around the car instead of spinning it in place.
  const checked=await p.evaluate(()=>{
    const {traffic,fleet,cam}=sim
    const saved=traffic.cars,models=new Set()
    try{
      // The fleet stages parked cars first. Keep their instance counts
      // so each wheel and arch check measures only the injected car.
      traffic.cars=[]
      fleet.update(cam)
      const base=new Map(fleet.group.children.map(m=>[m,m.count]))
      const privateCars=[.1,.3,.5,.7,.8,.9,.96,.99,.77].map(shape=>({shape,seed:0}))
      for(const {shape,seed,bike} of [...privateCars,{shape:.568,seed:63290576},{shape:.711,seed:40137071},{shape:.769,seed:11327013,bike:true}]){
        const car={shape,seed,bike,x:cam.position.x,z:cam.position.z,u:1,v:0,paint:.5,metres:0}
        traffic.cars=[car]
        fleet.update(cam)
        // Lamp sprites and shadow hulls share the pool but have no wheel pivots.
        const parts=fleet.group.children.filter(m=>m.count>(base.get(m)??0)&&m.name&&m.name!=='Traffic lamps'&&m.layers.isEnabled(0))
        // The 2107 shares vertex buffers across parts. Only indexed
        // vertices belong to this wheel, so full buffer bounds are misleading.
        const centers=parts.map(({geometry:g})=>{
          const vertices=g.index?g.toNonIndexed():g
          vertices.computeBoundingBox()
          return vertices.boundingBox.getCenter(cam.position.clone())
        })
        const center=(m,i)=>{
          const matrix=m.matrix.clone()
          m.getMatrixAt(base.get(m)??0,matrix)
          return centers[i].clone().applyMatrix4(matrix)
        }
        // Side view, Warsaw 10 May 2014. Scale the two openings by the
        // 2.16 m wheelbase. The rear wing covers the top of the tyre.
        const shell=parts.find(m=>m.material.name==='ZAZ enamel')
        if(parts[0].name==='ЗАЗ-968М Запорожець'){
          const pos=shell.geometry.attributes.position
          for(const side of [-1,1])for(const [z,height] of [[-1.1625,.611],[.9975,.448]]){
            let lip=Infinity
            for(let i=0;i<pos.count;i++){
              if(pos.getX(i)*side>.685&&Math.abs(pos.getZ(i)-z)<.025)lip=Math.min(lip,pos.getY(i))
            }
            if(Math.abs(lip-height)>.033)throw new Error('968M arch at '+z+' measured '+lip)
          }
        }
        const rest=parts.map(center)
        const stationary=parts.map(m=>{
          const matrix=m.matrix.clone()
          m.getMatrixAt(base.get(m)??0,matrix)
          return matrix
        })
        for(const distance of [.36,.72,4.1]){
          car.metres=distance
          fleet.update(cam)
          let spinning=0
          parts.forEach((part,i)=>{
            const matrix=part.matrix.clone()
            part.getMatrixAt(base.get(part)??0,matrix)
            if(!matrix.equals(stationary[i]))spinning+=part.count-(base.get(part)??0)
            models.add(part.name)
            const drift=rest[i].distanceTo(center(part,i))
            if(drift>.025)throw new Error(part.name+' part moved '+drift+' m')
          })
          if(spinning<(bike?2:4))throw new Error(parts[0].name+' has too few turning wheels')
        }
      }
      return [...models]
    }finally{
      traffic.cars=saved
      fleet.update(cam)
    }
  })
  // Vehicle selection weights change the order in which models first appear.
  assert.deepEqual(new Set(checked),new Set(['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','VAZ-2104','VAZ-2101','Skoda Octavia','ЗАЗ-968М Запорожець','Chevrolet Aveo','Toyota Prius patrol','Peugeot Boxer 103','Road motorcycle']))
  // Away from other cars and trams the player can be the only fleet draw.
  // Keep the city at home and the camera in Dubovyi Hai, outside parked pages.
  await p.evaluate(()=>{
    const {traffic,fleet,trams,player,world}=sim,cam=sim.cam.clone()
    const x=4382,z=4612,y=world.ground(x,z),yaw=153*Math.PI/180
    cam.position.set(x-3,y+3,z-6);cam.lookAt(x,y+1,z)
    const saved=traffic.cars,rails=trams.trams,worn=traffic.worn
    const check=(name,driver)=>{
      fleet.update(cam,undefined,undefined,undefined,false,driver)
      const visible=fleet.group.visible&&fleet.group.children.some(m=>m.visible&&m.count&&m.name&&m.layers.isEnabled(0))
      if(visible!==!!name)throw new Error('Unexpected fleet visibility for '+(name||'empty street'))
    }
    try{
      traffic.cars=[];trams.trams=[];traffic.worn=undefined
      check()
      for(const model of [0,1,2,3,4,5,6,7,10]){
        const borrowed={model,paint:.45,seed:.25,metres:0,parked:false}
        const car={x,y,z,yaw,borrowed,speed:0,roadContact:player.roadContact,compression:0,lean:0,dive:0,steer:0,wheelbase:2.5}
        check('driving '+model,{...car,drive:true})
        check('parked '+model,{...car,drive:false,waiting:car})
      }
      traffic.worn={x,y,z,u:1,v:0,shape:.3,paint:.45,speed:0,metres:0}
      check('mission vehicle')
      traffic.worn=undefined
      check()
    }finally{
      traffic.cars=saved;trams.trams=rails;traffic.worn=worn
      fleet.update(sim.cam)
    }
  })
  for(const id of ['pravda','sobornyi','hall-106','damba','station','night-hall-106','pair']){
    const v=q.find(o=>o.id===id)
    const f=await p.evaluate(c=>{
      const {jump,city,sky,stats}=sim
      document.body.classList.add('clean')
      sky.hour=c.hour;sky.set()
      jump({...city.places[0],p:[c.x,c.z],target:[c.x+Math.sin(c.yaw),c.z-Math.cos(c.yaw)]},c)
      return stats.frames
    },v)
    await wait(f)
    for(let i=0;i<4;i++){
      const state=await p.evaluate(()=>{
        const {traffic:t,player:p,stats,world,renderer,fleet}=sim
        let lost=0,drift=0,stalled=0,max=0,overlap=0,wrong=0
        let ms=0
        for(let k=0;k<180;k++){
          const start=performance.now()
          t.frame(p,.04)
          ms+=performance.now()-start
          if(!p.free(p.x,p.z))lost++
          for(const c of t.cars){
            const {lane:l,x,z}=c
            if(c.speed<.1)stalled++
            if(t.cars.some(o=>{
              if(o===c||Math.abs(o.x-x)>=5||Math.abs(o.z-z)>=5)return false
              return [-1.24,0,1.24].some(d=>[-1.24,0,1.24].some(k=>Math.hypot(o.x+d*o.u-x-k*c.u,o.z+d*o.v-z-k*c.v)<1.939))
            }))overlap++
            // At junctions a side road may be nearer than the wider through lane.
            // Test the union of driveable ribbons before recording a departure.
            let clearance=Infinity
            for(const e of world.near(x,z).edges){
              if(!['primary','secondary','tertiary','unclassified','primary_link','secondary_link','tertiary_link','residential'].includes(e.r.type))continue
              const u=e.b[0]-e.a[0],v=e.b[1]-e.a[1],s=Math.max(0,Math.min(1,((x-e.a[0])*u+(z-e.a[1])*v)/e.len**2))
              clearance=Math.min(clearance,Math.hypot(x-e.a[0]-u*s,z-e.a[1]-v*s)-e.r.w*.5)
            }
            if(clearance>0)drift++
            if(l.road.oneway&&l.u*c.u+l.v*c.v<-.15)wrong++
            max=Math.max(max,clearance)
          }
        }
        const exceed=fleet.group.children.some(c=>c.isInstancedMesh&&c.count>c.instanceMatrix.count)
        return {frame:stats.frames,n:t.cars.length,drift,max,wrong,lost,stalled,overlap,ms:ms/180,gl:renderer.getContext().isContextLost(),exceed}
      })
      await p.waitForFunction(f=>sim.stats.frames>f+1,state.frame)
      await p.screenshot({path:d+'/'+n+'-'+id+'-'+i+'.png'})
      out.push({id,i,...state})
    }
    console.log(id, out.slice(-4).map(s=>[s.n,s.stalled,s.drift,s.max.toFixed(1),s.overlap,s.lost,s.wrong,s.exceed].join('/')).join(' '))
  }
  writeFileSync(d+'/'+n+'-audit.json',JSON.stringify({out,errors},null,2))
  assert.deepEqual(errors,[])
  assert.ok(out.every(s=>s.n>0&&!s.lost&&!s.gl&&!s.overlap&&!s.exceed&&!s.drift&&!s.wrong))
})
