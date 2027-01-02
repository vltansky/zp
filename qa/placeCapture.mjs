// Capture once at full fidelity and send only a compact sheet back for review.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,realpathSync,mkdtempSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {probeCell} from './cityRoundProbe.mjs'
import {withBrowser,openGame,jumpTo,settle} from './harness.mjs'
import {previewCache,previewSelection} from './placePreview.mjs'
import {acquire} from './schedule.mjs'
import {buildKey,fileHash,freezeBuild} from './placeBuild.mjs'
export {buildKey}

const read=path=>JSON.parse(readFileSync(path,'utf8'))
const write=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2)+'\n')
const query='qa&reference&reel&season=summer'
const loading={width:320,height:194}
const settled={drain:true,timeout:240_000}
const tiny=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.001

export function validateViews(views){
  assert.ok(Array.isArray(views)&&views.length,'No street views. Supply matched custom poses.')
  const ids=new Set()
  for(const c of views){
    assert.match(c.id,/^[a-z0-9_-]+$/i)
    assert.ok(!ids.has(c.id.toLowerCase()),'Duplicate camera '+c.id)
    ids.add(c.id.toLowerCase())
    assert.ok([c.x,c.z,c.yaw,c.pitch,c.fov].every(Number.isFinite)&&c.fov>0&&c.fov<180,'Invalid pose '+c.id)
    for(const size of [c.viewportWidth??1120,c.viewportHeight??680])assert.ok(Number.isInteger(size)&&size>0&&size<=8192)
    if(c.eyeM!==undefined)assert(Number.isFinite(c.eyeM)&&c.eyeM>=2&&c.eyeM<=120,'Invalid eyeM')
    if(c.clearance){
      const {from,to,mode}=c.clearance
      assert.ok(['walk','drive'].includes(mode),'clearance needs walk or drive')
      for(const p of [from,to])assert.ok(Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.hypot(c.x-p[0],c.z-p[1])<=50,'clearance must stay within 50 m of the camera')
    }
    if(c.crop)assert.ok(Array.isArray(c.crop)&&c.crop.length===2&&c.crop.every(n=>Number.isFinite(n)&&n>=0&&n<=1),'crop needs normalized [u,v]')
  }
}

export function checkFrame(c,r,base){
  assert.ok(r.free&&!r.lost,c.id+' blocked or WebGL context lost')
  for(const k of ['x','z','yaw','pitch','fov'])assert.ok(tiny(c[k],r[k]),c.id+' drifted '+k+' '+r[k]+' expected '+c[k])
  if(base){
    if(c.clearance)assert.equal(r.clearance?.blocked,0,c.id+' blocked along '+c.clearance.mode+' route')
    for(const k of ['eye','height','hour'])assert.ok(tiny(base[k],r[k]),c.id+' changed '+k)
    for(const k of ['weather','quality','width','pixels'])assert.equal(r[k],base[k],c.id+' changed '+k)
  }
}

// A static local line at the current player's level. Driving checks both headings.
export function sampleClearance({from:[x,z],to:[u,v],mode},player=sim.player){
  const dx=u-x,dz=v-z,yaw=Math.atan2(dx,-dz),drive=mode==='drive'
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2))
  let blocked=0,first
  for(let i=0;i<=n;i++){
    const a=x+dx*i/n,b=z+dz*i/n
    if(!player.free(a,b,drive,yaw)||drive&&!player.free(a,b,true,yaw+Math.PI)){
      first??=[a,b]
      blocked++
    }
  }
  return {samples:n+1,blocked,first}
}

// Used by qa:live run and by the standalone comparisons. Keep the real player
// movement and collision resolution so a displaced camera fails the check.
export default async function frames({page,errors},folder,cdp){
  const rows=[]
  for(const c of read(join(folder,'poses.json'))){
    await page.setViewportSize(loading)
    await page.evaluate(c=>{
      document.body.classList.add('clean')
      // Only the inspection camera rises. The player stays on the checked pavement.
      if(c.eyeM!==undefined)sim.replay.pose=()=>{sim.cam.position.y=sim.player.y+c.eyeM}
      else delete sim.replay.pose
      Object.assign(sim.sky,{hour:c.hour??13,weather:c.weather??'Clear',quality:c.quality??1})
      sim.sky.set()
    },c)
    await jumpTo(page,c,undefined,{...settled,frames:8})
    await page.setViewportSize({width:c.viewportWidth??1120,height:c.viewportHeight??680})
    await settle(page,{...settled,glazing:false,frames:4})
    const row=await page.evaluate(()=>{
      const {player:p,cam,renderer,sky}=sim
      return {x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch,fov:cam.fov,eye:cam.position.y-p.y,height:cam.position.y,
        width:innerWidth,pixels:innerHeight,hour:sky.hour,quality:sky.quality,weather:sky.weather,
        free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    })
    if(c.eyeM!==undefined)assert(tiny(c.eyeM,row.eye),'Camera height drifted at '+c.id)
    checkFrame(c,row)
    if(c.clearance)row.clearance=await page.evaluate(sampleClearance,c.clearance)
    const path=join(folder,c.id+'.png')
    if(cdp){
      // Keep a lossless browser screenshot. Minimize PNG compression while
      // holding the shared slot. Sheet generation happens after release.
      const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
      writeFileSync(path,Buffer.from(data,'base64'))
    }else await page.screenshot({path,timeout:120_000})
    rows.push({...row,id:c.id,sha256:fileHash(path)})
  }
  assert.deepEqual(errors,[])
  return rows
}

// Page-level LOD and blocker stability on the approach and the reverse trip.
// For an unanchored view the first camera's cell is the only known location.
async function probe(page,way,view,cells){
  const target=await page.evaluate(({way,x,z})=>{
    const {world,district,replay}=sim
    replay.hold=true
    if(district.pending){district.queue=[district.pending.request];district.load(Infinity)}
    if(way==null)return [x,z]
    const building=world.city.buildings.find(b=>b.id===way)
    if(!building)throw Error('Building absent in this build: '+way)
    const {i,j}=world.cells.get(world.owners.get(building))
    return [(i+.5)*128,(j+.5)*128]
  },{way,x:view.x,z:view.z})
  // The approach is defined by the owner cell, not by the individual way.
  const key=JSON.stringify(target)
  if(cells?.has(key))return cells.get(key)
  const {row}=await page.evaluate(probeCell,target)
  assert.deepEqual(row.map(r=>r[0]),[2,1,0,1,2])
  assert.deepEqual(row[0],row[4])
  assert.deepEqual(row[1],row[3])
  cells?.set(key,{target,row})
  return {target,row}
}

export async function contactSheet(views,folder,before,refs){
  const width=360,height=194,gutter=4,header=26,tiles=[]
  const columns=[...(refs?[[refs,'Reference']]:[]),...(before?[[before,'Before']]:[]),[folder,before?'Current':'Before']]
  const background='#142a32'
  const label=(s,left,top)=>tiles.push({left,top,input:Buffer.from(`<svg width="${width}" height="${header}"><text x="6" y="18" font-family="sans-serif" font-size="14" fill="white">${s}</text></svg>`)})
  for(const [col,[dir,name]] of columns.entries()){
    const left=col*(width+gutter)
    label(name,left,0)
    for(const [i,c] of views.entries()){
      const top=header+i*(header+2*(height+gutter))
      const file=['png','jpg','jpeg'].map(ext=>join(dir,c.id+'.'+ext)).find(existsSync)
      if(!file){label(c.id+' — unavailable',left,top);continue}
      label(c.id,left,top)
      const {data,info}=await sharp(file).rotate().png().toBuffer({resolveWithObject:true})
      const [u,v]=c.crop??[.5,.5],w=Math.max(1,Math.floor(info.width/2)),h=Math.max(1,Math.floor(info.height/2))
      const clip=(n,d,size)=>Math.round(Math.max(0,Math.min(d-size,n*d-size/2)))
      const crop={left:clip(u,info.width,w),top:clip(v,info.height,h),width:w,height:h}
      for(const row of [0,1]){
        const image=sharp(data)
        if(row)image.extract(crop)
        const input=await image.resize(width,height,{fit:'contain',background}).png().toBuffer()
        tiles.push({input,left,top:top+header+row*(height+gutter)})
      }
    }
  }
  const sheet=join(folder,'comparison.jpg')
  await sharp({create:{width:columns.length*(width+gutter),height:header+views.length*(header+2*(height+gutter)),channels:3,background}})
    .composite(tiles).jpeg({quality:88}).toFile(sheet)
  return sheet
}

function live(file,...args){
  const run=()=>execFileSync(process.execPath,[join(import.meta.dirname,'live.mjs'),...args],
    {encoding:'utf8',env:{...process.env,ZP_LIVE_FILE:file},stdio:['ignore','pipe','pipe']})
  try{return JSON.parse(run())}
  catch(e){
    if(args[0]==='stop'&&/No live session|Live session is gone/.test(e.stderr))return
    throw e
  }
}

export function stopPreview(dir){
  const file=join(dir,'preview.html')
  if(existsSync(file))live(realpathSync(file),'stop')
}

export async function capture(options){
  const dir=realpathSync(options.dir)
  if(options.phase==='verify')stopPreview(dir)
  try{return await runCapture({...options,dir})}
  catch(e){
    if(options.phase==='preview')stopPreview(dir)
    throw e
  }
}

const captureVersion=()=>['placeCapture','harness','cityRoundProbe'].map(name=>fileHash(join(import.meta.dirname,name+'.mjs')))

export function reuseBaseline(prior,folder,build,views){
  validateViews(views)
  const before=join(prior,'before'),base=read(join(before,'results.json'))
  assert(base.key===build.key&&base.sha256===build.sha256&&fileHash(join(before,'Zaporizhzhia.html'))===build.sha256,
    'Baseline build changed. Omit --reuse.')
  assert.deepEqual(base.captureVersion,captureVersion(),'Capture code changed. Omit --reuse.')
  const reused=new Map()
  for(const view of views){
    const i=base.views.findIndex(c=>c.id===view.id)
    if(i<0||JSON.stringify(base.views[i])!==JSON.stringify(view))continue
    const row=base.rows[i],name=view.id+'.png',dest=join(folder,name)
    assert.equal(row.id,view.id)
    checkFrame(view,row)
    copyFileSync(join(before,name),dest)
    assert.equal(fileHash(dest),row.sha256,'Baseline image changed. Omit --reuse.')
    reused.set(view.id,row)
  }
  assert(reused.size<views.length,'All views unchanged. Continue the original task.')
  return {reused,pending:views.filter(v=>!reused.has(v.id))}
}

async function runCapture({dir,phase,way,ways,poses,refs,viewIds,reuse}){
  assert(!reuse||phase==='start'&&ways,'Only street baselines accept --reuse')
  assert.ok(['start','preview','verify'].includes(phase))
  const all=read(poses),before=join(dir,'before'),preview=join(dir,'preview.html')
  validateViews(all)
  const start=phase==='start',warm=phase==='preview'
  assert.ok(warm||viewIds===undefined,'Only previews can select views')
  const views=previewSelection(all,viewIds)
  const base=start&&!existsSync(before)?null:read(join(before,'results.json'))
  if(base){
    assert.equal(base.way,way)
    assert.deepEqual(all,base.views,'Camera or lighting changed. Recapture both builds.')
    assert.equal(fileHash(join(before,'Zaporizhzhia.html')),base.sha256,'Baseline build changed')
    assert.deepEqual(base.rows.map(r=>r.id),all.map(c=>c.id),'Incomplete baseline')
    for(const row of base.rows)assert.equal(fileHash(join(before,row.id+'.png')),row.sha256,'Baseline image changed')
    // A crash after publishing the complete baseline may precede the caller's state update.
    if(start){
      assert.equal(base.key,buildKey(),'Baseline already captured on different inputs. Start in a new directory.')
      const sheet=join(before,'comparison.jpg')
      assert.ok(existsSync(sheet),'Missing baseline sheet')
      return {folder:before,sheet,sha256:base.sha256,key:base.key,cacheHit:true,buildMs:0,waitMs:0,
        checks:{matched:0,free:base.rows.length,routes:base.rows.filter(r=>r.clearance).length,lod:base.lod.row.map(r=>r[0])}}
    }
  }
  const folder=mkdtempSync(join(dir,phase+'-'))
  const file=warm?preview:join(folder,'Zaporizhzhia.html')
  const build=await freezeBuild(file)
  const cache=warm?previewCache(dir,folder,base,build,views):reuse?reuseBaseline(reuse,folder,build,views):null
  const pending=cache?.pending??views
  const reusedViews=cache?[...cache.reused.keys()]:[]
  write(join(folder,'poses.json'),pending)
  let fresh=[],lod,waitMs=0,browserMs=0
  if(pending.length){
    const since=Date.now(),release=await acquire('scenario','place '+phase)
    waitMs=Date.now()-since
    try{
      if(warm){
        let state=live(file,'start','--query',query)
        if(state.sha256!==build.sha256)state=live(file,'reload')
        assert.equal(state.sha256,build.sha256)
        fresh=live(file,'run',import.meta.filename,folder).value
      }else{
        await withBrowser(async browser=>{
          const game=await openGame(browser,{file,viewport:loading,query,deviceScaleFactor:1,console:true,timeout:300_000})
          const cdp=ways?await game.page.context().newCDPSession(game.page):undefined
          fresh=await frames(game,folder,cdp)
          const cells=new Map()
          lod=await probe(game.page,way,views[0],cells)
          if(ways){
            lod.others=[]
            for(const id of ways.slice(1))lod.others.push({way:id,...await probe(game.page,id,views[0],cells)})
          }
          assert.deepEqual(game.errors,[])
        })
      }
    }finally{release();browserMs=Date.now()-since-waitMs}
  }
  assert.deepEqual(fresh.map(r=>r.id),pending.map(v=>v.id))
  const rows=views.map(v=>cache?.reused.get(v.id)??fresh.find(r=>r.id===v.id))
  if(reusedViews.length)write(join(folder,'poses.json'),views)
  write(join(folder,'results.json'),{way,views,rows,lod,captureVersion:captureVersion(),...build,waitMs,browserMs,reusedViews})
  views.forEach((view,i)=>checkFrame(view,rows[i],base?.rows.find(r=>r.id===view.id)))
  cache?.save?.(fresh)
  await contactSheet(views,folder,start?null:before,refs)
  if(ways)await streetOverview(views,folder,start?null:before)
  if(start)renameSync(folder,before)
  const path=start?before:folder
  return {folder:path,sheet:join(path,'comparison.jpg'),overview:ways?join(path,'overview.jpg'):undefined,...build,waitMs,browserMs,reusedViews,
    checks:{matched:base?views.length:0,free:rows.length,routes:rows.filter(r=>r.clearance).length,lod:lod?.row.map(r=>r[0])??null}}
}

// The overview is for triage. Keep full frames and the comparison with crops.
export async function streetOverview(views,folder,before){
  const inputs=[],width=260,height=140
  const columns=before?[before,folder]:[folder]
  const background='#142a32'
  for(const [i,c] of views.entries()){
    const top=Math.floor(i/2)*(height+24),x=i%2*columns.length*(width+2)
    for(const [j,dir] of columns.entries()){
      const left=x+j*(width+2)
      const label=c.id+' '+(before&&j?'After':'Before')
      inputs.push({left,top,input:Buffer.from(`<svg width="260" height="22"><text x="3" y="16" font-family="sans-serif" font-size="13" fill="white">${label}</text></svg>`)})
      inputs.push({left,top:top+22,input:await sharp(join(dir,c.id+'.png')).resize(width,height,{fit:'contain',background}).png().toBuffer()})
    }
  }
  await sharp({create:{width:2*columns.length*(width+2),height:Math.ceil(views.length/2)*(height+24),channels:3,background}})
    .composite(inputs).jpeg({quality:88}).toFile(join(folder,'overview.jpg'))
}
