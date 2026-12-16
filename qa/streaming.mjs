import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const file=process.argv.slice(2).find(a=>!a.startsWith('--'))??'dist/Zaporizhzhia.html'
const traffic=process.argv.includes('--traffic')
const digest=async()=>createHash('sha256').update(await readFile(file)).digest('hex')
const sha=await digest(),errors=[]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.goto(pathToFileURL(file).href+(traffic?'?qa':'?qa&traffic=off'))
  await page.waitForFunction(()=>window.sim?.stats.frames>3&&!sim.district.queue.length)
  const results=await page.evaluate(async()=>{
    const {district:d,player:p,city,world,sky,renderer}=sim
    const frame=()=>new Promise(requestAnimationFrame)
    const idle=async()=>{
      for(let n=0;d.queue.length||d.skyline?.dirty.size;n++){
        if(n>500)throw Error('Stuck streaming')
        await frame()
      }
    }
    await idle()
    const ids=[488555843,160348224,213514944,1388433375,176305112,379527274,379527270,1300740703,
      1300740705,163094766,163086995,808727819,362234210,23549668,23549669,57035332,57035336,
      362227739,162950940,163094769,23566460,379531898,477470208,1442596891,1442596890,723264320,
      29498195,504984636,1082859189,542262042,542262041,195056874,23583427,23583426,23566461,199623510]
    // Start at the car's actual position. The first two turns use only the
    // part of each residential way between our address and the main avenue.
    const roads=new Map(city.roads.map(r=>[r.id,r]))
    const points=[[p.x,p.z],roads.get(31960621).p[0],roads.get(36577543).p[0]]
    const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
    for(const id of ids){
      const road=roads.get(id)
      if(dist(points.at(-1),road.p[0])>.1)throw Error('Broken road sequence at '+id)
      points.push(...road.p.slice(1))
    }
    points.splice(-2)
    let total=0
    const at=points.map((q,i)=>total+=i?dist(q,points[i-1]):0)
    const cl=(x,l,h)=>Math.max(l,Math.min(h,x))
    function pos(d){
      let n=1
      while(n<points.length-1&&at[n]<d)n++
      const a=points[n-1],b=points[n],f=cl((d-at[n-1])/(at[n]-at[n-1]),0,1)
      return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
    }
    const update=d.update,load=d.load,gl=renderer.getContext()
    let start,active,changed,upload=0,row,rows=[],missing=0
    // Resource submission is recorded separately from CPU generation. Driver
    // time inside these calls is observable, GPU execution is asynchronous.
    for(const name of ['bufferData','bufferSubData','texImage2D','texSubImage2D','texStorage2D','generateMipmap']){
      const call=gl[name]
      gl[name]=function(...args){
        const t=performance.now(),v=call.apply(this,args)
        upload+=performance.now()-t
        return v
      }
    }
    d.update=function(...args){
      upload=0
      const old=d.last
      start=performance.now()
      update.apply(d,args)
      changed=old!==d.last
    }
    d.load=function(...args){
      const revision=d.shadowRevision,dirty=d.skyline?.dirty.size,head=d.queue[0]
      load.apply(d,args)
      const cpu=performance.now()-start
      active=changed||!!d.pending||revision!==d.shadowRevision||dirty!==d.skyline?.dirty.size
      row={cpu,head:head&&[head.i,head.j,head.lod],pages:d.shadowRevision-revision}
    }
    function record(){
      if(active||row.cpu>=1)rows.push({...row,upload,combined:row.cpu+upload})
      if(!d.pages.has(Math.floor(p.x/128)*65536+Math.floor(p.z/128)))missing++
    }
    function summary(key){
      const values=rows.map(r=>r[key]).sort((a,b)=>a-b)
      const q=n=>Number(values[Math.ceil(values.length*n)-1]?.toFixed(2))
      return {p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
    }
    const results=[]
    const dam=city.places.find(v=>v.id==='damba')
    const centre=at[points.reduce((best,q,i)=>dist(q,dam.p)<dist(points[best],dam.p)?i:best,0)]
    // Stress the queue at two metres per rendered frame. Keep the teleports
    // separate and count the final drain without adding idle frames.
    for(const [name,from,quality] of [['home',0,1],['damba',centre-500,2]]){
      sky.quality=quality;sky.set();sim.resize()
      const t=performance.now()
      if(from)sim.jump({...dam,id:'route',p:pos(from),target:pos(from+2)})
      const jump=performance.now()-t
      await idle()
      rows=[];missing=0
      const used=d.workerStats.used
      for(let m=from;m<from+1200;m+=2){
        const [x,z]=pos(m),[a,b]=pos(m+1)
        Object.assign(p,{x,z,y:world.ground(x,z,p.y),yaw:Math.atan2(a-x,z-b),speed:0})
        await frame()
        record()
      }
      for(let i=0;d.queue.length||d.skyline?.dirty.size;i++){
        if(i>500)throw Error('Queue failed to drain')
        await frame()
        record()
      }
      results.push({name,from,quality,jump,active:rows.length,missing,worker:d.workerStats.used-used,
        failed:d.workerStats.failed,cpu:summary('cpu'),upload:summary('upload'),combined:summary('combined'),
        worst:rows.sort((a,b)=>b.cpu-a.cpu).slice(0,4)})
    }
    return results
  })
  console.log(JSON.stringify({sha,traffic,results,errors}))
  assert.equal(sha,await digest())
  assert.deepEqual(errors,[])
  for(const r of results){
    assert.ok(!r.failed&&r.worker>0&&r.active>=100&&!r.missing,r.name)
    assert.ok(r.combined.p99<5,r.name+' streaming and upload p99 '+r.combined.p99+' ms')
  }
}finally{await browser.close()}
