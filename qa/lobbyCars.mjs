// Pictures of the start lobby's cars: node qa/lobbyCars.mjs [car,car] [colour,colour]
// Run after a change to a car model or to the palette in src/carPaint.ts.
import {mkdir} from 'node:fs/promises'
import sharp from 'sharp'
import {withBrowser} from './harness.mjs'
import {devServer} from './servers.mjs'

const pick=(list,count)=>list?list.split(',').map(Number):[...Array(count).keys()]
const server=await devServer()
await mkdir('public/lobby/cars',{recursive:true})
try{
  await withBrowser(async browser=>{
    const page=await browser.newPage({viewport:{width:1400,height:700}})
    page.setDefaultTimeout(150000)
    page.on('pageerror',e=>console.error(e.message))
    await page.goto(new URL('/zp/qa/lobbyCars.html?season=summer',server.url).href)
    const {count,colours}=await page.waitForFunction(()=>window.lobbyCars&&{count:window.lobbyCars.count,colours:window.lobbyCars.colours}).then(h=>h.jsonValue())
    for(const car of pick(process.argv[2],count))for(const colour of pick(process.argv[3],colours)){
      const png=await page.evaluate(([car,colour])=>window.lobbyCars.draw(car,colour),[car,colour])
      await sharp(Buffer.from(png.split(',')[1],'base64')).resize(1100).webp({quality:80,alphaQuality:85}).toFile(`public/lobby/cars/${car}-${colour}.webp`)
    }
    console.log(count+' cars')
  })
}finally{await server.close?.()}
