import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {gzipSync,gunzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {cityPayload} from '../cityPayload.mjs'

const [game='dist/Zaporizhzhia.html',dir='dist/crown-pair']=process.argv.slice(2)
const unpack=data=>JSON.parse(gunzipSync(Buffer.from(data,'base64')))
const html=await readFile(game,'utf8')
const control=html.replace(/(<script type="application\/octet-stream" id="data">)([^<]*)/,(_,tag,data)=>{
  // Reject a stale survey. Preserve the exact streets, assets and shaders
  // of this build so concurrent map changes cannot affect just one arm.
  const city=unpack(data)
  assert.ok(JSON.stringify(city.trees)===JSON.stringify(unpack(cityPayload()).trees),'Rebuild the game against this survey')
  city.trees=unpack(cityPayload(false)).trees
  return tag+gzipSync(JSON.stringify(city)).toString('base64')
})
assert.ok(control!==html,'Missing city data in standalone game')
await mkdir(dir,{recursive:true})
const baseline=dir+'/control.html'
await writeFile(baseline,control)
const audit=fileURLToPath(new URL('./crownOffsets.mjs',import.meta.url))
for(const [file,mode] of [[baseline,'before'],[game,'after']]){
  execFileSync(process.execPath,[audit,file,dir+'/'+mode,'data/crownOffsets.json',mode],{stdio:'inherit'})
}
