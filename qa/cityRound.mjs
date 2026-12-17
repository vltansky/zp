import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const [folder,source='dist/Zaporizhzhia.html']=process.argv.slice(2)
assert.ok(folder,'Pass an output directory for the map and LOD report')
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(pathToFileURL(source).href+'?qa#alef')
  await page.waitForFunction(()=>window.sim?.stats.frames>6&&!sim.district.queue.length)
  await page.keyboard.press('m')
  await page.locator('#places').waitFor()
  await page.evaluate(()=>{
    const a=sim.ui.atlas
    Object.assign(a,{cx:1100,cz:800,zoom:.86})
    a.render()
  })
  await page.screenshot({path:folder+'/schools.png'})
  await page.keyboard.press('Escape')
  // Exercise the live queue at both distance thresholds, including the
  // reverse trip. The old page must survive until its replacement is ready.
  const levels=await page.evaluate(()=>{
    const {district,renderer,world}=sim
    const records=[]
    for(const [x,z] of [[-452,-942],[1116,804],[412,39],[1400,519],[537,1824]]){
      const {i,j}=world.near(x,z),key=i*65536+j
      const row=[]
      for(const d of [360,244,95,244,360]){
        district.update((i+.5)*128,(j+.5)*128+d,0,1)
        district.load(Infinity)
        const cell=district.pages.get(key)
        row.push([cell?.lod,cell?.architecture,cell?.blocks.length])
      }
      records.push({x,z,row})
    }
    return {records,lost:renderer.getContext().isContextLost()}
  })
  await writeFile(folder+'/lod.json',JSON.stringify(levels,null,2))
  assert.equal(levels.lost,false)
  for(const {row} of levels.records){
    assert.deepEqual(row.map(r=>r[0]),[2,1,0,1,2])
    assert.deepEqual(row[0],row[4])
    assert.deepEqual(row[1],row[3])
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
