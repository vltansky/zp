import {writeFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Contact sheet of the swimmer: each row is one stroke cycle seen from the
// side with clear water: `node qa/swimSheet.mjs [file.jpg]`.
const out=process.argv[2]??'dist/swim.jpg'
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {loadModel} from './src/models.ts'
    import {naturalStride} from './src/stride.ts'
    import {swimPose} from './src/swimPose.ts'
    import {Stroke} from './src/swimming.ts'
    import source from './assets/sam-pedestrian.glb'
    async function sheet(){
    const W=360,H=250,COLS=6
    const {scene:body,animations:raw}=await loadModel(source)
    const clips=naturalStride(body,raw),pose=swimPose(body),mixer=new T.AnimationMixer(body)
    mixer.clipAction(T.AnimationClip.findByName(clips,'Idle')).play()
    const rows=[['tread',0,0,1],['breaststroke',1,0,1],['crawl',1,1,1],['crawl top',1,1,1],['breast front',1,0,1],['wading',.0,0,.4]]
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(W*COLS,H*rows.length);renderer.setScissorTest(true);renderer.toneMapping=T.ACESFilmicToneMapping
    const scene=new T.Scene();scene.background=new T.Color(0x9fb6c8)
    scene.add(body,new T.HemisphereLight(0xe5efff,0x6b6450,2.4))
    const sun=new T.DirectionalLight(0xfff0d8,3);sun.position.set(3,5,2);scene.add(sun)
    const water=new T.Mesh(new T.PlaneGeometry(9,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x245a70,transparent:true,opacity:.45,depthWrite:false}));scene.add(water)
    body.visible=true
    rows.forEach(([name,lean,fast,deep],j)=>{for(let i=0;i<COLS;i++){
      pose.restore();mixer.update(.05)
      const s=Object.assign(new Stroke(),{phase:i/COLS,lean,fast,deep})
      pose.apply(s,0,0,0,deep<1?-1:-1.5,Math.PI-Math.PI/2)
      const cam=new T.PerspectiveCamera(30,W/H,.05,50)
      if(name==='crawl top')cam.position.set(-3.5,3,0);else if(name==='breast front')cam.position.set(3.6,.9,1.6);else cam.position.set(-.5,.7,4.6)
      cam.lookAt(lean?-.5:0,lean?-.05:-.5,0)
      const x=i*W,y=(rows.length-1-j)*H
      renderer.setViewport(x,y,W,H);renderer.setScissor(x,y,W,H);renderer.render(scene,cam)
    }})
    window.sheet=renderer.domElement.toDataURL('image/jpeg',.9)
    }
    void sheet()
  `,{models:true})
  await page.waitForFunction(()=>window.sheet)
  const sheet=await page.evaluate(()=>window.sheet)
  if(errors.length)throw new Error(errors.join('\n'))
  await writeFile(out,Buffer.from(sheet.split(',')[1],'base64'))
  console.log(out)
})
