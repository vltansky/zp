// Fixed views of the Palace of Children's and Youth Creativity (2166605):
// plaza front, north-east corner and a far LOD view. Records the frame's draw
// calls, triangles and shader programs per view so two builds can be compared.
//   node qa/creativityPalace.mjs [out] [standalone.html]
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {withBrowser,openGame,settle,shot} from './harness.mjs'

const out=process.argv[2]??'dist/creativityPalace'
const file=process.argv[3]
// x east, z south; yaw 0 looks north (-z), the game's heading convention.
const views=[
  {id:'front',x:-1452,z:-1131,yaw:-Math.PI/2,pitch:.06,fov:55},
  {id:'corner',x:-1462,z:-1232,yaw:Math.atan2(-75,-100),pitch:.08,fov:55},
  // 300 m out: the palace page drops to architecture LOD 2 here.
  {id:'far',x:-1360,z:-1370,yaw:Math.atan2(-177,-240),pitch:.02,fov:14},
]
await mkdir(out,{recursive:true})
const report=[]
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,viewport:{width:1280,height:800},deviceScaleFactor:1})
  for(const v of views){
    await page.evaluate(v=>{
      const {sky,city}=sim
      sky.hour=13;sky.weather='Clear';sky.quality=1;sky.set()
      const near=city.places.reduce((a,b)=>Math.hypot(a.p[0]-v.x,a.p[1]-v.z)<Math.hypot(b.p[0]-v.x,b.p[1]-v.z)?a:b)
      sim.jump({...near,p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
      document.body.classList.add('clean')
    },v)
    await settle(page,{frames:6})
    const counts=await page.evaluate(()=>({calls:sim.stats.draws,triangles:sim.stats.triangles,programs:sim.renderer.info.programs.length,
      // Architecture LOD of the pages the palace footprint spans (128 m pages, key i*65536+j).
      lod:[-13,-12].flatMap(i=>[-10,-9].map(j=>sim.district.pages.get(i*65536+j)?.architecture??'-')).join('')}))
    report.push({id:v.id,...counts})
    await shot(page,out,v.id)
  }
  assert.deepEqual(errors,[])
})
console.table(report)
await writeFile(out+'/counts.json',JSON.stringify(report,null,2))
