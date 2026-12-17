import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const [game='dist/Zaporizhzhia.html',dir='dist/crown-offsets',source='data/crownOffsets.json',mode='after']=process.argv.slice(2)
const rows=JSON.parse(await readFile(source,'utf8'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:390}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await page.goto(pathToFileURL(game).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(({rows,mode})=>{
    const {district,world,renderer}=sim
    const groups=new Map(),bad=[],seen=[]
    for(const [ox,oz,h,d,,x,z] of rows){
      for(const [u,v,old] of [[ox,oz,true],[x,z,false]]){
        const c=world.near(u,v)
        if(!groups.has(c))groups.set(c,[])
        groups.get(c).push({u,v,h,d,old})
      }
    }
    // Load the owning cell, even at a seam. Require the actual foliage
    // and trunk collider rather than treating the survey as rendered.
    for(const [{i,j},samples] of groups){
      district.update(i*128+64,j*128+64,0,0)
      for(const lod of mode==='before'?[0]:[0,1,2]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const {group,blocks}=district.pages.get(i*65536+j)
        const crowns=new Map()
        group.children[2].traverse(m=>{
          if(!m.isInstancedMesh||m.geometry.name!=='survey-crown')return
          const a=m.instanceMatrix.array
          for(let k=0;k<m.count;k++){
            const id=a[k*16+12]+','+a[k*16+14]
            crowns.set(id,1+(crowns.get(id)??0))
          }
        })
        for(const {u,v,h,old} of samples){
          const cards=crowns.get(u+','+v)??0
          const hits=blocks.filter(([a,b,r])=>a===u&&b===v&&Math.abs(r-h*.014)<.001).length
          const visible=mode!=='before'&&!old
          if(cards!==(visible?(lod?2:3):0)||hits!==Number(visible&&!lod))bad.push({u,v,h,old,lod,cards,hits})
          else if(visible&&!lod)seen.push([u,v])
        }
      }
    }
    return {pages:groups.size,count:rows.length,seen,bad,lost:renderer.getContext().isContextLost()}
  },{rows,mode})
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/audit.json',JSON.stringify(report,null,1))
  console.log({pages:report.pages,stems:report.seen.length,conflicts:report.bad.length,first:report.bad.slice(0,4)})
  assert.ok(!report.lost&&report.count>0)
  assert.equal(report.bad.length,0)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
