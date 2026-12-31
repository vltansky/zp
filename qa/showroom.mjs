import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

// Capture the car showroom (qa/showroom.html) with fixed lens, light and size.
// Start `pnpm dev` (or `npx vite --port 5199`) first, then:
//   node qa/showroom.mjs [folder] [base] [filter]
// `filter` keeps only shots whose name contains it, e.g. "traffic" or "night";
// separate alternatives with commas.
const [folder='dist/showroom',base='http://localhost:5199/zp/qa/showroom.html',filter='']=process.argv.slice(2)
const shots=[]
for(const k of [0,1,2,3,4,5,6,7,10])for(const view of ['front','rear','side'])shots.push([`traffic${k}-${view}`,`mode=traffic&model=${k}&view=${view}`])
for(const k of [0,1,2,3,4,5,6,7,10])shots.push([`traffic${k}-wheel`,`mode=traffic&model=${k}&view=wheel`])
shots.push(['traffic-row-near','mode=traffic&row&view=top&dist=22'])
shots.push(['traffic-row-mid','mode=traffic&row&view=front&dist=48&fov=30'])
shots.push(['traffic-row-far','mode=traffic&row&view=front&dist=100&fov=18'])
shots.push(['traffic-row-night','mode=traffic&row&view=front&dist=20&hour=21.5'])
shots.push(['traffic-row-brake','mode=traffic&row&view=rear&dist=20&hour=19&brake'])
for(let k=0;k<7;k++)for(const view of ['front','rear'])shots.push([`player${k}-${view}`,`mode=player&model=${k}&view=${view}`])
// One variant inside each model's share in vehicle.ts.
for(const [name,variant] of [['2107',.1],['2109',.3],['tavria',.44],['nexia',.55],['2104',.68],['2101',.82],['zaz968',.96]])for(const view of ['front','rear'])
  shots.push([`parked-${name}-${view}`,`mode=parked&variant=${variant}&view=${view}`])
shots.push(['parked-row','mode=parked&row&view=front&dist=12'])
shots.push(['parked-row-far','mode=parked&row&view=front&dist=40&fov=24'])
// Ground contact and rolling wheels: page decals under parked rows, and
// traffic or the player car rolling in place at city speed.
shots.push(['parked-row-page','mode=parked&row&view=front&dist=12&page'])
shots.push(['parked-row-page-low','mode=parked&row&view=side&dist=9&page'])
shots.push(['parked-row-page-night','mode=parked&row&view=front&dist=12&page&hour=21.5'])
shots.push(['parked-row-night','mode=parked&row&view=front&dist=12&hour=21.5'])
for(const k of [0,3])shots.push([`traffic${k}-wheel-fast`,`mode=traffic&model=${k}&view=wheel&speed=60`])
for(const view of ['wheel','side'])shots.push([`parked-2109-${view}-page`,`mode=parked&variant=.3&view=${view}&page`])
shots.push(['traffic3-wheel-still','mode=traffic&model=3&view=wheel'])
shots.push(['traffic-row-low','mode=traffic&row&view=side&dist=16'])
shots.push(['traffic-row-fast','mode=traffic&row&view=side&dist=16&speed=60'])
shots.push(['player1-fast','mode=player&model=1&view=side&speed=60'])
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const report={}
try{
  await mkdir(folder,{recursive:true})
  const page=await browser.newPage({viewport:{width:960,height:600},deviceScaleFactor:1})
  page.setDefaultTimeout(120000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  for(const [name,query] of shots){
    if(filter&&!filter.split(',').some(f=>name.includes(f)))continue
    errors.length=0
    await page.goto(base+'?'+query)
    await page.waitForFunction(()=>window.showroomReady)
    // Ambient occlusion bakes in a worker after start; shoot once it lands
    // and a few more frames have drawn with it.
    await page.waitForFunction(()=>window.carOcclusion?.done)
    await page.waitForTimeout(1500)
    await page.screenshot({path:`${folder}/${name}.png`})
    report[name]={...await page.evaluate(()=>window.showroomInfo),errors:[...errors]}
    console.log(name,report[name].calls,report[name].triangles,errors.length?errors:'')
  }
  await writeFile(folder+'/report.json',JSON.stringify(report,null,2))
}finally{
  await browser.close()
}
