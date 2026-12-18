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
    for(const [x,z] of [[-452,-942],[1116,804],[412,39],[1400,519],[537,1824],[1846,460],[4314,2895],[5511,5211],
      [3718,2145],[-4040,-2630],[5124,3948],[5255,2874],[5623,4587],[107,-453],[5039,3830],[718,-279],
      [2129,1344],[-859,-1574],[-602,1213],[-296,819],[257,169],[5514,4434],[2450,939],[1656,711],[1695,668],[554,-127],[543,-73],[680,37],[171,4222],[158,4096],[206,4140],[-1300,-1246],[158,4247],[577,-130],[642,-103],[5079,3892],[705,-210],[3335,2132],[5146,3984],[5619,4570],[-1239,-1178],[5002,3561],[-2418,-2822],[-2415,-2619],[4951,3778],[4960,3770],[532,2],[577,-12],[-1018,-1756],[-1041,-1744],[1826,523],[2169,1386],[5534,4428],[2448,896],[-4061,-2645],[-3984,-2550],[3332,2127],[-1240,-1179],[2356,1259],[2403,1177],[990,168],[5648,6162],[5572,5145],[2529,1246],[4238,2658],[5311,4114],[5453,4359],[5561,3201],[5525,3091],[-2513,1840],[311,-604],[-2880,-1157],[-2900,-1102],[-2904,-1219],[-2850,-1161],[-2936,-1233]]){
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
