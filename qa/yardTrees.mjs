import {chromium} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const dir=process.argv[2]??'dist/yard-trees'
const game=pathToFileURL(process.argv[3]??'dist/Zaporizhzhia.html')
game.search='?qa&reference'
const primary=JSON.parse(await readFile('data/yardTrees.json','utf8'))
const {crowns}=JSON.parse(await readFile('data/frontGardens.json','utf8'))
const rows=primary.concat(crowns)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:390}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(game.href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(rows=>{
    const {district,world,renderer}=sim
    const pages=new Map(),trees=[],hidden=[],bad=[]
    for(const row of rows){
      const cell=world.near(row[0],row[1])
      if(!pages.has(cell))pages.set(cell,[])
      pages.get(cell).push(row)
    }
    // Near-page trunks have a collider. A peak can still be withheld by
    // a manually modelled garden, even after the offline map checks.
    for(const [{i,j},samples] of pages){
      district.update((i+.5)*128,(j+.5)*128,0,0)
      district.queue=[{i,j,lod:0,priority:0,architecture:0}]
      district.load(Infinity)
      const {blocks}=district.pages.get(i*65536+j)
      for(const [x,z,h,,,,id] of samples){
        const found=blocks.filter(([a,b])=>a===x&&b===z)
        if(!found.length)hidden.push({x,z,id})
        else if(found.length!==1||Math.abs(found[0][2]-h*.014)>.001)bad.push({x,z,id,found})
        else trees.push({x,z,id})
      }
    }
    return {pages:pages.size,trees,hidden,bad,lost:renderer.getContext().isContextLost()}
  },rows)
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/yard-trees.json',JSON.stringify(report,null,2))
  console.log({pages:report.pages,visible:report.trees.length,blocks:new Set(report.trees.map(t=>t.id)).size,
    hidden:report.hidden.length,bad:report.bad.length,lost:report.lost})
  assert.ok(report.trees.some(t=>t.id===114432041))
  assert.equal(report.bad.length,0)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
