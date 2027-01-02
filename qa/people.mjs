import {withBrowser,openGame,loadGame} from './harness.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const [dir='dist/people',file]=process.argv.slice(2)
const poses=JSON.parse(readFileSync('qa/trafficViews.json'))
mkdirSync(dir,{recursive:true})
await withBrowser(async b=>{
  const {page:p,errors}=await openGame(b,{noRaster:'runner',file,query:'qa',viewport:{width:1120,height:680},console:true})
  const wait=async(n=0)=>p.waitForFunction(n=>window.sim?.stats.frames>n+7&&!sim.district.queue.length&&!sim.glazing.busy,n)
  await wait()
  // Materials sharing the same Three program key must also emit the
  // same shader source. Otherwise the first visible item decides all dyes.
  const conflicts=await p.evaluate(()=>{
    const shaders=new Map(),mismatches=[]
    for(const {material:m} of sim.passers.group.children){
      if(!m.name.startsWith('Sam |'))continue
      const s={uniforms:{},vertexShader:'',fragmentShader:'#include <map_fragment>'}
      m.onBeforeCompile(s,sim.renderer)
      const key=m.customProgramCacheKey()
      if(shaders.has(key)&&shaders.get(key)!==s.fragmentShader)mismatches.push(m.name)
      shaders.set(key,s.fragmentShader)
    }
    return mismatches
  })
  assert.deepEqual(conflicts,[])
  const snapshot=()=>p.evaluate(()=>[sim.stats.frames,sim.foot.people.map(w=>[w.seed,w.metres])])
  const [first,start]=await snapshot()
  await wait(first+10)
  const [,next]=await snapshot()
  assert.ok(next.some(([s,m])=>start.some(([k,d])=>s===k&&m>d)))
  await p.keyboard.press('c')
  await p.locator('#settings').waitFor()
  const [frame,paused]=await snapshot()
  await wait(frame)
  assert.deepEqual((await snapshot())[1],paused)
  // 623f18f moved the traffic toggle to the Transport tab of the pause menu.
  await p.locator('#tab-transport').click()
  await p.locator('#traffic').uncheck()
  await p.waitForFunction(()=>!sim.foot.people.length&&!sim.passers.group.children.some(m=>m.visible))
  await p.locator('#traffic').check()
  await p.waitForFunction(()=>sim.foot.people.length)
  await loadGame(p,{noRaster:'runner',file})
  await wait()
  const rows=[]
  for(const id of ['pravda','from-entrance','peremohy','sobornyi','hall-106','theatre','station','night-hall-106','pair','damba']){
    const c=poses.find(v=>v.id===id)
    await wait(await p.evaluate(c=>{
      document.body.classList.add('clean')
      const {sky,city,jump,stats}=sim
      sky.hour=c.hour;sky.set()
      jump({...city.places[0],p:[c.x,c.z],target:[c.x+Math.sin(c.yaw),c.z-Math.cos(c.yaw)]},c)
      return stats.frames
    },c))
    const info=await p.evaluate(()=>{
      const {foot,stats}=sim
      const w=foot.people[0]
      if(!w)return
      return {seed:w.seed,f:stats.frames}
    })
    if(info){
      // A synthetic portrait isolates seams in clothes and foot contact.
      // Keep the observer in place so seeding cannot change with the lens.
      for(const [label,a] of [['front',.22],['back',3.48]]){
        const f=await p.evaluate(({seed,a})=>{
          const {player,foot,stats,cam}=sim
          const w=foot.people.find(w=>w.seed===seed)
          const dx=Math.sin(w.heading+a)*2.96,dz=Math.cos(w.heading+a)*2.96
          player.x=w.x+dx;player.z=w.z+dz;player.y=w.y-.22
          player.yaw=Math.atan2(-dx,dz);player.pitch=-.171
          cam.fov=45;cam.updateProjectionMatrix()
          return stats.frames
        },{seed:info.seed,a})
        await wait(f)
        await p.screenshot({path:dir+'/'+id+'-'+label+'.png'})
      }
    }
    await wait(await p.evaluate(c=>{
      const {jump,city,stats}=sim
      jump({...city.places[0],p:[c.x,c.z],target:[c.x+Math.sin(c.yaw),c.z-Math.cos(c.yaw)]},c)
      return stats.frames
    },c))
    const row=await p.evaluate(()=>{
      const {foot,traffic,world,player,district,passers,stats,renderer}=sim
      const shown=passers.group.children.filter(m=>m.visible)
      const n=foot.people.length
      const source=foot.people.map(w=>w.edge.source??'osm')
      let blocked=0,road=0,overlap=0,ms=0,buried=0
      for(let i=0;i<500;i++){
        traffic.frame(player,.04)
        const now=performance.now()
        foot.frame(player,.04)
        ms+=performance.now()-now
        for(const w of foot.people){
          const ride=w.ride,host=ride&&ride.phase!=='approach'?ride.car:undefined
          if(host&&(ride.phase==='aboard'?!host.service.onboard?.includes(w.seed):host.service.entering!==w.seed))overlap++
          const layer=w.edge.crossing?.sample(w.x,w.z)
          if(layer){
            if(Math.abs(w.y-layer.y)>.01)buried++
            if(foot.people.some(o=>o!==w&&Math.abs(w.y-o.y)<1.85&&Math.hypot(o.x-w.x,o.z-w.z)<.60))overlap++
            if(layer.top&&(district.obstacle(w.x,w.z,.3)||traffic.obstacle(w.x,w.z,.31)))blocked++
            continue
          }
          if(traffic.obstacle(w.x,w.z,.31,host))overlap++
          // The seat boards are within the usual 30 cm of the feet. Match
          // errands.elbow only at a real seat, including the step away.
          const spot=w.visit?.spot
          const bench=spot?.kind==='bench'&&spot.seat&&(w.seated||w.edge.errand===.18)&&
            Math.hypot(w.x-spot.x,w.z-spot.z)<.5&&district.obstacle(...spot.seat,.05)
          if(world.wall(w.x,w.z,.3)||world.wet(w.x,w.z)||district.obstacle(w.x,w.z,bench?.18:.3))blocked++
          if(host){
            const e=ride.mount.elements
            const h=(w.x-host.x)*e[4]+(w.y-world.ground(host.x,host.z)-.012)*e[5]+(w.z-host.z)*e[6]
            const deck=host.service.coach?.692:.61
            if(h<-.001||h>deck+.001||(ride.phase==='aboard'&&Math.abs(h-deck)>.001))buried++
          }else if(Math.abs(world.ground(w.x,w.z)-w.y)>.02)buried++
          if(!ride&&world.street(w.x,w.z,false,true).d<1.3)road++
        }
      }
      return {n,source,moving:foot.people.filter(w=>w.metres>8).length,blocked,road,overlap,buried,
        shown:shown.length,triangles:shown.reduce((s,m)=>s+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),
        ms:ms/500,free:player.free(player.x,player.z),gl:renderer.getContext().isContextLost(),f:stats.frames}
    })
    rows.push({id,...row})
    console.log(id,JSON.stringify(row))
    await wait(row.f)
    await p.screenshot({path:dir+'/'+id+'-later.png'})
  }
  writeFileSync(dir+'/audit.json',JSON.stringify({rows,errors},null,2))
  assert.deepEqual(errors,[])
  assert.ok(rows.filter(r=>r.moving>0).length>=6)
  assert.ok(rows.find(r=>r.id==='pravda').source.includes('block'))
  assert.ok(rows.find(r=>r.id==='from-entrance').source.includes('courtyard'))
  assert.ok(rows.every(r=>!r.overlap&&!r.blocked&&!r.buried&&r.free&&!r.gl))
})
