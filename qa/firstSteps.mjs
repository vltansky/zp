import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [dir='dist/firstSteps',file='dist/Zaporizhzhia.html',film]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({viewport:{width:668,height:588}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-512))})
 await page.goto(pathToFileURL(file).href+'?qa&reference')
 const wait=n=>page.waitForFunction(n=>window.sim?.stats.frames>n+2&&!sim.district.queue.length&&!sim.glazing.busy,n)
 await wait(0)
 await wait(await page.evaluate(()=>{
   document.body.classList.add('clean')
   const {jump,city,sky,stats}=sim
   sky.hour=14;sky.set()
   jump({...city.places[0],p:[34,-164],target:[34,-165]},{x:34,z:-164,yaw:0,pitch:0,fov:44,hour:14})
   return stats.frames
 }))
 await page.evaluate(()=>{
   const {player,walker,cam}=sim
   const avatar=Object.assign(Object.create(Object.getPrototypeOf(player)),player)
   const advance=walker.frame.bind(walker)
   walker.frame=()=>{}
   player.tick=()=>{}
   const pos=walker.body.position.clone()
   const legs=['foot_r','foot_l'].map(name=>walker.body.getObjectByName(name))
   window.start=(yaw=0)=>{
     Object.assign(avatar,{x:34,z:-164,yaw,speed:0,side:0,vertical:0,drive:false})
     avatar.y=avatar.world.ground(34,-164,avatar.y)
     walker.resetHeading(yaw)
     for(let i=0;i<60;i++)advance(avatar,true,1/60,0,0)
   }
   window.sample=(dt,f=0,angle=1.43)=>{
     const x=avatar.x,z=avatar.z
     if(dt)avatar.tick(dt,f,0,false,false,false)
     advance(avatar,true,dt,avatar.x-x,avatar.z-z)
     walker.body.updateMatrixWorld(true)
     const feet=legs.map(bone=>bone.localToWorld(pos.set(0,0,0)).toArray())
     const a=angle-avatar.yaw
     player.x=avatar.x+Math.sin(a)*3.28;player.z=avatar.z-Math.cos(a)*3.28
     player.y=avatar.y-.19;player.yaw=Math.atan2(-Math.sin(a),-Math.cos(a));player.pitch=-.174
     cam.fov=37.5;cam.updateProjectionMatrix()
     sim.renderer.shadowMap.needsUpdate=true
     return {x:avatar.x,z:avatar.z,y:avatar.y,feet,motion:walker.motion,frame:sim.stats.frames}
   }
 })
 const results=[]
 for(const [fps,yaw] of [[60,0],[30,.43],[90,-.32]]){
   await page.evaluate(a=>start(a),yaw)
   let rows=[]
   for(let i=0;i<=Math.round(fps*1.5);i++){
     const row=await page.evaluate(([dt,f])=>sample(dt,f),[i?1/fps:0,i<fps*.85?1:0])
     rows.push(row)
     if(fps===60&&(film?i%2===0:[0,4,8,12,16,21,25,34,45,55,66,88].includes(i))){
       await wait(row.frame)
       await page.screenshot({path:dir+'/step-'+i+'.png'})
     }
   }
   const initial=rows[0],at=rows[Math.round(fps*.16)]
   const delta=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
   const drift=Math.max(...rows.slice(0,Math.round(fps*.16)+1).map(r=>delta(r.feet[0],initial.feet[0])))
   const travel=Math.hypot(at.x-initial.x,at.z-initial.z)
   const lift=Math.max(...rows.slice(0,Math.round(fps*.19)+1).map(r=>r.feet[1][1]-r.y-.073))
   const idle=rows.findIndex((r,i)=>i>.85*fps&&r.motion==='Idle')
   assert.ok(idle>0)
   // One shoe should stay planted while the other settles. Measure
   // horizontal motion on the ground plane, independently of slope.
   const settling=rows.slice(idle-1)
   const slip=Math.max(...settling.slice(1).map((row,i)=>fps*Math.min(...row.feet.map((p,k)=>delta(p,settling[i].feet[k])))))
   console.log({fps,drift,travel,lift,slip})
   results.push({fps,drift,travel,lift,slip,rows})
 }
 await writeFile(dir+'/report.json',JSON.stringify(results))
 assert.deepEqual(errors,[])
 for(const {drift,travel,lift,slip} of results){
   assert.ok(travel>.15,'walk blocked')
   assert.ok(drift<.01,'support ankle moved '+drift+' m during takeoff')
   assert.ok(lift>.024,'swing shoe did not clear ground')
   assert.ok(slip<.2,'both ankles slid at '+slip+' m/s during stop')
 }
}finally{await b.close()}