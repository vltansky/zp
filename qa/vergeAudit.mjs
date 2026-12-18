import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {pavement,onPaving} from '../src/pavement.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'

const audit=JSON.parse(readFileSync(process.argv[2]))
const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const hits=[]
// These are canopy peaks on mapped walks. A suitable stem may stand
// nearby, never at the sampled pedestrian position.
for(const [x,z] of [[5089.75,3554.75],[5058.75,3563.25],[5220.75,3963.75],[1753.75,535.75]]){
  const cell=w.near(x,z)
  assert.ok(audit.keys.includes(cell.i*65536+cell.j))
  const peak=[...decodeCrowns(cell.i,cell.j,cell.crowns)].find(([a,b])=>a===x&&b===z)
  const {walks,margins}=pavement(w,cell)
  assert.ok(onPaving(walks,x,z))
  const stem=audit.trunks.find(([u,v])=>Math.hypot(x-u,z-v)<=Math.min(3.81,peak[3]*.46+.01))
  if(!stem)continue
  assert.ok(!onPaving(walks,...stem)&&!onPaving(margins,...stem))
  assert.ok(!w.wall(...stem,peak[2]*.22)&&!w.wet(...stem))
  hits.push(stem)
}
console.log(hits)
assert.equal(hits.length,4,'Each surveyed walk should retain its verge crown')
