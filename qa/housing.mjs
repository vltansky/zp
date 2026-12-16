import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {estimatedFloors} from '../src/residential.ts'
import {readings} from '../src/housingReadings.ts'

const city=JSON.parse(await readFile('data/city.json','utf8'))
const targets=city.buildings.filter(b=>estimatedFloors(b)).map(b=>[b.id,estimatedFloors(b)])
assert.equal(targets.length,readings.size)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:900,height:600}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>3)
  const report=await page.evaluate(async targets=>{
    const {world,district,renderer}=sim
    const expected=new Map(targets),rows=[],failed=[]
    // Visit every owner cell exactly once per LOD. Read mesh vertices, not a
    // second copy of the height field, to catch ignored or overwritten estimates.
    for(const [key,cell] of world.cells){
      const buildings=cell.buildings.filter(b=>expected.has(b.id))
      if(!buildings.length)continue
      const {i,j}=cell
      district.update((i+.5)*128,(j+.5)*128,0,0)
      for(const lod of [2,1,0]){
        district.queue=[{i,j,lod,priority:0}]
        district.load(Infinity)
        const tile=district.pages.get(key)
        const coordinates=new Map()
        for(const b of buildings)for(const [x,z] of b.p)coordinates.set(x.toFixed(2)+','+z.toFixed(2),[])
        tile.group.traverse(o=>{
          if(!o.isMesh||o.isInstancedMesh)return
          const positions=o.geometry.getAttribute('position')
          for(let k=0;k<positions.count;k++){
            const x=positions.getX(k),z=positions.getZ(k)
            coordinates.get(x.toFixed(2)+','+z.toFixed(2))?.push(positions.getY(k))
          }
        })
        for(const {id,p} of buildings){
          const levels=expected.get(id)
          const mean=p.reduce((sum,[x,z])=>sum+world.height(x,z),0)/p.length
          const roof=mean+levels*(levels<4?3.44:3.05)+.66
          const matches=p.filter(([x,z])=>coordinates.get(x.toFixed(2)+','+z.toFixed(2)).some(y=>Math.abs(y-roof)<.004))
          const row={id,lod,levels,vertices:p.length,matching:matches.length}
          rows.push(row)
          if(tile.lod!==lod||matches.length!==p.length)failed.push(row)
        }
      }
      if(rows.length%60===0)await new Promise(requestAnimationFrame)
    }
    return {rows,failed,lost:renderer.getContext().isContextLost()}
  },targets)
  await mkdir('dist/housing',{recursive:true})
  await writeFile('dist/housing/geometry.json',JSON.stringify({...report,errors},null,2))
  console.log({buildings:targets.length,meshes:report.rows.length,failed:report.failed.length,errors})
  assert.deepEqual(report.failed,[])
  assert.equal(report.rows.length,targets.length*3)
  assert.equal(report.lost,false)
  assert.deepEqual(errors,[])
}finally{
  // The isolated loader queue is never shared with a user session.
  await browser.close()
}
