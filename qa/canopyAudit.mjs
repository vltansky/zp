import {nearPool,mappedPool} from '../src/basinPlan.ts'
import {fixtureChanges} from './walkGaps.ts'
import {withBrowser,openGame,settle} from './harness.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'

const [game,file='dist/crowns.json',views,previous]=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:game,viewport:{width:870,height:520},console:true,noRaster:true})
  await settle(page,{glazing:false})
  // Pull both centres and rings from the loaded build. A newer checkout
  // must never silently change a saved game's route or basin dimensions.
  const pools=await page.evaluate(()=>sim.city.items.filter(i=>i.type==='fountain'))
  const routes=views==='--pools'
    ?pools.map(({p:[x,z]},i)=>({id:'pool'+i,x,z}))
    :views?JSON.parse(await readFile(views,'utf8')):null
  const report=await page.evaluate(async routes=>{
    const {district,city,sky,renderer}=sim
    const levels=[]
    // The desktop low tier keeps the near shadow when environment lighting
    // is present. Exercise the software fallback on the same page too.
    let lowLit,lowWithoutEnvironment
    for(const q of [2,0,1]){
      if(q===0){
        const env=sky.scene.environment
        lowLit=env!==null
        try{
          sky.scene.environment=null
          sky.quality=0
          sky.set()
          lowWithoutEnvironment=sky.sun.castShadow
        }finally{sky.scene.environment=env}
      }
      sky.quality=q;sky.set();sim.resize()
      for(let f=0;f<4;f++)await new Promise(r=>requestAnimationFrame(r))
      levels.push([q,sky.sun.castShadow,sky.sun.shadow.map?.width])
    }
    const pages=new Set(),trees=[],trunks=[]
    let conflicts=0,scenery=0
    // The perimeter itself is a wall. Only exact matches from the external
    // survey without a collision circle can be classified as scenery.
    const backdrop=new Set()
    for(const [i,j,code] of city.scenery?.crowns??[]){
      const a=atob(code)
      for(let k=0;k<a.length;k+=3){
        const x=i*128+a.charCodeAt(k)*.5+.25,z=j*128+a.charCodeAt(k+1)*.5+.25
        backdrop.add(x+','+z)
      }
    }
    // Count the rendered full-tree sprites, not raw detections. The detailed
    // hand-built courtyard crowns have multiple cards per branch and stay out.
    const places=routes?.map(({x,z,id})=>({id,p:[x,z]}))??city.places
    const radius=routes?1:2
    for(const {p:[x,z],id} of places){
      for(let i=Math.floor(x/128)-radius;i<=Math.floor(x/128)+radius;i++)
        for(let j=Math.floor(z/128)-radius;j<=Math.floor(z/128)+radius;j++){
          const key=i*65536+j
          if(pages.has(key))continue
          pages.add(key)
          district.update(i*128+64,j*128+64,0,0)
          // A live frame can leave an unfinished neighbouring page at the
          // queue head. Finish it under its own key before isolating this page.
          if(district.pending){
            const {request}=district.pending
            district.queue=[request]
            district.load(Infinity)
          }
          district.queue=[{i,j,priority:0,lod:0,architecture:0}]
          district.load(Infinity)
          const cell=district.pages.get(key)
          // The crown mesh also draws overhanging branches. Only a stem
          // with a matching collision circle counts as a solid tree. Use
          // float32 centres to match Three's instance matrices exactly.
          const centres=new Set(cell.blocks.map(([x,z])=>Math.fround(x)+','+Math.fround(z)))
          const seen=new Set()
          cell.group.traverse(m=>{
            // Earlier bundles have no geometry name. Recognize their foliage
            // by the lighting and coverage pass, independent of alpha tuning.
            if(!m.isInstancedMesh)return
            const crown=m.geometry.name==='survey-crown'
            if(!crown&&!(m.geometry.attributes.position.count===4&&m.material.isMeshLambertMaterial&&m.material.alphaToCoverage&&m.material.map))return
            const a=m.instanceMatrix.array
            for(let k=0;k<m.count;k++){
              // The same foliage is also used by low bushes in authored yards.
              const x=a[k*16+12],z=a[k*16+14],key=x+','+z
              const height=crown?a[k*16+13]-sim.world.height(x,z)+a[k*16+5]*.52:a[k*16+5]
              if(height<4.99)continue
              if(seen.has(key))continue
              seen.add(key)
              if(backdrop.has(key)){
                const [l,t,r,b]=city.bounds
                if(centres.has(key)||x>=l&&x<=r&&z>=t&&z<=b||sim.world.wet(x,z))conflicts++
                scenery++
                continue
              }
              trees.push([x,z,id])
              if(centres.has(key))trunks.push([x,z])
              if(sim.world.wall(x,z,.1)||sim.world.wet(x,z))conflicts++
            }
          })
        }
      await new Promise(r=>requestAnimationFrame(r))
    }
    return {levels,lowLit,lowWithoutEnvironment,pages:pages.size,keys:[...pages],scenery,conflicts,trees,trunks,lost:renderer.getContext().isContextLost()}
  },routes)
  const survey={items:pools}
  if(views==='--pools')assert.ok(pools.some(mappedPool),'No mapped basins in this build')
  // Only collision centres count. Branches can overhang a rim.
  report.rimConflicts=report.trunks.filter(([x,z])=>nearPool(survey,x,z))
  if(previous){
    const old=JSON.parse(await readFile(previous,'utf8'))
    assert.deepEqual(report.keys,old.keys,'Compare the same pages in the same order')
    assert.ok(!old.lost&&!report.lost)
    const points=list=>list.map(p=>['trunk',p])
    Object.assign(report,fixtureChanges(points(old.trunks),points(report.trunks)))
  }
  await writeFile(file,JSON.stringify(report))
  const {levels,pages,scenery,conflicts,trees,trunks,lost,added,removed}=report
  console.log({levels,pages,scenery,conflicts,trees:trees.length,trunks:trunks.length,lost,errors,
    added:added?.length,removed:removed?.length})
  assert.ok(report.trees.length>0&&!report.lost)
  assert.deepEqual(errors,[])
  assert.equal(report.conflicts,0)
  assert.deepEqual(report.rimConflicts,[])
  if(process.argv.length===2){
    assert.equal(report.lowWithoutEnvironment,false)
    assert.deepEqual(report.levels.map(([q,active])=>[q,active]),[[2,true],[0,report.lowLit],[1,true]])
    assert.equal(report.levels[2][2],2048)
  }
})
