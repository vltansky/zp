import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'
import {indexCourtArches} from '../src/courtyardArchPlan.ts'
import {rows} from '../src/passageRows.ts'
import data from '../data/city.json' with {type:'json'}

indexCourtArches(data)
const paths=rows.get(data.buildings.find(b=>b.id===92417267))
assert.equal(paths.length,3)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[2],viewport:{width:920,height:550},frames:5,noRaster:true})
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
})
