import {pathToFileURL} from 'node:url'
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
  const game=pathToFileURL(process.argv[3]??'dist/Zaporizhzhia.html')
  game.search='?qa&reference'
  await page.goto(game.href)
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
        // Ceiling strips and shop signs share the hood shader. Their mounting
        // heights and spacing are independent of the doorway canopy below.
        const cap={entry:4.5,shop:6,passage:9}[s.mount]
        if(!(height>.7&&height<cap)||Math.abs(Math.hypot(s.nx,s.nz)-1)>.001||seen.has(id))bad.push({key,...s,height})
        seen.add(id)
        lights.push({key,...s,height})
      }
    }
    // A second entrance in the same plane would intersect both canopies.
    for(let i=0;i<lights.length;i++)for(let j=0;j<i;j++){
      const a=lights[i],b=lights[j]
      if(a.mount!=='entry'||b.mount!=='entry')continue
      if(Math.abs(a.x-b.x)<2.45&&Math.abs(a.z-b.z)<2.45&&a.nx*b.nx+a.nz*b.nz>.995&&
        Math.hypot(a.x-b.x,a.z-b.z)<2.45)bad.push({a,b})
    }
    // Infer the rendered doorway centre from its lamp's lateral offset.
    // The housing can project further on a recessed panel return.
    let setbacks=0
    for(const [building,doors] of world.doors)for(const door of doors){
      if(door.source!=='setback')continue
      const [x,z]=door.p
      const hits=lights.filter(p=>p.mount==='entry'&&p.kind==='hood'&&
        Math.hypot(x-p.x-1.165*p.nz+.146*p.nx,z-p.z+1.165*p.nx+.146*p.nz)<.12)
      if(hits.length!==1)bad.push({id:building.id,x,z,hits:hits.length})
      setbacks++
    }
    return {cells,active,lights,bad,setbacks,lost:renderer.getContext().isContextLost()}
  },ids)
  await mkdir(out,{recursive:true})
  await writeFile(out+'/report.json',JSON.stringify(report))
  const counts=Object.fromEntries(Object.entries(Object.groupBy(report.lights,r=>r.kind)).map(([k,v])=>[k,v.length]))
  const mounts=Object.fromEntries(Object.entries(Object.groupBy(report.lights,r=>r.mount)).map(([k,v])=>[k,v.length]))
  console.log({mounts,setbacks:report.setbacks,candidates:ids.length,cells:report.cells,active:report.active,counts,bad:report.bad.length})
  assert.ok(report.setbacks>0)
  assert.ok(report.cells>0&&counts.hood>0&&counts.box>0)
  assert.ok(mounts.entry>0&&mounts.passage>0&&mounts.shop>0)
  assert.equal(counts.globe,3)
  // The housing sample also streams the neighbouring portico. Its two
  // round retail lamps cannot stand in for the three stairwell fixtures.
  const rounds=report.lights.filter(s=>s.kind==='round')
  assert.equal(rounds.filter(s=>s.mount==='entry').length,3)
  assert.equal(rounds.filter(s=>s.mount==='shop').length,2)
  assert.equal(rounds.length,5)
  assert.ok(report.lights.some(s=>s.halfSpan))
  assert.ok(report.lights.filter(s=>s.halfSpan!==undefined).every(s=>s.mount==='passage'&&s.halfSpan>0))
  assert.equal(report.bad.length,0)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
