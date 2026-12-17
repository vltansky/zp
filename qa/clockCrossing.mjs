import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {indexCourtArches} from '../src/courtyardArchPlan.ts'
import {rows} from '../src/passageRows.ts'
import data from '../data/city.json' with {type:'json'}

indexCourtArches(data)
const paths=rows.get(data.buildings.find(b=>b.id===92417267))
assert.equal(paths.length,3)
const url=pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:920,height:550}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>5)
  for(const path of paths){
    const result=await page.evaluate(({x,z,u,v,length,walkOnly})=>{
      const {player:p,jump,city,renderer}=sim
      const start=[x-v*1.6,z+u*1.6]
      jump({...city.places[0],p:start,target:[x,z]},{pitch:.04,yaw:Math.atan2(v,u),fov:68})
      if(p.drive!==!walkOnly)p.toggle()
      const along=()=>(p.x-x)*v-(p.z-z)*u
      const startD=along()
      // Advance the real controller in one JS turn to exclude wall-clock
      // jitter and keyboard frames between collision samples.
      let free=true
      for(let k=0;k<1200&&along()<=length+.5;k++){
        p.tick(1/60,1,0,false,false,false)
        free&&=p.free(p.x,p.z)
      }
      return {car:p.drive,startD,length,distance:along(),free,lost:renderer.getContext().isContextLost()}
    },path)
    console.log(result)
    assert.equal(result.car,!path.walkOnly)
    assert.ok(result.free&&!result.lost&&result.startD<0&&result.distance>path.length)
  }
  assert.deepEqual(errors,[])
}finally{
  // Release the browser even when the first blocked step fails the sweep.
  await browser.close()
}
