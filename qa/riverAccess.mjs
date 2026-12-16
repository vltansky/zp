import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {shoreExit} from './shoreExit.mjs'

const folder=process.argv[2]??'dist/shore'
const source=pathToFileURL(resolve(process.argv[3]??'dist/Zaporizhzhia.html'))
const read=async file=>JSON.parse(await readFile(folder+'/'+file+'.json','utf8'))
const rows=await read('pierSurvey'),views=await read('pierViews')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:920,height:600}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
  await page.goto(source.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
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
  assert.deepEqual(results.filter(r=>!r.active||r.active.blocked).map(r=>r.id).sort(),[1109766663,1109766664])
}finally{await browser.close()}
