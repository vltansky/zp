import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [file='dist/Zaporizhzhia.html',out='dist/transit']=process.argv.slice(2)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  const errors=[]
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>errors.push(e.message))
  const press=k=>page.keyboard.press(k)
  const frames=async n=>page.waitForFunction(f=>sim.stats.frames>f,await page.evaluate(n=>sim.stats.frames+n,n))
  const shot=name=>page.screenshot({path:out+'/'+name+'.png'})
  await page.goto(pathToFileURL(resolve(file)).href+'?qa&reference#walk-back')
  await page.waitForFunction(()=>window.sim?.stats.frames>5)
  // Two loops without a distinct next berth, then both body types on line 17.
  // The reference flag freezes background time between manual traffic steps.
  const results=[]
  for (const id of [13909941498,8271406577,4281115356,1738581416]){
   const start=await page.evaluate(id=>{
     const {traffic,player:p,jump,city,sky}=sim
     sky.hour=14;sky.weather='Clear';sky.quality=1;sky.set()
     const stop=traffic.buses.starts.find(b=>b.id===id)
     const {lane:l,at}=stop
     const s=traffic.buses.dispatch(stop,id%90000000+1000000000,true)
     const side=l.road.w/2+.73,along=at+(s.coach?-2.9:.55)
     const x=l.a[0]+l.u*along-l.v*side,z=l.a[1]+l.v*along+l.u*side
     jump({...city.places[0],id:'transit',p:[x,z],target:[x+l.v,z-l.u]})
     sim.ui.mode();sim.ui.atlas.goal=undefined;sim.district.load(Infinity)
     return [p.x,p.z]
   },id)
   await frames(10)
   const read=()=>page.evaluate(()=>{
    const {player:p}=sim,car=p.trip?.car,s=car?.service
    const ride=document.querySelector('#ride')
    return {
      trip:!!p.trip,ref:s?.line.ref,coach:s?.coach,at:s?.atStop,metres:car?.metres,
      action:ride.innerText,visible:!ride.hidden,mode:document.querySelector('#mode').innerText,
      asked:p.trip?.requested,free:p.free(p.x,p.z),pos:[p.x,p.z],lost:sim.renderer.getContext().isContextLost()
    }
   })
   const prompt=await read()
   console.log(id,'initial',JSON.stringify(prompt))
   await shot(id+'-stop')
   assert.ok(prompt.visible&&prompt.free,String(id))
   await press('y');await frames(5)
   const cabin=await read()
   assert.ok(cabin.trip,String(id))
   await page.evaluate(()=>{
    const {player:p,traffic:t,foot:f}=sim
    for(let i=0;i<300;i++){t.frame(p,.04);f.frame(p,.04)}
   })
   await frames(9)
   assert.ok(await page.evaluate(()=>sim.player.trip.car.metres>5),String(id))
   await press('y')
   await page.waitForFunction(()=>document.querySelector('#ride').hidden||document.querySelector('#ride').innerText.includes('Вихід замовлено'))
   await frames(7)
   const moving=await read()
   console.log(id,'moving',JSON.stringify(moving))
   await shot(id+'-ride')
   if(moving.trip&&[4281115356,1738581416].includes(id)){
    for(let i=0;i<30;i++){
     if(await page.evaluate(()=>{
       const {player:p,traffic:t,foot:f}=sim
       if(!p.trip)return true
       for(let i=0;i<100;i++){t.frame(p,.04);f.frame(p,.04);if(p.trip.car.service.door>.99)break}
       return false
     }))break
     await frames(2)
    }
    await frames(6)
   }
   const arrived=await read()
   if(arrived.trip)await press('e')
   await frames(8)
   const end=await read()
   console.log(id,'end',JSON.stringify(end))
   await shot(id+'-exit')
   results.push({id,prompt,cabin,moving,arrived,end,start})
  }
  assert.deepEqual(errors,[])
  assert.equal(results.length,4)
  for(const {id,prompt,cabin,moving,arrived,end,start} of results){
   assert.match(prompt.action,/Y/)
   assert.equal(cabin.at,id)
   assert.equal(cabin.coach,id===13909941498||id===4281115356)
   assert.ok(moving.trip)
   assert.ok(!end.trip&&end.free&&!end.lost)
   if([4281115356,1738581416].includes(id)){
    assert.ok(moving.asked&&moving.visible&&!arrived.trip)
    assert.ok(Math.hypot(end.pos[0]-start[0],end.pos[1]-start[1])>200)
   }else{
    assert.ok(!moving.asked&&!moving.visible&&!moving.action.includes('Y'))
    assert.match(moving.mode,/E/)
    assert.ok(Math.hypot(end.pos[0]-start[0],end.pos[1]-start[1])<1)
   }
  }
}finally{await browser.close()}
