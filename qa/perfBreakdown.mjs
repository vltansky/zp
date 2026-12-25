// Deterministic performance breakdown: draw calls by subsystem, compiled
// WebGL programs by cache key, top VRAM textures, scene-graph node/LOD counts,
// and mobile oversized texture resize warnings.
//   node qa/perfBreakdown.mjs [phone|day] [--out dir] [--strict] [--html file]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {openGame,withBrowser} from './harness.mjs'
import {gpuMemory} from './gpuMemory.mjs'

const root=resolve(import.meta.dirname,'..')
const {values:opt,positionals}=parseArgs({allowPositionals:true,options:{
  html:{type:'string'},out:{type:'string',default:join(root,'dist/qa/perf-breakdown')},strict:{type:'boolean'}}})
const parts=positionals.length?positionals:['phone','day']

const presets={
  phone:{
    device:{query:'qa&mobile=1',viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1},
    view:{id:'phone-avenue',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54},
    // Standalone HTML bundles desktop WebP scans (Vite preview emits .mobile.webp
    // and is checked with <= 2 in qa/mobileBootProfile.mjs --strict).
    maxResizeWarnings:16,
  },
  day:{
    device:{query:'qa',viewport:{width:640,height:400}},
    view:{id:'day-avenue',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54},
    maxResizeWarnings:0,
  },
}

// Deterministic held clock matching qa/guard.mjs so counts repeat identically.
function heldClock(){
  const raf=window.requestAnimationFrame.bind(window)
  let queue=[],id=0,allowed=Infinity,time=1000,seed=1
  const held=window.__held={}
  performance.now=()=>time
  Math.random=()=>{
    seed=seed+0x6D2B79F5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
  window.requestAnimationFrame=f=>{queue.push([++id,f]);return id}
  window.cancelAnimationFrame=n=>{queue=queue.filter(q=>q[0]!==n)}
  const pump=()=>{
    raf(pump)
    if(!queue.length||allowed<=0)return
    allowed--;time+=1000/30
    const now=queue;queue=[]
    for(const [,f] of now)f(time)
    if(!allowed)held.done?.()
  }
  raf(pump)
  held.stop=()=>{allowed=0}
  held.reset=t=>{time=t;seed=1}
  held.run=n=>new Promise(r=>{held.done=r;allowed=n})
}

const run=(page,n)=>page.evaluate(n=>__held.run(n),n)
const MB=b=>+(b/2**20).toFixed(2)

async function measure(part){
  const cfg=presets[part]
  if(!cfg)throw Error('Unknown part '+part+' (use phone or day)')
  const resizeWarnings=[]
  let summary
  await withBrowser(async browser=>{
    const {page,errors}=await openGame(browser,{
      ...cfg.device,file:opt.html,init:[gpuMemory,heldClock],console:true,maxLength:400,timeout:300_000,
      setup:p=>{
        p.on('console',m=>{
          const text=m.text()
          if(/Texture has been resized|Image in DataTexture is too big/.test(text))resizeWarnings.push(text)
        })
      }
    })
    await page.evaluate(()=>__held.stop())
    const v=cfg.view
    const arrive=time=>page.evaluate(({v,time})=>{
      __held.reset(time)
      const {sky,city,jump,district}=sim
      sky.rain.offset.set(0,0,0);sky.rain.cursor=sky.rain.owed=0
      sky.hour=14;sky.weather='Clear';sky.set()
      jump({...city.places[0],id:'probe',p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
      document.body.classList.add('clean')
      district.load(Infinity)
    },{v,time})
    await arrive(1e5)
    await run(page,6)
    for(let quiet=0,n=0,last;quiet<2;n++){
      if(n>30)throw Error(v.id+' did not settle')
      await new Promise(r=>setTimeout(r,500))
      await run(page,2)
      const {busy,revision}=await page.evaluate(()=>({busy:sim.glazing.busy||!!sim.bounce?.busy||sim.district.queue.length>0,
        revision:[sim.district.shadowRevision,sim.landmarkStream.revision,sim.renderer.info.programs.length].join()}))
      quiet=busy||revision!==last?0:quiet+1
      last=revision
    }
    await arrive(2e5)
    await run(page,6)

    // Hook renderBufferDirect for one exact frame to attribute draws by top-level subsystem.
    await page.evaluate(()=>{
      const r=sim.renderer,orig=r.renderBufferDirect.bind(r)
      const byGroup=new Map()
      const bucket=(o,scene)=>{
        let cur=o,last=o
        while(cur&&cur.parent&&cur.parent!==scene){last=cur;cur=cur.parent}
        const rootName=cur?.name||last?.name||o.name||o.type
        if(rootName.startsWith('page')){
          let c=o
          while(c&&c.parent&&c.parent!==cur)c=c.parent
          return 'page/'+(c?.name||o.name||o.type)
        }
        return rootName
      }
      window.__breakdown={byGroup,scene:null,active:true}
      r.renderBufferDirect=function(cam,scene,geo,mat,obj,grp){
        if(window.__breakdown.active){
          if(scene?.isScene&&scene.children.length>(window.__breakdown.scene?.children.length||0)){
            window.__breakdown.scene=scene
          }
          const key=bucket(obj,scene)
          byGroup.set(key,(byGroup.get(key)||0)+1)
        }
        return orig(cam,scene,geo,mat,obj,grp)
      }
    })
    await run(page,1)
    summary=await page.evaluate(()=>{
      window.__breakdown.active=false
      const draws=[...window.__breakdown.byGroup.entries()].sort((a,b)=>b[1]-a[1])
      const totalDraws=draws.reduce((s,[,n])=>s+n,0)

      // Scene-graph complexity & material/program audit.
      let nodes=0,visible=0,lods=0,matAuto=0,matWorldAuto=0,unkeyedObc=0
      const mats=new Set(),progKeys=new Map()
      const rootScene=window.__breakdown.scene
      rootScene?.traverse(o=>{
        nodes++
        if(o.visible)visible++
        if(o.isLOD)lods++
        if(o.matrixAutoUpdate)matAuto++
        if(o.matrixWorldAutoUpdate)matWorldAuto++
        const list=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]
        for(const m of list){
          if(!m||mats.has(m))continue
          mats.add(m)
          const obcStr=m.onBeforeCompile?m.onBeforeCompile.toString():''
          const hasObc=obcStr.length>28
          const rawKey=m.customProgramCacheKey?.()||''
          const isDefaultKey=!rawKey||rawKey===obcStr
          if(hasObc&&isDefaultKey)unkeyedObc++
          const label=!isDefaultKey?rawKey.slice(0,60):(hasObc?`${m.type}(unkeyedOBC)`:m.type)
          progKeys.set(label,(progKeys.get(label)||0)+1)
        }
      })

      const {textures,buffers,vertices}=__gpu
      const texRows=[...textures.values()].map(t=>({
        bytes:[...t.levels.values()].reduce((s,v)=>s+v,0),
        w:t.w||0,h:t.h||0,depth:t.depth||1,format:t.format||0
      })).sort((a,b)=>b.bytes-a.bytes)
      const totalTex=texRows.reduce((s,t)=>s+t.bytes,0)
      const totalBuf=[...buffers.values()].reduce((s,b)=>s+b.bytes,0)
      const totalGeo=[...vertices.values()].reduce((s,v)=>s+v,0)

      return {
        draws:totalDraws,
        drawsByGroup:draws.slice(0,15),
        programs:sim.renderer.info.programs.length,
        materials:mats.size,
        unkeyedObcMaterials:unkeyedObc,
        topMaterialKeys:[...progKeys.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15),
        scene:{nodes,visible,lods,matrixAutoUpdate:matAuto,matrixWorldAutoUpdate:matWorldAuto},
        vram:{
          textureBytes:totalTex,bufferBytes:totalBuf,geometryBytes:totalGeo,
          textureCount:texRows.length,
          topTextures:texRows.slice(0,12),
        },
      }
    })
    if(errors.length)throw Error(`${part}: page errors\n`+errors.slice(0,5).join('\n'))
  })

  summary.resizeWarnings=resizeWarnings
  console.log(`\n=== ${part.toUpperCase()} (${cfg.view.id}) ===`)
  console.log(`Draws: ${summary.draws} | Programs: ${summary.programs} | Materials: ${summary.materials} (unkeyed OBC: ${summary.unkeyedObcMaterials})`)
  console.log(`Scene: nodes=${summary.scene.nodes} visible=${summary.scene.visible} LODs=${summary.scene.lods} matrixAuto=${summary.scene.matrixAutoUpdate} matrixWorldAuto=${summary.scene.matrixWorldAutoUpdate}`)
  console.log(`VRAM: texture=${MB(summary.vram.textureBytes)} MB (${summary.vram.textureCount} textures) | geometry=${MB(summary.vram.geometryBytes)} MB | buffer=${MB(summary.vram.bufferBytes)} MB`)
  console.log(`Resize warnings: ${resizeWarnings.length}`)
  console.log('Top draw groups:')
  for(const [k,n] of summary.drawsByGroup.slice(0,10))console.log(`  ${String(n).padStart(4)}  ${k}`)
  console.log('Top material/cache-key buckets:')
  for(const [k,n] of summary.topMaterialKeys.slice(0,10))console.log(`  ${String(n).padStart(4)}  ${k}`)

  if(opt.strict){
    assert.ok(resizeWarnings.length<=cfg.maxResizeWarnings,
      `${part}: ${resizeWarnings.length} oversized texture resize warnings (max ${cfg.maxResizeWarnings}):\n`+resizeWarnings.join('\n'))
  }
  return summary
}

await mkdir(opt.out,{recursive:true})
const report={}
for(const part of parts)report[part]=await measure(part)
await writeFile(join(opt.out,`breakdown-${parts.join('-')}.json`),JSON.stringify(report,null,2)+'\n')
console.log(`\nSaved breakdown to ${join(opt.out,`breakdown-${parts.join('-')}.json`)}`)
