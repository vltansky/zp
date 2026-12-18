import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const out=resolve(process.argv[2]??'dist/wheel-contact')
await mkdir(out,{recursive:true})
const bundle=await build({entryPoints:['qa/slopeScene.mjs'],bundle:true,write:false,loader:{'.glb':'dataurl'}})
const html=resolve(out,'slope.html')
await writeFile(html,'<style>body{margin:0}</style><script>'+bundle.outputFiles[0].text+'</script>')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:800,height:420}})
  await page.goto(pathToFileURL(html).href)
  const rows=await page.evaluate(()=>window.measure())
  for(const traffic of [true,false])for(const side of [-1,1]){
    await page.evaluate(args=>window.showCar(...args),[side,traffic])
    await page.screenshot({path:resolve(out,(traffic?'traffic-':'')+(side<0?'front.png':'rear.png'))})
  }
  console.table(rows)
  assert.equal(rows.filter(r=>r.mode==='player').length,5)
  assert.equal(rows.filter(r=>r.mode==='traffic').length,8)
  // Include tyre tessellation and the traffic renderer's 12 mm road offset.
  for(const row of rows)assert.ok(row.mm<=22&&row.shadow<=12&&row.steers!==false,JSON.stringify(row))
}finally{await browser.close()}
