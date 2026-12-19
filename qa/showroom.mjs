import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

// Capture the car showroom (qa/showroom.html) with fixed lens, light and size.
// Start `pnpm dev` (or `npx vite --port 5199`) first, then:
//   node qa/showroom.mjs [folder] [base] [filter]
// `filter` keeps only shots whose name contains it, e.g. "traffic" or "night".
const [folder='dist/showroom',base='http://localhost:5199/zp/qa/showroom.html',filter='']=process.argv.slice(2)
const shots=[]
for(let k=0;k<8;k++)for(const view of ['front','rear','side'])shots.push([`traffic${k}-${view}`,`mode=traffic&model=${k}&view=${view}`])
for(let k=0;k<8;k++)shots.push([`traffic${k}-wheel`,`mode=traffic&model=${k}&view=wheel`])
shots.push(['traffic-row-near','mode=traffic&row&view=top&dist=22'])
shots.push(['traffic-row-mid','mode=traffic&row&view=front&dist=48&fov=30'])
shots.push(['traffic-row-far','mode=traffic&row&view=front&dist=100&fov=18'])
shots.push(['traffic-row-night','mode=traffic&row&view=front&dist=20&hour=21.5'])
shots.push(['traffic-row-brake','mode=traffic&row&view=rear&dist=20&hour=19&brake'])
for(let k=0;k<5;k++)for(const view of ['front','rear'])shots.push([`player${k}-${view}`,`mode=player&model=${k}&view=${view}`])
for(const [name,variant] of [['sedan',.5],['estate',.2],['compact',.9]])for(const view of ['front','rear','side']){
  shots.push([`parked-${name}-${view}`,`mode=parked&variant=${variant}&view=${view}`])
  shots.push([`parked-${name}-detail-${view}`,`mode=parked&variant=${variant}&view=${view}&detail`])
  shots.push([`parked-${name}-far-${view}`,`mode=parked&variant=${variant}&view=${view}&far`])
}
shots.push(['parked-row','mode=parked&row&view=front&dist=12'])
shots.push(['parked-row-far','mode=parked&row&far&view=front&dist=40&fov=24'])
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
    if(filter&&!name.includes(filter))continue
    errors.length=0
    await page.goto(base+'?'+query)
    await page.waitForFunction(()=>window.showroomReady)
    await page.screenshot({path:`${folder}/${name}.png`})
    report[name]={...await page.evaluate(()=>window.showroomInfo),errors:[...errors]}
    console.log(name,report[name].calls,report[name].triangles,errors.length?errors:'')
  }
  await writeFile(folder+'/report.json',JSON.stringify(report,null,2))
}finally{
  await browser.close()
}
