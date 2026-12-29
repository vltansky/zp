// Exercise the ground painter in real Chromium at each tile resolution.
// Isolate the static route from traffic, scenery streaming and boarding.
import {withBrowser} from './harness.mjs'
import {bundle} from './mount.mjs'
import {gunzipSync} from 'node:zlib'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cityPayload} from '../cityPayload.mjs'

const script=await bundle(`export * from './qa/stopGround.ts'`,{globalName:'groundCheck'})
await withBrowser(async browser=>{
  const page=await browser.newPage()
  await page.addScriptTag({content:script})
  const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
  delete city.green2016
  const report=await page.evaluate(c=>groundCheck.inspect(c),city)
  await writeFile(process.argv[2]??'dist/stopGround.json',JSON.stringify(report))
  for(const {lod,stops,paths,approaches,gaps} of report){
    console.log({lod,stops,paths,approaches,gaps:gaps.length})
    // The 522 sites in stops.spec.ts include 23 standalone shelters.
    assert.equal(stops,499)
    assert.ok(paths>=380)
    assert.equal(approaches,6)
    assert.deepEqual(gaps,[])
  }
})
