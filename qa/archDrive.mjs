import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

import {rows} from '../src/passageRows.ts'
import {courtArches,indexCourtArches} from '../src/courtyardArchPlan.ts'
import city from '../data/city.json' with {type:'json'}

// Drive every car of the garage through each passage open to cars, both
// ways, with the streamed yard furniture, kerbs and traffic loaded.
// node qa/archDrive.mjs [dist/Zaporizhzhia.html] [screenshot directory]
indexCourtArches(city)
const passages=[]
for(const b of city.buildings){
  for(const a of rows.get(b)??[courtArches.get(b)]){
    if(!a||a.walkOnly)continue
    const {x,z,u,v,length,half}=a
    passages.push({id:b.id,x,z,u,v,length,half})
  }
}
assert.equal(passages.length,41)
const shots=process.argv[3]
// Two typical yard drives and the avenue portal, photographed from the chase camera.
const photographed=new Map([[164372352,'azov24'],[311769697,'avtozavodska8b'],[112577396,'sobornyi192']])

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[2],query:'qa',viewport:{width:1120,height:680},frames:4,timeout:300000})
  if(shots)await mkdir(shots,{recursive:true})
  const report=[]
  for(const arch of passages){
    const result=await page.evaluate(({x,z,u,v,length,half})=>{
      const {player:p,jump,city,district,world}=sim
      jump({...city.places[0],p:[x-v*4,z+u*4],target:[x,z]})
      const point=d=>[x+v*d,z-u*d],along=()=>(p.x-x)*v-(p.z-z)*u
      const runs=[]
      for(const dir of [1,-1])for(const model of [0,1,2,3,4,5,6])for(const shift of [0,.45,-.45]){
        const yaw=Math.atan2(dir*v,dir*u),start=dir>0?-6:length+6,end=dir>0?length+4:-4
        // Begin at the farthest clear spot within 6 m of the mouth on
        // this axis. A garage row or a fence can stand right outside.
        let d=start
        const at=d=>[point(d)[0]+u*shift,point(d)[1]+v*shift]
        while(Math.abs(d-(dir>0?0:length))>1&&!p.clear(...at(d),yaw))d+=dir*.25
        Object.assign(p,{drive:true,model,speed:0,side:0,steer:0,view:0,yaw,passage:undefined})
        ;[p.x,p.z]=at(d);p.y=world.ground(p.x,p.z,undefined,true)
        const begin=along()
        let k=0,clear=true,lateral=0,seconds=0
        for(;k<1500&&(dir>0?along()<end:along()>end);k++){
          // Stop at the 4 m exit. A full final tick can hit a roadside
          // object beyond it and deflect a car that cleared the whole drive.
          const remaining=(end-along())*dir
          const dt=Math.min(1/60,(remaining+.001)/Math.max(1,p.speed))
          p.tick(dt,1,0,false,false,false)
          seconds+=dt
          clear&&=p.clear(p.x,p.z)
          lateral=Math.max(lateral,Math.abs((p.x-x)*u+(p.z-z)*v-shift))
        }
        runs.push({dir,model,shift,begin:+begin.toFixed(2),end:+along().toFixed(2),
          through:dir>0?along()>=end:along()<=end,overshoot:(along()-end)*dir,clear,lateral:+lateral.toFixed(3),seconds:+seconds.toFixed(1)})
      }
      // The flanks stay solid: a car centred 0.5 m beyond the jamb cannot fit.
      const [mx,mz]=point(length/2),yaw=Math.atan2(v,u)
      const flanks=[-1,1].map(s=>p.clear(mx+s*u*(half+.5),mz+s*v*(half+.5),yaw))
      return {runs,flanks}
    },arch)
    const failed=result.runs.filter(r=>!r.through||r.overshoot>.01||!r.clear||r.lateral>.05)
    report.push({id:arch.id,half:arch.half,length:+arch.length.toFixed(1),runs:result.runs.length,failed:failed.length,flanks:result.flanks.join('/')})
    if(failed.length)console.log(arch.id,failed)
    assert.ok(!result.flanks.some(Boolean),arch.id+' flank')
    const name=photographed.get(arch.id)
    if(shots&&name)await photograph(page,arch,shots+'/'+name)
  }
  console.table(report)
  assert.deepEqual(errors,[])
  assert.ok(report.every(r=>!r.failed))
})

async function photograph(page,arch,prefix){
  for(const [stage,d] of [['approach',-9],['entering',1.5],['inside',arch.length/2],['exit',arch.length+3.5]]){
    await page.evaluate(({x,z,u,v,d})=>{
      const {player:p,district,world}=sim,yaw=Math.atan2(v,u)
      Object.assign(p,{drive:true,model:2,speed:0,side:0,steer:0,view:0,yaw,pitch:-.035,passage:undefined})
      p.x=x+v*d;p.z=z-u*d;p.y=world.ground(p.x,p.z,undefined,true)
      district.update(p.x,p.z,yaw,1);district.load(Infinity)
    },{...arch,d})
    // Let the chase camera settle behind the car before the capture.
    const f=await page.evaluate(()=>sim.stats.frames)
    await page.waitForFunction(f=>sim.stats.frames>f+20&&!sim.district.queue.length,f,{timeout:300000})
    await page.screenshot({path:prefix+'-'+stage+'.png'})
  }
}
