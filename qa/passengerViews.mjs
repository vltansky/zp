import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,settle} from './harness.mjs'
import assert from 'node:assert/strict'
const [dir='dist/passenger-views',file]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
await withBrowser(async browser=>{
 const {page:p,errors}=await openGame(browser,{file,viewport:{width:900,height:600},frames:5,console:true}),views=[]
 await settle(p,{frames:0})
 // Kept local, not settle(): the recorded draw count is read right after the
 // jump's frame +5; settle's extra animation frames change which frame is sampled.
 const wait=n=>p.waitForFunction(n=>sim.stats.frames>n+5&&!sim.district.queue.length&&!sim.glazing.busy,n)
 for(const [name,id,x,z] of [['metal',4126457164,-486.11253,-832.19822],['stal',622289924,1204.66,446.62],['mall',1054380481,1604.53,780.2],['mac',13432089245,-397,-937]]){
  await wait(await p.evaluate(([x,z])=>{
    const {city,jump,stats,sky}=sim
    document.body.classList.add('clean')
    sky.hour=14;sky.set()
    jump({...city.places[0],p:[x,z],target:[x,z-1]},{x,z,yaw:0,pitch:0,fov:45,hour:14})
    return stats.frames
  },[x,z]))
  const ids=await p.evaluate(({id,name})=>{
    // Isolate the passengers after the normal population pass. Vehicle
    // interiors can obscure the lens and gravity changes the reference height.
    sim.fleet.group.removeFromParent()
    sim.player.tick=()=>{}
    window.actors=sim.foot.people.filter(w=>w.stop===id&&!w.seated)
    // The Metalurhiv group covers all four separate hair meshes. An outfit
    // override selects the articulated rig. Other stops keep the scanned models.
    if(name==='metal')for(const w of actors)w.garb=3
    return actors.map(w=>w.seed)
  },{id,name})
  assert.ok(ids.length>=2,name)
  for(const [k,[actor,yaw,d,phase]] of [[0,.18,4.15,.32],[0,-.59,3.4,.69],[0,.45,3.85,.93],[1,-.22,3.9,.5],[1,1,3.7,.36],[0,-.35,17.9,.38],[0,-.35,18.1,.38]].entries()){
    await wait(await p.evaluate(([i,yaw,d,phase])=>{
      const {player,stats,cam,renderer}=sim
      actors.forEach((a,j)=>a.rest=(phase+j*.17)%1)
      const w=actors[i],dx=Math.sin(w.heading+yaw)*d,dz=Math.cos(w.heading+yaw)*d
      Object.assign(player,{vertical:0,x:w.x+dx,z:w.z+dz,y:w.y-.18,yaw:Math.atan2(-dx,dz),pitch:Math.atan2(1*w.scale-1.48,d)})
      cam.fov=2*Math.atan(1.11/d)*180/Math.PI;cam.updateProjectionMatrix()
      renderer.shadowMap.needsUpdate=true
      return stats.frames
    },[actor,yaw,d,phase]))
    const rec=await p.evaluate(()=>{
      const {stats,cam,passers}=sim
      const visible=passers.group.children.filter(c=>c.visible)
      return {cam:cam.position.toArray(),fov:cam.fov,draws:stats.draws,tris:stats.triangles,meshes:visible.map(m=>[m.material.name,m.count]),lost:sim.renderer.getContext().isContextLost()}
    })
    assert(!rec.lost)
    const count=predicate=>rec.meshes.filter(([n])=>predicate(n)).reduce((sum,[,n])=>sum+n,0)
    const heads=count(n=>n.endsWith('.body'))
    if(name==='metal')assert.ok(heads>0,'no articulated passengers')
    else assert.ok(count(n=>n.startsWith('Real | '))>0,'no scanned pedestrians')
    assert.equal(heads,count(n=>n.endsWith('short01')||n.startsWith('Hair | ')))
    const label=name+'-'+k
    views.push({label,ids,...rec})
    await p.screenshot({path:dir+'/'+label+'.png'})
    console.log(label,ids,rec.draws)
  }
 }
 await writeFile(dir+'/report.json',JSON.stringify(views))
 const cuts=new Set(views.flatMap(v=>v.meshes.map(([n])=>n)).filter(n=>n.startsWith('Hair | ')))
 assert.deepEqual(cuts,new Set(['Hair | bob02','Hair | short03','Hair | short04','Hair | ponytail01']))
 assert.deepEqual(errors,[])
})
