import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const [game='dist/Zaporizhzhia.html',folder='dist/guide-follow']=process.argv.slice(2)
const live=process.argv.includes('--traffic')
const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],runs=[]
try{
  await mkdir(folder,{recursive:true})
  const page=await browser.newPage({offline:true,viewport:{width:1120,height:680}})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  for(const hash of ['walk','walk-back']){
    await page.goto(pathToFileURL(game).href+'?qa&traffic='+(live?'on':'off')+'&start='+hash+'#'+hash)
    await page.waitForFunction(()=>window.sim?.stats.frames>3&&!sim.ui.paused&&!document.querySelector('#goal').hidden)
    const run=await page.evaluate(()=>{
      const {player:p,ui,district,traffic,foot,sky,renderer}=sim
      const hud=document.querySelector('#goal')
      const start=[p.x,p.z],target=ui.atlas.goal.slice()
      const keys=new Set()
      function press(code,down){
        if(keys.has(code)===down)return
        window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='KeyW'?'w':code,bubbles:true}))
        if(down)keys.add(code)
        else keys.delete(code)
      }
      const dt=1/30,trace=[]
      let blocked=0,side=0,dodges=0,metres=0,best=Infinity,stalled=0,now=performance.now(),i=0,maxStep=0,last=0
      // Follow the visible arrow, including its real refresh delay. The
      // target coordinates below are only used after the arrow disappears.
      try{
        for(;i<300/dt&&!hud.hidden;i++){
          const transform=hud.querySelector('svg').style.transform
          const angle=Number(transform.match(/^rotate\(([-+.0-9e]+)rad\)$/)?.[1])
          if(!Number.isFinite(angle))throw Error('No heading '+transform)
          const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
          const left=Number.parseInt(hud.textContent)
          if(left<best){best=left;stalled=0}
          else if(++stalled>12/dt)break
          if(!i||i%300===0||Math.abs(turn)>.7&&i-last>20||left<4&&i%6===0){
            trace.push({i,left,turn,x:p.x,z:p.z,yaw:p.yaw})
            last=i
          }
          // A stationary queue or walker can block the pavement. Try the
          // roomier side without bypassing normal movement or collision.
          if(blocked>=15){
            const nearby=foot.people.find(w=>Math.hypot(w.x-p.x,w.z-p.z)<1.05)
            if(!nearby)break
            const right=(nearby.x-p.x)*Math.cos(p.yaw)+(nearby.z-p.z)*Math.sin(p.yaw)
            side=right>0?-16:16
            dodges++
            blocked=0
          }
          press('KeyA',side<0)
          press('KeyD',side>0)
          // Arrows move like WASD, so turn at the former arrow-key rate.
          if(!side&&Math.abs(turn)>.13)ui.turn(Math.sign(turn)*dt*1.88,0)
          press('KeyW',!side&&Math.abs(turn)<.5)
          const {x,z}=p
          ui.frame(dt,now+=dt*1000,traffic.cars)
          district.update(p.x,p.z,p.yaw,sky.quality)
          // Finish solid geometry synchronously before advancing simulated
          // time. The separate streaming benchmark measures realtime loading.
          if(district.queue.length)district.load(Infinity)
          if(ui.traffic){traffic.frame(p,dt);foot.frame(p,dt)}
          const step=Math.hypot(p.x-x,p.z-z)
          blocked=keys.has('KeyW')&&step<.004?blocked+1:0
          side-=Math.sign(side)
          metres+=step
          maxStep=Math.max(maxStep,step)
        }
      }finally{for(const key of keys)press(key,false)}
      const toast=document.querySelector('#toast')
      return {start,target,at:[p.x,p.z],yaw:p.yaw,seconds:i*dt,metres,maxStep,dodges,trace,
        remaining:Math.hypot(target[0]-p.x,target[1]-p.z),arrow:hud.hidden?null:hud.textContent,
        toast:toast.hidden?null:toast.textContent,walking:!p.drive,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    })
    const {trace,...summary}=run
    console.log(hash,summary)
    runs.push({hash,...run})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    await page.screenshot({path:folder+'/'+hash+'.png'})
  }
  await writeFile(folder+'/follow.json',JSON.stringify({sha256,live,errors,runs},null,2)+'\n')
  assert.deepEqual(errors,[])
  for(const run of runs){
    assert.ok(run.walking&&run.free&&!run.lost&&run.maxStep<.065)
    assert.ok(!run.arrow&&run.remaining<1.55&&run.toast==='Ви на місці',run.hash+' stalled at '+run.at)
    assert.ok(run.metres>380&&run.metres<430)
  }
  assert.deepEqual(runs[0].start,runs[1].target)
  assert.deepEqual(runs[1].start,runs[0].target)
}finally{await browser.close()}
