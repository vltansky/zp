import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const game=pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html'))
  await page.goto(game.href+'?qa&reference#home')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  const result=await page.evaluate(()=>{
    const {district,city}=sim
    let cases=0,turns=0,previews=0
    for(const {p:[x,z]} of city.places)for(const q of [0,1,2]){
      const plan=(look,travel)=>{
        district.update(x,z,look,q,travel)
        return district.ahead.map(t=>[t.i,t.j].join(',')).join(';')
      }
      const front=plan(0,0)
      if(front)previews++
      for(const look of [Math.PI/2,Math.PI,-Math.PI/2]){
        if(plan(look,0)!==front)throw Error('Looking sideways changed prefetch at '+[x,z,q])
        cases++
      }
      // A bend can keep the same view direction while the vehicle turns.
      const back=plan(-Math.PI/2,Math.PI)
      if(front!==back)turns++
      if(back!==plan(Math.PI,undefined))throw Error('Travel direction stale at '+[x,z,q])
    }
    return {cases,turns,previews}
  })
  assert.ok(result.cases>0&&result.turns>0&&result.previews>0)
  console.log(result)
}finally{await browser.close()}
