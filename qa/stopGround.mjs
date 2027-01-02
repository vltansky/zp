// Exercise the ground painter in real Chromium at each tile resolution.
// Isolate the static route from traffic, scenery streaming and boarding.
import {withBrowser} from './harness.mjs'
import {bundle} from './mount.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cityJson} from './sharedPayload.ts'

const script=await bundle(`export * from './qa/stopGround.ts'`,{globalName:'groundCheck'})
await withBrowser(async browser=>{
  const page=await browser.newPage()
  await page.addScriptTag({content:script})
  const city=JSON.parse(cityJson())
  // The world adds City Mall (-30758731) and the two Pidporozhnianka kerbs of the 34, outside the OSM inventory.
  const expectedStops=city.items.filter(item=>item.type==='bus_stop').length+3
  delete city.green2016
  const report=await page.evaluate(c=>groundCheck.inspect(c),city)
  await writeFile(process.argv[2]??'dist/stopGround.json',JSON.stringify(report))
  for(const {lod,stops,paths,approaches,gaps} of report){
    console.log({lod,stops,paths,approaches,gaps:gaps.length})
    assert.equal(stops,expectedStops)
    assert.ok(paths>=380)
    assert.equal(approaches,6)
    assert.deepEqual(gaps,[])
  }
})
