import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const [game='dist/Zaporizhzhia.html',output='dist/sleeves.json']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:690,height:450}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto(pathToFileURL(game).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(()=>{
    const {world,district,renderer}=sim
    const edges=new Set([...world.cells.values()].flatMap(c=>c.edges))
    const cells=new Map(),bad=[]
    let count=0,painted=0,grey=0,visible=0
    for(const e of edges)for(const s of e.wires??[])for(const {x,z} of s.poles){
      const c=world.near(x,z)
      if(!cells.has(c))cells.set(c,[])
      cells.get(c).push([x,z,e.r.name==='Соборний проспект',e.r.id])
      count++
    }
    // Check both render distances on the owning page. A centre found on
    // the neighbour alone would disappear when that neighbour is evicted.
    for(const [{i,j},points] of cells){
      district.update(i*128+64,j*128+64,0,0)
      for(const lod of [0,1]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const {group,blocks}=district.pages.get(i*65536+j)
        const shown=[]
        group.children[2].traverse(m=>{
          if(!m.isInstancedMesh||!m.geometry.name.endsWith('-sleeve'))return
          const a=m.instanceMatrix.array
          for(let k=0;k<m.count;k++)shown.push([a[k*16+12],a[k*16+14],m.geometry.name==='avenue-sleeve',m.instanceColor.array[k*3]])
        })
        if(lod&&shown.length)bad.push({i,j,detailAtDistance:shown.length})
        for(const [x,z,avenue,id] of points){
          const hits=blocks.filter(([a,b,r])=>r===.13&&Math.hypot(x-a,z-b)<.001).length
          const found=shown.filter(([a,b])=>Math.hypot(x-a,z-b)<.001)
          if(hits!==1||found.length!==(lod?0:1)||found.some(r=>r[2]!==avenue))bad.push({id,x,z,hits,lod,found})
          if(!lod&&found.length){
            visible++
            if(avenue)painted++
            if(found[0][3]<.95)grey++
          }
        }
      }
    }
    return {pages:cells.size,count,visible,painted,grey,bad,lost:renderer.getContext().isContextLost()}
  })
  await writeFile(output,JSON.stringify(report,null,1))
  console.log({...report,bad:report.bad.slice(0,4)},report.bad.length)
  assert.ok(!report.lost&&report.count>0)
  assert.equal(report.bad.length,0)
  assert.equal(report.visible,report.count)
  assert.ok(report.grey>0&&report.painted>report.grey)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
