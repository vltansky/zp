import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {previewCache,previewSelection} from './placePreview.mjs'
import {buildKey,fileHash,snapshot} from './placeBuild.mjs'
import {capture,checkPixels,reuseBaseline,checkFrame,contactSheet,validateViews,sampleClearance} from './placeCapture.mjs'

function temp(t:{after:(fn:()=>void)=>void}){
  const path=mkdtempSync(join(tmpdir(),'place-qa-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  return path
}

const pose={id:'house-2',x:20,z:40,pitch:.1,yaw:2.2,fov:60}
test('place capture binds camera, lighting, resolution and free position',()=>{
  validateViews([pose])
  for(const c of [{id:'../other'},{id:'a/b'},{x:NaN},{crop:[1.2,.4]},{viewportHeight:-1}]){
    assert.throws(()=>validateViews([{...pose,...c}]))
  }
  assert.throws(()=>validateViews([]))
  assert.throws(()=>validateViews([pose,pose]))
  const frame={...pose,free:true,lost:false,hour:13,quality:1,weather:'Clear',eye:1.64,height:30,width:100,pixels:80}
  checkFrame(pose,frame,frame)
  for(const k of Object.keys(frame).filter(k=>k!=='id')){
    assert.throws(()=>checkFrame(pose,{...frame,[k]:k==='free'?false:111},frame))
  }
})

test('matched pair refuses edited baseline or changed camera before scheduling Chrome',async t=>{
  const dir=temp(t),poses=join(dir,'poses.json'),before=join(dir,'before')
  mkdirSync(before)
  const args={dir,phase:'verify',way:42,poses}
  writeFileSync(poses,JSON.stringify([pose]))
  writeFileSync(join(before,'results.json'),JSON.stringify({way:42,views:[{...pose,hour:17}]}))
  await assert.rejects(capture(args),/lighting changed/)
  writeFileSync(join(before,'results.json'),JSON.stringify({way:42,views:[pose],sha256:'fake'}))
  writeFileSync(join(before,'Zaporizhzhia.html'),'replaced')
  await assert.rejects(capture(args),/Baseline build changed/)
  await assert.rejects(capture({...args,phase:'start'}),/Baseline build changed/)
})

test('place build key follows all current game QA inputs, untracked changes and deleted files',t=>{
  const dir=temp(t)
  for(const sub of ['qa','src','data','assets','changes'])mkdirSync(join(dir,sub))
  const allowed=[...readFileSync('.github/workflows/site.yml','utf8').matchAll(/^\s+- '(qa\/[^']+)'$/gm)].map(m=>m[1])
  assert.ok(allowed.includes('qa/cameras.json'))
  const paths=[...allowed,'src/test.ts','data/city.json','assets/start.png','changes/entry.md','changes/map.json','build.mjs','pnpm-lock.yaml']
  for(const name of paths){
    const before=buildKey(dir)
    writeFileSync(join(dir,name),'first')
    const added=buildKey(dir)
    assert.notEqual(added,before,name)
    writeFileSync(join(dir,name),'other')
    assert.notEqual(added,buildKey(dir),name)
    renameSync(join(dir,name),join(dir,'ignored'))
    assert.equal(buildKey(dir),before,name)
  }
})

test('place snapshots reuse identical builds, preserve the first copy and reject corruption',t=>{
  const dir=temp(t),input=join(dir,'source'),first=join(dir,'first'),next=join(dir,'next')
  const key='a'.repeat(64)
  writeFileSync(input,'game')
  assert.equal(snapshot(dir,key,first),null)
  const miss=snapshot(dir,key,first,()=>input)
  assert.equal(miss.cacheHit,false)
  writeFileSync(first,'edited')
  const hit=snapshot(dir,key,next,()=>assert.fail('unexpected build'))
  assert.deepEqual(hit,{...miss,cacheHit:true})
  assert.deepEqual(snapshot(dir,key,next),hit)
  assert.equal(readFileSync(next,'utf8'),'game')
  writeFileSync(join(dir,key,'Zaporizhzhia.html'),'broken')
  assert.throws(()=>snapshot(dir,key,next,()=>input),/Corrupt/)
})

test('contact sheet includes full view and matching crop, with gaps for missing references',async t=>{
  const dir=temp(t),base=join(dir,'base'),refs=join(dir,'refs')
  mkdirSync(base);mkdirSync(refs)
  const views=[pose,{...pose,id:'b',crop:[0,1]}]
  for(const c of views)for(const folder of [base,dir]){
    await sharp({create:{width:91,height:55,channels:3,background:'green'}}).png().toFile(join(folder,c.id+'.png'))
  }
  await sharp(join(dir,'b.png')).jpeg().toFile(join(refs,'b.jpg'))
  const sheet=await contactSheet(views,dir,base,refs)
  const {width,height}=await sharp(sheet).metadata()
  assert.equal(width,3*364)
  assert.equal(height,26+2*(26+2*198))
})

test('clearance samples both driving directions and checks the final passage',()=>{
  const clearance={from:[20,40],to:[21,40],mode:'drive'}
  const camera={...pose,clearance}
  validateViews([camera])
  assert.throws(()=>validateViews([{...camera,clearance:{...clearance,to:[200,300]}}]))
  const player={free:(x:number,z:number,drive:boolean,yaw:number)=>!drive||yaw<Math.PI||x!==21}
  const blocked=sampleClearance(clearance,player)
  assert.deepEqual(blocked,{samples:6,blocked:1,first:[21,40]})
  const clear=sampleClearance({...clearance,mode:'walk'},player)
  const frame={...pose,free:true,lost:false,hour:13,eye:1.64,height:30,clearance:blocked}
  checkFrame(camera,frame,undefined)
  assert.throws(()=>checkFrame(camera,frame,frame),/blocked along drive/)
  checkFrame(camera,{...frame,clearance:clear},frame)
})

test('incremental previews reuse only intact matching views and never limit verification',async t=>{
  const dir=temp(t),poses=join(dir,'poses.json')
  const views=[pose,{...pose,id:'other'}]
  assert.deepEqual(previewSelection(views,['other']),[views[1]])
  assert.throws(()=>previewSelection(views,['unknown']))
  writeFileSync(poses,JSON.stringify(views))
  await assert.rejects(capture({dir,poses,phase:'verify',viewIds:['other']}),/Only previews/)
  const build={key:'current',sha256:'build'},base={sha256:'baseline',views}
  const folder=()=>mkdtempSync(join(dir,'preview-'))
  const first=folder(),image=join(first,'other.png')
  writeFileSync(image,'current')
  previewCache(dir,first,base,build,[views[1]]).save([{id:'other',sha256:fileHash(image)}])
  const both=folder(),cache=previewCache(dir,both,base,build,views)
  assert.deepEqual(cache.pending,[pose])
  assert.equal(readFileSync(join(both,'other.png'),'utf8'),'current')
  assert.deepEqual(previewCache(dir,folder(),base,{...build,key:'edited'},views).pending,views)
  assert.deepEqual(previewCache(dir,folder(),{...base,views:[pose]},build,views).pending,views)
  writeFileSync(image,'corrupt')
  assert.deepEqual(previewCache(dir,folder(),base,build,views).pending,views)
})

test('a corrected street baseline copies only unchanged, hash-checked frames',t=>{
  const dir=temp(t),before=join(dir,'before'),out=join(dir,'out')
  mkdirSync(before)
  mkdirSync(out)
  const file=join(before,'Zaporizhzhia.html'),pic=join(before,pose.id+'.png')
  writeFileSync(file,'offline')
  writeFileSync(pic,'image')
  const build={key:'build',sha256:fileHash(file)}
  const views=[pose,{...pose,id:'second'}]
  const rows=views.map(v=>({...v,free:true,lost:false,sha256:fileHash(pic)}))
  const captureVersion=['placeCapture','harness','cityRoundProbe'].map(name=>fileHash(join(import.meta.dirname,name+'.mjs')))
  writeFileSync(join(before,'results.json'),JSON.stringify({...build,captureVersion,views,rows}))
  const corrected=[pose,{...views[1],hour:14}]
  const result=reuseBaseline(dir,out,build,corrected)
  assert.deepEqual(result.pending,[corrected[1]])
  assert.deepEqual([...result.reused.keys()],[pose.id])
  assert.throws(()=>reuseBaseline(dir,out,{...build,key:'changed'},corrected),/build changed/)
  writeFileSync(pic,'edited')
  assert.throws(()=>reuseBaseline(dir,out,build,corrected),/image changed/)
})

test('an apparently correct viewport cannot hide a cropped PNG',async()=>{
  const png=await sharp({create:{width:1211,height:549,channels:3,background:'black'}}).png().toBuffer()
  checkPixels(png,{width:1211,pixels:549},'street')
  assert.throws(()=>checkPixels(png,{width:1211,pixels:636},'street'),/cropped/)
})
