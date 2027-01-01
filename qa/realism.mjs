import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFile,mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {hashStandalone,jumpTo,openGame,settle,shot,withBrowser} from './harness.mjs'
import {bundle} from './mount.mjs'
import {matchView,report,route,difference} from './realismReview.mjs'
import cameras from './cameras.json' with {type:'json'}

const {values:options}=parseArgs({options:{
  out:{type:'string'},base:{type:'string'},views:{type:'string',default:'april'},
  matrix:{type:'boolean'},motion:{type:'boolean'},all:{type:'boolean'}
}})
const ids=new Set(options.views.split(','))
const selected=options.all?cameras:cameras.filter(c=>ids.has(c.id))
assert.ok(options.all||selected.length===ids.size,'Unknown camera in --views. See qa/cameras.json')
const previous=options.base&&JSON.parse(await readFile(join(options.base,'manifest.json'),'utf8'))
const {path:file,sha256}=await hashStandalone()
const root=resolve(options.out??'dist/realism')
await mkdir(root,{recursive:true})
// Each invocation owns a new directory. A failed run never replaces an approved baseline.
const dir=await mkdtemp(join(root,sha256.slice(0,10)+'-'))
console.log(dir)
const review={sha256,baseline:previous?.sha256,records:[],movies:[]}
const png=name=>join(dir,name+'.png')
const settings=options.matrix?[[9.5,'Clear',1],[9.5,'Clear',0],[9.5,'Clear',2],[9.5,'Overcast',1],[22,'Rain',1]]:[[9.5,'Clear',1]]

async function diagnostics(page,key){
  const passes=['Clay','Wireframe','Lighting']
  for(const pass of passes){
    const data=await page.evaluate(pass=>{
      const {renderer,cam}=sim
      let scene=window.reviewScene
      if(!scene){let node=sim.car;while(node?.parent)node=node.parent;if(node?.isScene)scene=node}
      if(!scene)throw Error('City render unavailable')
      const {MeshBasicMaterial,MeshLambertMaterial,MeshMatcapMaterial}=window.reviewMaterials
      const material=pass==='Clay'?new MeshMatcapMaterial({flatShading:true}):
        pass==='Wireframe'?new MeshBasicMaterial({wireframe:true,color:0x333333}):
          new MeshLambertMaterial({color:0xcccccc})
      // Only override the settled city for one synchronous draw. Restore before
      // the next animation frame so other cameras and reflection probes stay clean.
      const old=scene.overrideMaterial,prevTarget=renderer.getRenderTarget(),cutouts=new Set()
      // Foliage and fences rely on alpha masks. An opaque override would turn
      // their cards into solid rectangles and hide the street behind them.
      scene.traverseVisible(object=>{
        if(!object.material)return
        for(const m of [object.material].flat())if(m.allowOverride&&m.alphaTest>0)cutouts.add(m)
      })
      try{
        for(const m of cutouts)m.allowOverride=false
        scene.overrideMaterial=material
        if(prevTarget)renderer.setRenderTarget(null)
        renderer.render(scene,cam)
        return renderer.domElement.toDataURL().split(',')[1]
      }finally{
        if(prevTarget)renderer.setRenderTarget(prevTarget)
        for(const m of cutouts)m.allowOverride=true
        scene.overrideMaterial=old
        material.dispose()
      }
    },pass)
    await writeFile(png(key+'-'+pass),Buffer.from(data,'base64'))
  }
  return passes
}

async function compare(page,row){
  const {key}=row
  const old=previous.records.find(r=>r.key===key)
  assert.ok(old,'Missing baseline '+key)
  matchView(row,old)
  await copyFile(join(options.base,key+'.png'),png(key+'-previous'))
  const images=await Promise.all([key,key+'-previous'].map(n=>readFile(png(n),'base64')))
  const {data,metrics}=await page.evaluate(async images=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
    const pixels=[]
    for(const src of images){
      const img=new Image()
      img.src='data:image/png;base64,'+src
      await img.decode()
      if(pixels.length&&(canvas.width!==img.width||canvas.height!==img.height))throw Error('Image dimensions changed')
      canvas.width=img.width;canvas.height=img.height
      ctx.drawImage(img,0,0)
      pixels.push(ctx.getImageData(0,0,img.width,img.height).data)
    }
    const out=ctx.createImageData(canvas.width,canvas.height)
    const metrics=window.reviewDifference(...pixels,out.data)
    ctx.putImageData(out,0,0)
    return {data:canvas.toDataURL().split(',')[1],metrics}
  },images)
  await writeFile(png(key+'-diff'),Buffer.from(data,'base64'))
  return metrics
}

async function capture(page,c,[hour,weather,quality]){
  const {id,x,z,yaw,pitch,fov,width,height,source,credit,check}=c
  const key=[id,hour,weather,quality].join('-')
  await page.setViewportSize({width,height})
  await page.evaluate(({hour,weather,quality,x,z,yaw,pitch,fov,id})=>{
    const {sky,world,player,cam,resize,city,jump}=sim
    Object.assign(sky,{hour,weather,quality})
    sky.set()
    jump(city.places.find(p=>p.id===id))
    Object.assign(player,{x,z,yaw,pitch,y:world.ground(x,z)})
    cam.fov=fov
    resize()
  },{...c,hour,weather,quality})
  await settle(page,{drain:true})
  const live=await page.evaluate(()=>{
    const {player:p,cam,renderer}=sim
    if(!p.free(p.x,p.z)||renderer.getContext().isContextLost())throw Error('Blocked camera or lost context')
    return [p.x,p.z,p.yaw,p.pitch,cam.fov,cam.position.y]
  })
  const row={key,settings:{id,x,z,yaw,pitch,fov,width,height,hour,weather,quality},live,source,credit,check}
  matchView(row,{...row,live:[x,z,yaw,pitch,fov,live[5]]})
  await shot(page,dir,key)
  if(previous)row.metrics=await compare(page,row)
  row.passes=weather==='Clear'&&quality===1?await diagnostics(page,key):[]
  review.records.push(row)
  console.log(key,row.metrics??'captured')
}

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,offline:true,console:true,deviceScaleFactor:1})
  review.chrome=browser.version()
  assert.deepEqual(await page.evaluate(()=>sim.city.places.map(p=>p.id).sort()),cameras.map(c=>c.id).sort())
  await page.addScriptTag({content:await bundle("export {MeshBasicMaterial,MeshLambertMaterial,MeshMatcapMaterial} from 'three'",{globalName:'reviewMaterials'})})
  await page.addScriptTag({content:'window.reviewDifference='+difference.toString()})
  await page.evaluate(()=>{
    document.body.classList.add('clean')
    // Observe the game's own scene without exposing additional runtime APIs.
    const {renderer,cam}=sim,render=renderer.render
    renderer.render=function(scene,camera){
      if(camera===cam&&scene.isScene){window.reviewScene=scene;renderer.render=render}
      return render.call(this,scene,camera)
    }
  })
  for(const c of selected)for(const config of settings)await capture(page,c,config)
  if(options.motion)for(const mode of ['Walk','Drive'])await movie(page,mode)
  assert.deepEqual(errors,[])
})
assert.equal((await hashStandalone(file)).sha256,sha256,'Build changed during review')
await writeFile(join(dir,'index.html'),report(review))
await writeFile(join(dir,'manifest.json'),JSON.stringify(review,null,2))
console.log(join(dir,'index.html'))

async function movie(page,mode){
  const drive=mode==='Drive',fps=15,seconds=4
  await page.setViewportSize({width:768,height:432})
  await page.evaluate(()=>{
    Object.assign(sim.sky,{quality:1,hour:14,weather:'Clear'})
    sim.sky.set()
    sim.resize()
  })
  await jumpTo(page,'april')
  const points=await page.evaluate(drive=>{
    const {player:p,city}=sim
    if(!drive)return [[63,-489],[55.2,-495.26]]
    p.toggle('opening')
    if(!p.drive||Math.hypot(p.x-69,p.z+478)>3)throw Error('Unexpected Sobornyi lane')
    return [[p.x,p.z],...city.roads.find(r=>r.id===160348224).p]
  },drive)
  const frames=route(points,drive?20:1.5,seconds,fps)
  const place=pose=>{
    const {player:p,world}=sim
    Object.assign(p,pose,{pitch:0,y:world.ground(pose.x,pose.z,p.y)})
    if(!p.drive&&!p.free(p.x,p.z))throw Error('Walk obstructed at '+p.x+','+p.z)
  }
  await page.evaluate(place,frames[0])
  await settle(page)
  // This is a sampled camera path. Encoding and browser readback would distort
  // real frame times, so keep the production driveReplay benchmark separate.
  const images=[]
  for(const pose of frames){
    await page.evaluate(place,pose)
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    images.push(await page.screenshot({type:'jpeg',quality:92}))
  }
  execFileSync('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate',String(fps),'-i','pipe:0',
    '-vcodec','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart','-n',join(dir,mode+'.mp4')],
  {input:Buffer.concat(images)})
  review.movies.push(mode)
  console.log(mode,frames.length,'frames')
}
