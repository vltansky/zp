// Exercise the ground painter in real Chromium at each tile resolution.
// Isolate the static route from traffic, scenery streaming and boarding.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {gunzipSync} from 'node:zlib'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cityPayload} from '../cityPayload.mjs'

const result=await build({entryPoints:['qa/stopGround.ts'],write:false,bundle:true,format:'iife',globalName:'groundCheck'})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:result.outputFiles[0].text})
  const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
  delete city.green2016
  const report=await page.evaluate(c=>groundCheck.inspect(c),city)
  await writeFile(process.argv[2]??'dist/stopGround.json',JSON.stringify(report))
  for(const {lod,stops,paths,approaches,gaps} of report){
    console.log({lod,stops,paths,approaches,gaps:gaps.length})
    assert.equal(stops,247)
    assert.ok(paths>=380)
    assert.equal(approaches,6)
    assert.deepEqual(gaps,[])
  }
}finally{await browser.close()}
