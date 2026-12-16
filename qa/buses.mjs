import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const [out='dist/buses',file='dist/Zaporizhzhia.html']=process.argv.slice(2)
const stops=[
  ['metal',4126457164,-486.11253,-832.19822,3],
  ['stal',622289924,1204.66,446.62,1],
  ['ukraina',1054380481,1604.53,780.20,1],
  ['mcd',13432089245,-397,-937,1]
]
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1080,height:680}})
  const errors=[],results=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.goto(pathToFileURL(file).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const settle=async n=>page.waitForFunction(n=>sim.stats.frames>n+8&&!sim.district.queue.length&&!sim.glazing.busy,n)
  for(const [name,id,x,z,count] of stops){
    const f=await page.evaluate(({id,x,z})=>{
      document.body.classList.add('clean')
      const {city,sky,jump,traffic,stats}=sim
      const {lane,at}=traffic.buses.starts.find(b=>b.id===id)
      const target=[lane.a[0]+at*lane.u,lane.a[1]+at*lane.v]
      sky.hour=14
      sky.set()
      jump({...city.places[0],p:[x,z],target},{yaw:Math.atan2(target[0]-x,z-target[1]),pitch:.045,fov:42})
      return stats.frames
    },{id,x,z})
    await settle(f)
    await page.screenshot({path:out+'/'+name+'-arrival.png'})
    // Exercise the streamed page blockers as well as the static world.
    // Advance both simulations together, preserving the fixed physics step.
    const report=await page.evaluate(id=>{
      const {traffic,player,foot,stats,renderer}=sim
      const rank=traffic.cars.filter(c=>c.service?.atStop===id)
      const passengers=foot.people.filter(person=>person.stop===id)
      const waiting=passengers.length
      const seated=passengers.filter(person=>person.seated)
      const starts=new Map(seated.map(w=>[w,[w.x,w.z]]))
      const aboard=new Set()
      let slide=0,overlap=0
      const boarding=rank.every(c=>c.service.door===1&&c.speed===0)
      let openMoving=0
      for(let i=0;i<850;i++){
        traffic.frame(player,.04)
        foot.frame(player,.04)
        for(const c of traffic.cars)if(c.service?.door>0&&c.speed>0)openMoving++
        for(const w of passengers){
          if(!foot.people.includes(w))continue
          const ride=w.ride,host=ride&&ride.phase!=='approach'?ride.car:undefined
          if(host){
            if(!rank.includes(host)||host.service[ride.phase==='aboard'?'onboard':'entering']!==w.seed)overlap++
            if(ride.phase==='aboard')aboard.add(w.seed)
            else if(host.speed||host.service.door<.99)openMoving++
          }
          if(traffic.obstacle(w.x,w.z,.31,host)||sim.world.wall(w.x,w.z,.3)||sim.district.obstacle(w.x,w.z,.3))overlap++
          if(w.seated){
            const [x,z]=starts.get(w)
            slide=Math.max(slide,Math.hypot(w.x-x,w.z-z))
          }
        }
      }
      renderer.shadowMap.needsUpdate=true
      return {waiting,boarding,aboard:aboard.size,openMoving,slide,overlap,bench:seated.map(w=>w.metres),metres:rank.map(c=>c.metres),frame:stats.frames}
    },id)
    results.push({name,...report})
    await settle(report.frame)
    await page.screenshot({path:out+'/'+name+'-departure.png'})
    console.log(name,report.metres.map(Math.round),report.waiting)
    assert.equal(report.metres.length,count,name+' missing vehicle')
    assert.ok(report.boarding&&report.metres.every(d=>d>4),name+' failed to depart')
    assert.ok(report.aboard>=1,name+' no boarding')
    assert.equal(report.openMoving,0)
    assert.ok(report.waiting>=2&&report.bench.length===1,name+' missing waiting passengers')
    assert.equal(report.slide,0)
    assert.equal(report.overlap,0)
    assert.ok(report.bench[0]>1,name+' bench exit blocked')
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/report.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
