import {visitPlace} from './placeMenu.mjs'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {gateSide,binCenters,leftApproach,second,square} from '../src/blockLayout.ts'
import {insideWalk} from '../src/paths.ts'

const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
await mkdir(new URL('../dist/validation/',import.meta.url),{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(game.href+'?qa')
 const settle=async()=>{
   const frame=await page.evaluate(()=>window.sim?.stats.frames??0)
   await page.waitForFunction(f=>window.sim?.stats.frames>f+6&&!sim.district.queue.length,frame)
 }
 await settle()
 const views=[]
 for(const [name,v] of [['Вежі',square],['Під’їзд № 2',second]]){
   await visitPlace(page,name)
   await settle()
   const state=await page.evaluate(()=>({x:sim.player.x,z:sim.player.z,yaw:sim.player.yaw,ok:sim.player.free(sim.player.x,sim.player.z),fov:sim.cam.fov}))
   assert.ok(state.ok&&Math.hypot(state.x-v.x,state.z-v.z)<.01&&Math.abs(state.yaw-v.yaw)<.001&&state.fov===v.fov)
   views.push({name,...state})
 }
 const live=await page.evaluate(({bins,path})=>{
   const {world,player:p,ui,district,sky}=sim
   ui.paused=true
   district.update(-15,-140,0,sky.quality)
   district.load(Infinity)
   const door=world.approaches.find(a=>a.buildingId===138150860&&a.steps.edge===0&&a.steps.center<.4)
   const at=(d)=>[door.x-d*door.v,door.z+d*door.u]
   const walk=(route)=>{
     const start=route[0]
     Object.assign(p,{x:start[0],z:start[1],y:world.ground(...start),drive:false,speed:0,vertical:0,side:0})
     let ticks=0,maxStep=0
     for(const [x,z] of route.slice(1)){
       for(let i=0;Math.hypot(x-p.x,z-p.z)>.074;i++){
         if(i>1800)return {ok:false,at:[p.x,p.z],target:[x,z],ticks}
         const h=p.y
         p.yaw=Math.atan2(x-p.x,p.z-z)
         p.tick(1/60,1,0,false,false,false)
         maxStep=Math.max(maxStep,Math.abs(p.y-h))
         ticks++
       }
     }
     return {ok:true,at:[p.x,p.z],ticks,maxStep}
   }
   const arrival=[...path,at(1.85),at(.62)]
   const rubbish=[[-5.5,-109],[-9,-112.65],[-18.49,-119.7],[-23.96,-122.02],[-26.98,-122.04]]
   return {
     bins:bins.map(([x,z])=>({x,z,blocked:!p.free(x,z,false),roadClearance:world.street(x,z,false,true).d})),
     shed:!p.free(-33,-126,false),old:[[-19.45,-116.8],[-16.25,-115.68],[-2.08,-182.74]].map(q=>p.free(...q,false)),
     base:at(0),blocked:!p.free(...at(0),false),arrival:walk(arrival),back:walk(arrival.reverse()),
     refuse:walk(rubbish),toGate:walk(rubbish.reverse())
   }
 },{bins:binCenters.map(q=>gateSide(...q)),path:[...leftApproach,insideWalk[1]]})
 console.log(live)
 await writeFile(new URL('../dist/validation/routeHome.json',import.meta.url),JSON.stringify({sha256,errors,views,live},null,2)+'\n')
 assert.deepEqual(errors,[])
 assert.ok(live.shed&&live.bins.every(b=>b.blocked&&b.roadClearance>2.64)&&live.old.every(Boolean),'service area and old pad')
 assert.ok(live.blocked&&live.arrival.ok&&live.back.ok,'walk in and back from second door')
 assert.ok(live.refuse.ok&&live.toGate.ok,'reach bins without crossing through geometry')
}finally{await browser.close()}
