import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {polyakWalk} from './polyakWalk.ts'

const [game='dist/Zaporizhzhia.html',folder='dist/boarding']=process.argv.slice(2)
const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
const errors=[]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  page.setDefaultTimeout(180000)
  await mkdir(folder,{recursive:true})
  await page.goto(pathToFileURL(game).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  const frame=await page.evaluate(([x,z])=>{
    document.body.classList.add('clean')
    const {city,jump,sky,stats}=sim
    sky.hour=14;sky.weather='Clear';sky.quality=1;sky.set()
    const pose={yaw:.99,pitch:-.085,fov:62}
    jump({...city.places.find(p=>p.id==='april'),p:[x,z],target:[x+Math.sin(pose.yaw),z-Math.cos(pose.yaw)]},pose)
    return stats.frames
  },polyakWalk.at(-1))
  await page.waitForFunction(f=>sim.stats.frames>f+8&&!sim.district.queue.length&&!sim.glazing.busy,frame)
  // Reference mode freezes the normal game clocks. Step both simulations
  // in gameplay order, then render the same passenger at each milestone.
  const report=[]
  for(const [label,ticks] of [['waiting',0],['approach',24],['climb',49],['aboard',52],['departure',160]]){
    const sample=await page.evaluate(ticks=>{
      const {traffic,foot,player:p,stats,renderer}=sim,id=1738581416
      const bus=traffic.cars.find(c=>c.service?.atStop===id||c.service?.last===id)
      const who=foot.people.find(w=>w.ride?.car===bus||w.stop===id&&!w.seated)
      if(!bus||!who)throw Error('Missing passenger or bus at '+id)
      for(let i=0;i<ticks;i++){
        traffic.frame(p,.04)
        foot.frame(p,.04)
        if(who.ride&&who.ride.phase!=='aboard'&&(bus.speed!==0||bus.service.door<.98))throw Error('Unsafe boarding')
      }
      return {frames:stats.frames,seed:who.seed,phase:who.ride?.phase??'waiting',x:who.x,z:who.z,y:who.y,
        line:bus.service.line.ref,door:bus.service.door,metres:bus.metres,speed:bus.speed,
        rider:who.ride?.car===bus,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    },ticks)
    await page.waitForFunction(f=>sim.stats.frames>f+2,sample.frames)
    await page.screenshot({path:folder+'/'+label+'.png'})
    report.push({label,...sample})
  }
  console.log(report)
  await writeFile(folder+'/boarding.json',JSON.stringify({sha256,report,errors},null,2)+'\n')
  assert.deepEqual(errors,[])
  assert.deepEqual(report.map(s=>s.phase),['waiting','approach','climb','aboard','aboard'])
  assert.ok(report.every(s=>s.free&&!s.lost&&s.line==='17'&&s.seed===report[0].seed))
  assert.ok(report.slice(1).every(s=>s.rider))
  const last=report.at(-1)
  assert.ok(last.metres>5&&last.speed>0&&last.door===0)
}finally{await browser.close()}
