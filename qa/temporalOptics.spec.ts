import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {Matrix4,PerspectiveCamera,Vector2} from 'three'
import {temporalMode,temporalOptics} from '../src/temporalOptics.ts'

test('temporal optics keeps the game projection intact and never reads from its write target',()=>{
  const camera=new PerspectiveCamera(62,16/9,.12,3000)
  camera.setViewOffset(1920,1080,200,0,1520,1080)
  const projection=camera.projectionMatrix.clone()
  const inverse=camera.projectionMatrixInverse.clone()
  const taa=temporalOptics(camera),size=new Vector2(960,540)
  const frame={key:'street',seconds:1/60,blur:true,reduced:false}
  const first=taa.begin(size,frame)
  assert.equal(taa.uniforms.historyValid.value,false)
  assert.notDeepEqual(camera.projectionMatrix.toArray(),projection.toArray())
  const identity=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.projectionMatrixInverse)
  assert.ok(identity.elements.every((v,i)=>Math.abs(v-Number(i%5===0))<1e-9))
  taa.end()
  assert.deepEqual(camera.projectionMatrix.toArray(),projection.toArray())
  assert.deepEqual(camera.projectionMatrixInverse.toArray(),inverse.toArray())

  camera.position.x+=.3
  const second=taa.begin(size,frame)
  assert.equal(taa.uniforms.historyValid.value,true)
  assert.equal(taa.uniforms.history.value,first.texture)
  assert.notEqual(second.texture,first.texture)
  assert.equal(taa.uniforms.previousView.value.elements[12],.3)
  assert.ok(taa.uniforms.shutterFraction.value>0)
  taa.end()
})

test('history and shutter reset on camera cuts, lost frames, resize and deactivation',()=>{
  const camera=new PerspectiveCamera()
  const taa=temporalOptics(camera),size=new Vector2(640,480)
  const frame={key:'street',seconds:1/60,blur:true,reduced:false}
  const enter=(expected:boolean,style=frame)=>{
    const target=taa.begin(size,style)
    assert.equal(taa.uniforms.historyValid.value,expected)
    assert.equal(taa.uniforms.shutterFraction.value>0,expected&&style.blur&&!style.reduced)
    taa.end()
    return target
  }
  enter(false)
  enter(true,{...frame,blur:false})
  enter(true,{...frame,reduced:true})
  enter(false,{...frame,key:'teleport'})
  enter(false)
  enter(false,{...frame,seconds:.15})
  camera.rotation.y=.7
  enter(false)
  camera.fov=35
  camera.updateProjectionMatrix()
  enter(false)
  size.set(800,600)
  const target=enter(false)
  taa.reset()
  assert.equal(target.width,1)
  enter(false)
})

test('the shutter stays open while the lens widens with speed',()=>{
  const camera=new PerspectiveCamera(60),taa=temporalOptics(camera),size=new Vector2(640,480)
  const frame={key:'street',seconds:1/60,blur:true,reduced:false,rush:.5}
  taa.begin(size,frame);taa.end()
  for(let i=0;i<5;i++){
    camera.fov+=.2
    camera.updateProjectionMatrix()
    taa.begin(size,frame)
    assert.ok(taa.uniforms.historyValid.value&&taa.uniforms.shutterFraction.value>.5)
    taa.end()
  }
  // The same exposure time on a 120 Hz screen.
  const at60=taa.uniforms.shutterFraction.value/60
  taa.begin(size,{...frame,seconds:1/120})
  assert.ok(taa.uniforms.shutterFraction.value/120>at60*.6)
  taa.end()
})

test('medium quality borrows the shutter for a moving car without history or jitter',()=>{
  assert.equal(temporalMode(1,false,false,false,false,true),'shutter')
  assert.equal(temporalMode(2,false,false,false,false,true),'high')
  for(const [quality,mobile,reduced,seated] of [[0,false,false,false],[1,true,false,false],[1,false,true,false],[1,false,false,true]] as const)
    assert.equal(temporalMode(quality,mobile,reduced,false,seated,true),'off')
  const camera=new PerspectiveCamera(),taa=temporalOptics(camera),size=new Vector2(640,480)
  const frame={key:'street',seconds:1/60,blur:true,reduced:false,rush:1}
  const projection=camera.projectionMatrix.clone()
  const first=taa.begin(size,frame,true)
  assert.equal(taa.uniforms.shutterFraction.value,0)
  taa.end()
  const second=taa.begin(size,frame,true)
  assert.equal(first,second,'one buffer')
  assert.equal(taa.uniforms.history.value.image.width,1)
  assert.deepEqual(camera.projectionMatrix.toArray(),projection.toArray())
  assert.equal(taa.uniforms.historyValid.value,false)
  assert.ok(taa.uniforms.shutterFraction.value>0)
  taa.end()
  taa.begin(size,frame)
  assert.equal(taa.uniforms.historyValid.value,false,'history restarts after a change of quality')
  taa.end()
})

test('the trial preserves desktop defaults and respects low, phone and budget fallbacks',()=>{
  assert.equal(temporalMode(1,false,false,false),'off')
  assert.equal(temporalMode(2,false,false,false),'high')
  for(const quality of [1,2]){
    assert.equal(temporalMode(quality,false,false,true),'neighborhood')
    for(const trial of [false,true]){
      assert.equal(temporalMode(quality,true,false,trial),'off')
      assert.equal(temporalMode(quality,false,true,trial),'off')
      assert.equal(temporalMode(0,false,false,trial),'off')
    }
  }
})

test('displayLook applies zero-fetch triangular IGN dithering (±0.5/255) after sRGB conversion',()=>{
  const source=readFileSync(new URL('../src/optics.ts',import.meta.url),'utf8')
  const match=source.match(/const displayLook=`([\s\S]*?)`/)
  assert.ok(match,'optics.ts must define displayLook')
  const look=match[1]

  const colorspaceIdx=look.indexOf('#include <colorspace_fragment>')
  const ditherIdx=look.indexOf('ditherU')
  const applyIdx=look.indexOf('gl_FragColor.rgb+=ditherT*(.5/255.)')
  assert.ok(colorspaceIdx>=0,'displayLook must include colorspace_fragment')
  assert.ok(ditherIdx>colorspaceIdx,'dithering must run in display-sRGB space after colorspace_fragment')
  assert.ok(applyIdx>ditherIdx,'triangular IGN dither must be applied to gl_FragColor.rgb at ±0.5/255')
  assert.equal(/texture(?:2D|Lod|Cube|Grad)?\s*\(/.test(look),false,'displayLook dithering must perform zero texture fetches')
  assert.equal(source.match(/\$\{displayLook\}/g)?.length,2,'displayLook must be shared by both post and display passes')

  // Verify the triangular IGN distribution over a 64x64 pixel grid.
  const fract=(x:number)=>x-Math.floor(x)
  let sum=0,inner=0,min=Infinity,max=-Infinity
  const total=64*64
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const u=fract(52.9829189*fract((x+.5)*.06711056+(y+.5)*.00583715))*2-1
    const t=Math.sign(u)*(1-Math.sqrt(Math.max(0,1-Math.abs(u))))
    const delta=t*(.5/255)
    sum+=delta
    if(Math.abs(t)<=.5)inner++
    if(delta<min)min=delta
    if(delta>max)max=delta
  }
  assert.ok(min>=-.5/255-1e-12&&max<=.5/255+1e-12,'dither delta must stay within ±0.5/255')
  assert.ok(Math.abs(sum/total)<.02/255,'dither mean should be near zero')
  // TPDF concentrates 75% of mass within |t| <= 0.5 (vs 50% for uniform).
  assert.ok(inner/total>.7&&inner/total<.8,`expected ~0.75 triangular central density, got ${inner/total}`)
})

test('vehicle history follows rigid turns and cancels matching camera travel',()=>{
  const cam=new PerspectiveCamera(),taa=temporalOptics(cam),motion=taa.motion
  const car={},pose=new Matrix4(),size=new Vector2(960,540)
  function render(x:number,angle:number,eye:number){
    cam.position.x=eye
    motion.start()
    motion.track(car,pose.makeRotationY(angle).setPosition(x,0,-10),10,2,1.5,1)
    taa.begin(size,{key:'drive',seconds:1/60,blur:true,reduced:false})
    taa.end()
  }
  render(0,0,0)
  const {movingCount,bodyLocal,oldBody}=taa.uniforms
  assert.equal(movingCount.value,0)
  render(.25,0,.25)
  assert.equal(movingCount.value,1)
  const transform=new Matrix4()
  assert.ok(transform.multiplyMatrices(oldBody.value[0],bodyLocal.value[0]).equals(new Matrix4()))
  render(.5,.05,.25)
  const previous=transform.multiplyMatrices(oldBody.value[0],bodyLocal.value[0])
  const actual=previous.multiply(new Matrix4().makeRotationY(.05).setPosition(.25,0,-10))
  const expected=new Matrix4().makeTranslation(0,0,-10)
  assert.ok(actual.elements.every((v,i)=>Math.abs(v-expected.elements[i])<1e-9))
  render(30,0,.25)
  assert.equal(movingCount.value,0,'teleport')
  motion.start()
  render(31,0,.25)
  assert.equal(movingCount.value,0,'vehicle re-entering view')
  render(31,0,.25)
  assert.equal(movingCount.value,0,'stopped vehicle')
})

test('motion uniforms stay bounded and retain the nearest traffic regardless of draw order',()=>{
  const {motion,uniforms}=temporalOptics(new PerspectiveCamera())
  const cars=Array.from({length:9},()=>({}))
  for(const x of [0,.1,.2]){
    motion.start()
    for(const i of [8,1,6,3,5,4,2,7,0])
      motion.track(cars[i],new Matrix4().makeTranslation(x,0,-i-1),i+1,2,1.6,1)
  }
  assert.equal(uniforms.movingCount.value,6)
  assert.deepEqual(uniforms.bodyLocal.value.map(m=>m.elements[14]).sort(),[1,2,3,4,5,6])
})

test('the cabin cannot accumulate windshield or dashboard trails on high or trial quality',()=>{
  for(const trial of [false,true]){
    assert.equal(temporalMode(2,false,false,trial,true),'off')
    assert.notEqual(temporalMode(2,false,false,trial,false),'off')
  }
})
