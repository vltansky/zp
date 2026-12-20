// Reproduce #96 and #97 with the player's rig, without streaming the city.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
import * as T from 'three'
import {loadModel} from './src/models.ts'
import {dressPlayer} from './src/outfit.ts'
import {seatPose} from './src/seated.ts'
import {seatedArms} from './src/cafeHands.ts'
import {cafeDrink} from './src/cafeDrink.ts'

window.check=async()=>{
  const {scene:body,animations}=await loadModel('/sam.glb')
  const chair=seatPose(body)
  dressPlayer(body)
  const arms=seatedArms(body),mixer=new T.AnimationMixer(body)
  mixer.clipAction(T.AnimationClip.findByName(animations,'Idle')).play()
  // Dumka's end chair relative to its cushion, with the reported headings.
  const seat={x:0,z:0,y:0,yaw:.67685768,table:[.86539,-.08719],outward:[-.98827882,-.15265964],
    ring:2,cup:[.331557,.275,-.2210654],drink:'beer'}
  const drink=cafeDrink(),hand=body.getObjectByName('hand_r')
  const at=bone=>bone.getWorldPosition(new T.Vector3())
  let worst=0,cuffs=0,checked=0
  for(const kind of ['beer','coffee'])for(const action of ['cheer','sip']){
    seat.drink=kind
    drink.sit(seat)
    drink[action]()
    for(let i=0;i<=44;i++){
      chair.restore()
      body.rotation.y=Math.PI-seat.yaw
      body.position.set(0,-.45,0)
      mixer.setTime(1+i*.05)
      const yaw=(action==='sip'?53:67)*Math.PI/180
      drink.frame(i?.05:0,yaw,action==='sip'?-.81:-.29)
      chair.apply(1,drink,true)
      if(Math.abs(body.rotation.y-(Math.PI-seat.yaw))>1e-6)throw Error('Seated heading changed')
      const palm=at(hand).lerp(at(body.getObjectByName('middle_01_r')),.78)
      worst=Math.max(worst,palm.distanceTo(drink.group.localToWorld(drink.grip.clone())))
      if(!i){
        const camera=new T.PerspectiveCamera(62,720/423,.065,100)
        camera.position.y=.76
        camera.rotation.set(-.81,-yaw,0,'YXZ')
        camera.updateMatrixWorld()
        // Upper cut of the open summer sleeves in Sam's bind pose.
        for(const o of arms.children){
          o.updateMatrixWorld(true);o.skeleton.update()
          for(const v of new Set(o.geometry.index.array)){
            if(o.geometry.attributes.position.getY(v)<1.40)continue
            checked++
            const p=o.getVertexPosition(v,new T.Vector3()).project(camera)
            if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1)cuffs++
          }
        }
      }
    }
  }
  return {parts:arms.children.length,worst,cuffs,checked}
}
`
await withBrowser(async browser=>{
  const path=fileURLToPath(new URL('../assets/sam-pedestrian.glb',import.meta.url))
  const {page,errors}=await mount(browser,source,{route:r=>r.url().endsWith('/sam.glb')?{path}:undefined})
  const report=await page.evaluate(()=>window.check())
  console.log(report)
  assert.deepEqual(errors,[])
  assert.equal(report.parts,2)
  assert.ok(report.checked>0)
  assert.equal(report.cuffs,0)
  assert.ok(report.worst<.025)
})
