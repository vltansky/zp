import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {estimatedFloors} from '../src/residential.ts'

const out=process.argv[2]??'dist/porch-survey'
const city=JSON.parse(await readFile('data/city.json','utf8'))
const ids=city.buildings.filter(b=>estimatedFloors(b)||b.type==='apartments'||b.type==='residential'||
  [138150860,138150858,164372326,164372305].includes(b.id)).map(b=>b.id)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:640,height:390}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  // Use the actual tile builder with a private queue. The sweep is synchronous
  // so a render callback cannot request the player's neighbourhood midway.
  const report=await page.evaluate(ids=>{
    const {district,world,renderer}=sim
    const wanted=new Set(ids),lights=[],bad=[],seen=new Set()
    let cells=0,active=0
    for(const [key,cell] of world.cells){
      if(!cell.buildings.some(b=>wanted.has(b.id)))continue
      const {i,j}=cell
      district.update((i+.5)*128,(j+.5)*128,0,0)
      district.queue=[{i,j,lod:0,priority:0}]
      district.load(Infinity)
      const tile=district.pages.get(key)
      cells++
      if(tile.porches.length)active++
      for(const s of tile.porches){
        const id=[s.x,s.y,s.z].map(n=>n.toFixed(3)).join(',')
        const height=s.y-world.height(s.x,s.z)
        if(!(height>.7&&height<4.5)||Math.abs(Math.hypot(s.nx,s.nz)-1)>.001||seen.has(id))bad.push({key,...s,height})
        seen.add(id)
        lights.push({key,...s,height})
      }
    }
    // A second entrance in the same plane would intersect both canopies.
    for(let i=0;i<lights.length;i++)for(let j=0;j<i;j++){
      const a=lights[i],b=lights[j]
      if(Math.abs(a.x-b.x)<2.45&&Math.abs(a.z-b.z)<2.45&&a.nx*b.nx+a.nz*b.nz>.995&&
        Math.hypot(a.x-b.x,a.z-b.z)<2.45)bad.push({a,b})
    }
    return {cells,active,lights,bad,lost:renderer.getContext().isContextLost()}
  },ids)
  await mkdir(out,{recursive:true})
  await writeFile(out+'/report.json',JSON.stringify(report))
  const counts=Object.fromEntries(Object.entries(Object.groupBy(report.lights,r=>r.kind)).map(([k,v])=>[k,v.length]))
  console.log({candidates:ids.length,cells:report.cells,active:report.active,counts,bad:report.bad.length})
  assert.ok(report.cells>0&&counts.hood>0&&counts.box>0)
  assert.equal(counts.globe,3)
  assert.equal(counts.round,3)
  assert.equal(report.bad.length,0)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
