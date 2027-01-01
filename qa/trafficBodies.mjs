// Opens the garage the way a normal visit does: the starting car stands on the
// street before traffic takes its shape. Then checks, for every real model,
// that body, wheels and shadow hull are drawn where the car drives.
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import * as T from 'three'
  import {responseDetail} from './src/responseDetail.ts'
  import {responseBody} from './src/responseBody.ts'
  import {starterGarage} from './src/garage.ts'
  import {trafficModel} from './src/streetFleet.ts'
  import {NitroTank} from './src/nitro.ts'
  import {RoadContact} from './src/roadContact.ts'
  window.bodies=async()=>{
    const garage=await starterGarage()
    const world={ground:()=>74.48}
    const player={x:69.03,y:74.48,z:-478.04,yaw:2.26,world,drive:true,model:2,speed:7,lean:.03,dive:.02,steer:.4,handbrake:false,braking:false,tank:new NitroTank(),roadContact:new RoadContact()}
    garage.frame(player,true,.016,world.ground)
    const rest=await garage.loadRest(false)
    // The visitor tries the other cars while the rest is loading.
    for(const model of [0,1,3,4,2]){player.model=model;garage.frame(player,true,.016,world.ground)}
    const pose=new T.Matrix4().setPosition(7591,85.6,18),box=new T.Box3()
    return [rest.classic,...rest.models,rest.aveo,responseBody(11),responseBody(12),await responseDetail(11),await responseDetail(12)].map(car=>{
      let parts=0,on=false
      const all=new T.Box3()
      const draw=trafficModel(car,(g,m)=>new T.InstancedMesh(g,m,1),(batch,m)=>{
        if(!on)return
        batch.geometry.computeBoundingBox()
        all.union(box.copy(batch.geometry.boundingBox).applyMatrix4(m));parts++
      },new T.BoxGeometry(.1,.1,.1))
      on=true;draw(pose,new T.Color(),0)
      const at=new T.Vector3(7591,85.6,18)
      return {name:car.name,parts,min:all.min.sub(at).toArray(),max:all.max.sub(at).toArray()}
    })
  }`
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{models:true})
  const cars=await page.evaluate(()=>bodies())
  let failed=errors.length>0||cars.length<13
  for(const {name,parts,min,max} of cars){
    // Along X runs the length. Wheels may sink a few centimetres, no roof is
    // higher than two metres except the high-roof ambulance.
    const height=name==='Peugeot Boxer 103'?max[1]>2.4&&max[1]<2.6:max[1]>1&&max[1]<2
    const ok=parts>5&&min[1]>-.15&&height&&min[0]>-2.7&&max[0]<2.7&&min[2]>-1.4&&max[2]<1.4
    if(!ok)failed=true
    console.log(ok?'ok  ':'FAIL',name.padEnd(26),parts,'parts',min.map(v=>v.toFixed(2)).join(' '),'to',max.map(v=>v.toFixed(2)).join(' '))
  }
  for(const e of errors)console.log(e)
  process.exitCode=failed?1:0
})
