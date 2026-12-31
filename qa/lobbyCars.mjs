// Pictures of the start lobby's cars: node qa/lobbyCars.mjs [car,car] [colour,colour]
// Run after a change to a car model or to the palette in src/palette.ts. The lobby
// shows them until src/carStage.ts has drawn the same car, and where it cannot.
import {mkdir} from 'node:fs/promises'
import sharp from 'sharp'
import {withBrowser} from './harness.mjs'
import {devServer} from './servers.mjs'

const pick=(list,count)=>list?list.split(',').map(Number):[...Array(count).keys()]
// The other vehicles by name: node qa/lobbyCars.mjs stork,tram
// A walker dresses for the season: node qa/lobbyCars.mjs foot-winter, then foot-summer.
const named=/^[a-z]/.test(process.argv[2]??'')
const server=await devServer()
await mkdir('public/lobby/cars',{recursive:true})
try{
  await withBrowser(async browser=>{
    const page=await browser.newPage({viewport:{width:1100,height:550}})
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>console.error(e.message))
    const url=new URL('/zp/lobby-cars?season='+(process.argv[2]==='foot-summer'?'summer':'winter'),server.url).href
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:1100px;height:550px;display:block"></canvas>'}))
    await page.goto(url)
    const paints=await page.evaluate(async files=>{
      const [{carStage},{colours,factory}]=await Promise.all(files.map(f=>import(f)))
      const stage=carStage(document.querySelector('canvas'),m=>{window.told=m})
      window.draw=(car,hex)=>{window.told=undefined;stage.show(car,hex)}
      return {cars:factory.map(f=>f[1]),colours:colours.map(c=>c.hex)}
    },['/zp/src/carStage.ts','/zp/src/palette.ts'])
    // A held pointer stops the slow turn.
    await page.mouse.move(500,300);await page.mouse.down();await page.mouse.move(500,300)
    let last=await page.screenshot({omitBackground:true}),before
    for(const car of named?process.argv[2].split(','):pick(process.argv[2],paints.cars.length))for(const colour of named?[0]:pick(process.argv[3],paints.colours.length+1)){
      await page.evaluate(([car,hex])=>window.draw(car,hex),[named?car.replace(/-.*/,''):car,colour?paints.colours[colour-1]:car>6?paints.cars[car]:undefined])
      const told=await page.waitForFunction(()=>window.told).then(h=>h.jsonValue())
      if(told.type!=='shown')throw Error(told.reason)
      // The hollows are shaded a moment after the first drawing, and a frame reaches the
      // page later than the word about it: wait for a new picture that stays the same.
      if(car!==before)await page.waitForTimeout(2500)
      const until=Date.now()+4000
      let now=await page.screenshot({omitBackground:true}),same=false
      while(Date.now()<until&&!(same&&!now.equals(last))){
        await page.waitForTimeout(250)
        const next=await page.screenshot({omitBackground:true});same=next.equals(now);now=next
      }
      last=now;before=car
      await sharp(now).webp({quality:80,alphaQuality:85}).toFile(`public/lobby/cars/${named?car:car+'-'+colour}.webp`)
    }
  })
}finally{await server.close?.()}
