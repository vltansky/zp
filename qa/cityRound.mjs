import {probeCell} from './cityRoundProbe.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

const [folder,source]=process.argv.slice(2)
assert.ok(folder,'Pass an output directory for the map and LOD report')
await mkdir(folder,{recursive:true})
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{noRaster:'runner',file:source,query:'qa&reel',hash:'alef',viewport:{width:1280,height:800},frames:6})
  await page.waitForFunction(()=>!sim.district.queue.length)
  await page.keyboard.press('Shift+m')
  await page.locator('#places').waitFor()
  await page.evaluate(()=>{
    const a=sim.ui.atlas
    Object.assign(a,{cx:1100,cz:800,zoom:.86})
    a.render()
  })
  await page.screenshot({path:folder+'/schools.png'})
  await page.keyboard.press('Escape')
  // Hold the game clock between Playwright calls so a frame at the player's
  // actual position cannot replace the survey queue. The page closes on exit.
  await page.evaluate(()=>{
    const {district,replay}=sim
    replay.hold=true
    if(district.pending){
      district.queue=[district.pending.request]
      district.load(Infinity)
    }
  })
  const poses=[[2318,1063],[-1496,-1535],[4733,4531],[2633,2384],[2145,1322],[422,-68],[394,-30],[2376,1216],[5590,5052],[6100,4419],[-966,-1799],[3866,4790],[5560,3245],[5161,2860],[5251,6662],[5009,2756],[5649,6229],[4417,2961],[-4101,-2698],[7320,2613],[4065,-3331],[6058,5476],[-373,938],[-956,-1464],[346,63],[282,139],[5360,3356],[1181,1713],[3730,2213],[4370,4868],[323,1460],[6034,5442],[-681,-1122],[6772,5871],[4672,3291],[-3984,-2858],[388,1525],[-769,-34],[1266,513],[5572,4564],[-1059,-1132],[5056,3760],[-93,452],[-955,-1342],[-1059,-1430],[2333,1271],[1737,844],
      [-437,-938],[-406,-975],[6649,2196],[6661,2137],[3822,2223],[4175,2629],[5639,4497],[5231,3952],[5275,4034],[-669,-35],
      [5620,6218],[1627,806],[1875,469],
      [5015,3705],[5054,2742],[5125,2815],[5246,3534],[1010,121],[1706,1570],
      [5091,3578],[5118,3582],[3780,2172],[3790,2178],[-2773,3412],[-2818,3427],[2336,1221],[-857,-1573],[5490,4424],[-636,1190],[5548,3199],[5548,3201],[5572,3258],[5497,3703],[5509,3700],[3783,2117],[2859,1467],[-4079,-2660],[2418,953],[2472,942],[2356,1025],[2347,1016],[-2140,-2978],[2129,1260],[956,205],[-651,-2],[-631,16],[5125,2815],[5246,3534],[5090,3555],[5059,3563],[5221,3964],[1754,536],[-690,1185],[-955,-1342],[-1059,-1430],[-93,452],[1608,1686],[1706,1570],[933,1242],[-452,-942],[1116,804],[412,39],[1400,519],[537,1824],[1846,460],[4314,2895],[5511,5211],
      [3718,2145],[-4040,-2630],[5124,3948],[5255,2874],[5623,4587],[107,-453],[5039,3830],[718,-279],
      [2129,1344],[-859,-1574],[-602,1213],[-296,819],[257,169],[5514,4434],[2450,939],[1656,711],[1695,668],[554,-127],[543,-73],[680,37],[171,4222],[158,4096],[206,4140],[-1300,-1246],[158,4247],[577,-130],[642,-103],[5079,3892],[705,-210],[3335,2132],[5146,3984],[5619,4570],[-1239,-1178],[5002,3561],[-2418,-2822],[-2415,-2619],[4951,3778],[4960,3770],[532,2],[577,-12],[-1018,-1756],[-1041,-1744],[1826,523],[2169,1386],[5534,4428],[2448,896],[-4061,-2645],[-3984,-2550],[3332,2127],[-1240,-1179],[2356,1259],[2403,1177],[990,168],[5648,6162],[5572,5145],[2529,1246],[4238,2658],[5311,4114],[5453,4359],[5561,3201],[5525,3091],[-2513,1840],[311,-604],[-2880,-1157],[-2900,-1102],[-2904,-1219],[-2850,-1161],[-2936,-1233]]
  const records=[]
  for(const pose of poses){
    records.push(await page.evaluate(probeCell,pose))
    if(records.length%10===0||records.length===poses.length)console.log('cityRound',records.length+'/'+poses.length)
  }
  const levels={records,lost:await page.evaluate(()=>sim.renderer.getContext().isContextLost())}
  await writeFile(folder+'/lod.json',JSON.stringify(levels,null,2))
  assert.equal(levels.lost,false)
  for(const {row} of levels.records){
    assert.deepEqual(row.map(r=>r[0]),[2,1,0,1,2])
    assert.deepEqual(row[0],row[4])
    assert.deepEqual(row[1],row[3])
  }
  assert.deepEqual(errors,[])
})
