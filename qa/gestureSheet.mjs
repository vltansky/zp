import {writeFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Contact sheet of the wave and the hopak, seen from the front quarter and
// from the side: `node qa/gestureSheet.mjs [file.jpg] [player name]`.
const out=process.argv[2]??'dist/gesture.jpg',who=process.argv[3]??'Гість 1'
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    const who=${JSON.stringify(who)}
    import {loadModel} from './src/models.ts'
    import {naturalStride} from './src/stride.ts'
    import {gesturePose} from './src/gesturePose.ts'
    import {waving} from './src/gesture.ts'
    import source from './assets/sam-pedestrian.glb'
    import {realPeople} from './src/realPeople.ts'
    import {scansReady,wearScan} from './src/playerScan.ts'
    async function sheet(){
    const W=250,H=330,COLS=8
    const {scene:body,animations:raw}=await loadModel(source)
    const clips=naturalStride(body,raw),mixer=new T.AnimationMixer(body)
    mixer.clipAction(T.AnimationClip.findByName(clips,'Idle')).play()
    realPeople(new T.Group(),()=>{})
    for(let i=0;i<400&&!scansReady();i++)await new Promise(done=>setTimeout(done,50))
    wearScan(body,who)
    const rows=[['wave',.1,.24,0],['wave',1.85,.09,0],['dance',.1,.19,0],['dance',1.35,.13,0],['dance',1.35,.13,1],['dance',4.6,.19,0]]
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(W*COLS,H*rows.length);renderer.setScissorTest(true);renderer.toneMapping=T.ACESFilmicToneMapping
    const scene=new T.Scene();scene.background=new T.Color(0x9fb6c8)
    scene.add(body,new T.HemisphereLight(0xe5efff,0x6b6450,2.4),new T.GridHelper(6,12,0x666666,0x888888))
    const sun=new T.DirectionalLight(0xfff0d8,3);sun.position.set(3,5,4);scene.add(sun)
    body.visible=true
    let still=true
    rows.forEach(([move,start,step,side],j)=>{
      const pose=gesturePose(body)
      let t=0
      for(let i=0;i<COLS;i++){
        for(;t<start+i*step;t+=1/60){
          pose.restore()
          if(body.position.lengthSq()||Math.abs(body.quaternion.w-1)>1e-9)still=false
          mixer.update(1/60);pose.apply(move==='wave'&&t>waving/1000?undefined:move,1/60)
        }
        const cam=new T.PerspectiveCamera(30,W/H,.05,50)
        cam.position.set(side?4.6:1.7,1.3,side?0:4.3);cam.lookAt(0,.95,0)
        const x=i*W,y=(rows.length-1-j)*H
        renderer.setViewport(x,y,W,H);renderer.setScissor(x,y,W,H);renderer.render(scene,cam)
      }
      pose.restore()
    })
    window.sheet={still,image:renderer.domElement.toDataURL('image/jpeg',.9)}
    }
    sheet().catch(e=>{console.error(e);window.sheet={still:false}})
  `,{models:true})
  await page.waitForFunction(()=>window.sheet)
  const {still,image}=await page.evaluate(()=>window.sheet)
  if(errors.length)throw new Error(errors.join('\n'))
  if(!still)throw new Error('The body does not return to its place')
  await writeFile(out,Buffer.from(image.split(',')[1],'base64'))
  console.log(out)
})
