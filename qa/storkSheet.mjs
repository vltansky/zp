import {writeFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Contact sheet of the player's stork in every posture, on a plain ground:
// `node qa/storkSheet.mjs [file.jpg]`.
const out=process.argv[2]??'dist/stork.jpg'
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {storkModel} from './src/storkModel.ts'
    const W=640,H=440,COLS=3,poses=[
      ['glide',{},[-1.6,1.3,-1.6]],['soar, from below',{soar:1,turn:.8},[1.5,-2.5,1.8]],['from behind',{},[-3.6,1.2,0]],
      ['down stroke',{beat:Math.PI/2*3,effort:1},[2.2,.9,3]],['up stroke',{beat:Math.PI/2,effort:1},[2.2,.9,3]],['mid up stroke',{beat:0,effort:1},[2.2,.9,3]],
      ['dive',{tuck:1},[2,1.4,2.6]],['landing',{gear:1,effort:.4,beat:1},[2.3,.4,2.4]],['top',{},[-.2,4,.01]],
      ['standing',{open:0,gear:1},[.6,.6,2.3]],['walking',{open:0,gear:1,step:.5,pace:1.2},[1.4,.5,1.9]],['clatter',{open:0,gear:1,clatter:1},[1.2,.4,2]],
      ['folding',{open:.5,gear:1},[1.2,.5,2.2]],['standing, back',{open:0,gear:1},[-1.7,.9,1.3]],['head',{open:0,gear:1},[.75,1.05,.75]]]
    const base={open:1,beat:0,effort:0,tuck:0,gear:0,step:0,pace:0,clatter:0,turn:0,soar:0,seconds:.02}
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.shadowMap.enabled=true;renderer.toneMapping=T.ACESFilmicToneMapping
    const rows=Math.ceil(poses.length/COLS)
    renderer.setSize(W*COLS,H*rows);renderer.setScissorTest(true)
    const scene=new T.Scene();scene.background=new T.Color(0x86a6c4)
    scene.add(new T.HemisphereLight(0xcfe0ff,0x6b6450,1.6))
    const sun=new T.DirectionalLight(0xfff0d8,3.2);sun.position.set(2,5,3);sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.01
    scene.add(sun)
    const ground=new T.Mesh(new T.CircleGeometry(3,40).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x77806a}));ground.receiveShadow=true;scene.add(ground)
    const begun=performance.now(),bird=storkModel(),flock=bird.soaring(6),buildMs=performance.now()-begun;scene.add(bird.group)
    poses.forEach(([name,change,eye],i)=>{
      const p={...base,...change}
      bird.pose(p);bird.mesh.skeleton.frame=-1
      ground.visible=!p.open||p.gear>0
      const cam=new T.PerspectiveCamera(name==='head'?16:26,W/H,.05,50)
      cam.position.set(eye[0],eye[1]+.5,eye[2]);cam.lookAt(name==='head'?.3:0,name==='head'?.98:.5,0)
      const x=i%COLS*W,y=(rows-1-Math.floor(i/COLS))*H
      renderer.setViewport(x,y,W,H);renderer.setScissor(x,y,W,H);renderer.render(scene,cam)
    })
    window.sheet=renderer.domElement.toDataURL('image/jpeg',.9)
    window.info={buildMs,flockTriangles:flock.geometry.index.count/3,triangles:bird.mesh.geometry.index.count/3,vertices:bird.mesh.geometry.attributes.position.count,bones:bird.mesh.skeleton.bones.length}
    const t=performance.now();for(let i=0;i<2000;i++)bird.pose({...base,beat:i*.1,effort:1});window.info.poseMs=(performance.now()-t)/2000
  `,{})
  const sheet=await page.evaluate(()=>window.sheet)
  if(errors.length)throw new Error(errors.join('\n'))
  await writeFile(out,Buffer.from(sheet.split(',')[1],'base64'))
  console.log(out,await page.evaluate(()=>window.info))
})
