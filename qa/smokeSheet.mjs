// Draws every stage of the cigarette in seconds, without the city:
//   node qa/smokeSheet.mjs [file.jpg]
// The top row is the player's own eye, the bottom one the photo camera.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
import * as T from 'three'
import {loadModel} from './src/models.ts'
import {dressPlayer} from './src/outfit.ts'
import {seatedArms} from './src/cafeHands.ts'
import {smokeBreak} from './src/smokeBreak.ts'
import {skyDay} from './src/skyLighting.ts'

window.sheet=async()=>{
  const {scene:body,animations}=await loadModel('/sam.glb')
  dressPlayer(body)
  const scene=new T.Scene(),W=480,H=300,stops=[.6,1.4,2.8,3.5,5.2,5.9,7.4,8.35]
  scene.background=new T.Color(0x8b969b);scene.fog=new T.FogExp2(0x8b969b,.0001)
  skyDay.value=1
  scene.add(new T.HemisphereLight(0xdfeaff,0x6d6455,2.2))
  const sun=new T.DirectionalLight(0xfff0d8,3);sun.position.set(2,4,1);scene.add(sun)
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(W,H);renderer.toneMapping=T.ACESFilmicToneMapping
  const sheet=document.createElement('canvas');sheet.width=W*4;sheet.height=H*4
  const g=sheet.getContext('2d'),worst={wrist:0,puffs:0}
  const arms=seatedArms(body);arms.visible=false
  scene.add(body,arms)
  for(const outside of [false,true]){
    const mixer=new T.AnimationMixer(body);mixer.clipAction(T.AnimationClip.findByName(animations,'Idle')).play()
    const eye=new T.PerspectiveCamera(62,W/H,.065,100);eye.position.set(0,1.67,0);eye.rotation.set(-.05,0,0,'YXZ')
    const cam=outside?new T.PerspectiveCamera(30,W/H,.1,100):eye
    if(outside){cam.position.set(-1.1,1.55,-1.75);cam.lookAt(0,1.4,0)}
    body.visible=outside
    const ui={player:{}},person={body,arms}
    const smoke=smokeBreak(ui,scene,{ground:()=>0},cam),s=ui.smoke
    s.use()
    smoke.frame(undefined,5,false,0,0)
    if(s.stage!=='light'||s.shown)throw Error('Lighting advanced before the model arrived')
    let shot=0
    for(let i=0;i<=600&&shot<stops.length;i++){
      const t=i/60
      if(Math.abs(t-4.5)<.001)s.use()
      if(Math.abs(t-8)<.001)s.toss()
      smoke.restore()
      body.position.set(0,0,0);body.rotation.y=Math.PI
      mixer.setTime(t)
      eye.updateMatrixWorld();cam.updateMatrixWorld()
      smoke.frame(person,1/60,false,0,0)
      // The forearm must end at the hand. It once pointed elsewhere with the hand in place.
      const wrist=body.getObjectByName('hand_r').position
      worst.wrist=Math.max(worst.wrist,Math.hypot(wrist.x,wrist.z))
      worst.puffs=Math.max(worst.puffs,smoke.view.puffs)
      if(t>=stops[shot]){
        renderer.render(scene,cam)
        const x=shot%4*W,y=(Math.floor(shot/4)+(outside?2:0))*H
        g.drawImage(renderer.domElement,x,y)
        g.fillStyle='#fff';g.font='16px sans-serif';g.fillText(s.stage+' '+t.toFixed(1),x+8,y+20)
        shot++
      }
    }
    smoke.restore()
    scene.remove(smoke.group)
  }
  return {...worst,image:sheet.toDataURL('image/jpeg',.9)}
}
`
const out=resolve(process.argv[2]??'dist/qa/smoke.jpg')
await withBrowser(async browser=>{
  const path=fileURLToPath(new URL('../assets/sam-pedestrian.glb',import.meta.url))
  const {page,errors}=await mount(browser,source,{route:r=>r.url().endsWith('/sam.glb')?{path}:undefined})
  const {image,puffs,wrist}=await page.evaluate(()=>window.sheet())
  await mkdir(dirname(out),{recursive:true})
  await import('node:fs/promises').then(fs=>fs.writeFile(out,Buffer.from(image.split(',')[1],'base64')))
  assert.deepEqual(errors,[])
  assert.ok(wrist<.01,'the forearm reaches the hand, off by '+wrist)
  assert.ok(puffs>20,'smoke is drawn')
  console.log(out)
})
