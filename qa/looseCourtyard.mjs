import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Courtyard pages need the browser. Each of the three courtyard sedans must
// name its drawn pose in its blocks, so a hit can push it loose, and a page
// rebuilt after the push must leave the car out.
const city=await readFile(new URL('../data/city.json',import.meta.url),'utf8')
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import {courtyard} from './src/courtyard.ts'
    import {World,size} from './src/geography.ts'
    import {LooseCars,released} from './src/looseCars.ts'
    fetch('/zp/city.json').then(r=>r.json()).then(data=>{
    const w=new World(data)
    const loose=new LooseCars(w,()=>false,()=>undefined)
    const report=[]
    for(const [x,z] of [[-20.83,-135.6],[-24.63,-132.35],[-45.605,-57.455]]){
      released.clear()
      const cell=w.at(Math.floor(x/size),Math.floor(z/size)),out=[]
      courtyard(w,cell,0,out)
      const own=out.filter(b=>b[4]&&b[4][0]===x&&b[4][2]===z)
      const first=own[0]?.[4]
      if(first)loose.release(first)
      const again=[]
      courtyard(w,cell,0,again)
      report.push({own:own.length,weights:own.map(b=>b[3]),after:again.filter(b=>b[4]&&b[4][0]===x&&b[4][2]===z).length,freed:released.size})
    }
    window.report=report
    }).catch(e=>{window.report=[String(e)]})
  `,{route:r=>r.url().endsWith('/city.json')?{contentType:'application/json',body:city}:undefined})
  await page.waitForFunction(()=>window.report||null,null,{timeout:60000}).catch(()=>{})
  const report=await page.evaluate(()=>window.report)
  assert.deepEqual(errors,[])
  assert.equal(report?.length,3,JSON.stringify(report))
  for(const r of report){
    assert.equal(r.own,3)
    assert.deepEqual(r.weights,[1,1,1])
    assert.equal(r.after,0)
    assert.equal(r.freed,1)
  }
  console.log('courtyard sedans:',JSON.stringify(report))
})
