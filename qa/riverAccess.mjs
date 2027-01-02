import {withBrowser,openGame} from './harness.mjs'
import {surveyPiers} from './pierSurvey.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {guidePiers} from '../src/lockPlan.ts'
import {shoreExit} from './shoreExit.mjs'

const folder=process.argv[2]??'dist/shore'
const source=process.argv[3]
// Build fresh poses and routes for this map even after a clean Vite build.
const {rows,views}=await surveyPiers(folder)
// Lock walls retain pier tags in the survey but have no walkable deck.
assert.deepEqual(rows.filter(r=>!r.exit.seeds).map(r=>r.id).sort(),[...guidePiers].sort())
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{noRaster:'runner',file:source,viewport:{width:920,height:600},console:true,frames:4})
  // Search again after streaming. A tree, vehicle or fence may obstruct
  // the shortest route even when the footprints alone suggest a path.
  await page.addScriptTag({content:'window.shoreExit='+shoreExit.toString()})
  const results=[]
  for(const {id,exit} of rows.filter(v=>!v.dry||!v.exit.path||v.id===883123838)){
    const view=views.find(v=>v.id===String(id))
    const start=await page.evaluate(view=>{
      const {sky,stats,city,jump}=sim
      document.body.classList.add('clean')
      sky.quality=1;sky.hour=14;sky.set()
      const {x,z,yaw}=view
      jump({...city.places[0],p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},view)
      return stats.frames
    },view)
    await page.waitForFunction(t=>sim.stats.frames>t+6&&!sim.district.queue.length,start)
    const row=await page.evaluate(({id,initial})=>{
      const {world:w,player:p,renderer}=sim
      const pier=w.city.shore.piers.find(v=>v.id===id)
      const {path,seeds}=window.shoreExit(w,p,pier)
      function check(path){
        if(!path)return null
        let blocked=0,max=0
        for(let k=1;k<path.length;k++){
          const [x,z]=path[k-1],[a,b]=path[k]
          for(let j=0;j<=8;j++)if(!p.free(x+(a-x)*j/8,z+(b-z)*j/8,false))blocked++
          max=Math.max(max,Math.abs(w.ground(x,z)-w.ground(a,b)))
        }
        return {blocked,max}
      }
      return {id,seeds,initial:check(initial),active:check(path),path,
        free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    },{id,initial:exit.path})
    console.log(id,row.initial?.blocked,row.active?.blocked,row.path?.length)
    results.push(row)
    await page.screenshot({path:folder+'/'+id+'.png'})
  }
  await writeFile(folder+'/exitChecks.json',JSON.stringify({results,errors},null,1))
  assert.deepEqual(errors,[])
  assert.ok(results.every(r=>r.free&&!r.lost))
  assert.deepEqual(results.filter(r=>!r.seeds).map(r=>r.id).sort(),[...guidePiers].sort())
  const decks=results.filter(r=>!guidePiers.has(r.id))
  assert.deepEqual(decks.filter(r=>!r.active||r.active.blocked).map(r=>r.id).sort(),[1109766663,1109766664])
})
