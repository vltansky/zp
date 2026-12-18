import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [dir='dist/stumble',file='dist/Zaporizhzhia.html']=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:900,height:600}}),errors=[],views=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-500))})
 const wait=n=>p.waitForFunction(n=>window.sim?.stats.frames>n+5&&!sim.district.queue.length&&!sim.glazing.busy,n)
 await p.goto(pathToFileURL(file).href+'?qa&reference')
 p.setDefaultTimeout(120000)
 await wait(0)
 await wait(await p.evaluate(()=>{
   const {jump,city,sky,stats}=sim
   document.body.classList.add('clean')
   sky.hour=14;sky.set()
   jump({...city.places[0],p:[34,-164],target:[34,-165]},{x:34,z:-164,yaw:0,pitch:0,fov:45,hour:14})
   return stats.frames
 }))
 await p.evaluate(()=>{
   const {foot,player}=sim
   const w=foot.people.find(a=>!a.waiting&&!a.ride&&!a.edge.crossing)
   const x=34,z=-164
   foot.frame=()=>{};player.tick=()=>{}
   foot.people=[w]
   Object.assign(w,{x,z,y:player.world.ground(x,z),heading:.26,pivot:undefined,starting:false,phase:.2,scale:1,blend:0,speed:0,pause:12})
   // Hold the camera and the path cursor still while sweeping a single
   // contact through the actual pedestrian update at fixed simulation time.
   const delta={x:x-2.3,z,y:w.y,yaw:Math.PI/2,speed:12,side:0,drive:true}
   const step=Object.getPrototypeOf(foot).frame.bind(foot)
   window.strike=()=>foot.vehicleContact(delta,x-1.13,z,.93,w.y)
   window.advance=()=>{delta.x+=.2;if(w.reaction)step(delta,1/60);return [w.x,w.z,w.y,!!w.reaction]}
   window.shot=(a,d)=>{
     const {stats,cam}=sim
     const dx=Math.sin(a)*d,dz=Math.cos(a)*d
     Object.assign(player,{x:x+dx+.68,z:z+dz,y:w.y-.27,vertical:0,yaw:Math.atan2(-dx,dz),pitch:Math.atan2(-.35,d)})
     cam.fov=2*Math.atan(1.39/d)*180/Math.PI;cam.updateProjectionMatrix()
     return stats.frames
   }
 })
 const hit=await p.evaluate(()=>strike())
 // Allow six simulated seconds for the slowest gait to pivot and return,
 // matching the recovery window in vehicleContact.spec.ts.
 let last=0
 for(const [label,n,a,d] of [['touch',0,.1,4],['step',13,.1,4],['brace',24,.1,4],['reverse',24,2.86,4],['near',24,0,17.9],['far',24,0,18.1],['rise',48,.1,4],['recover',85,.1,4],['settle',360,.1,4]]){
   const states=await p.evaluate(k=>Array.from({length:k},()=>advance()),n-last)
   last=n
   await wait(await p.evaluate(([a,d])=>shot(a,d),[a,d]))
   await p.screenshot({path:dir+'/'+label+'.png'})
   views.push({label,states})
 }
 await writeFile(dir+'/states.json',JSON.stringify({hit,views}))
 assert.equal(hit,true)
 const samples=views.flatMap(v=>v.states)
 assert.ok(samples.some(v=>v[3]))
 assert.ok(samples.some(([x,z])=>Math.hypot(x-34,z+164)>.5))
 assert.equal(samples.at(-1)[3],false)
 const [x,z]=samples.at(-1)
 assert.ok(Math.hypot(x-34,z+164)<.001,'walker did not return to the path')
 assert.deepEqual(errors,[])
}finally{await b.close()}
