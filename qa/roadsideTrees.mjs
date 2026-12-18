import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {chromium} from 'playwright'
import {cityPayload} from '../cityPayload.mjs'
import {avenueLayout} from '../src/avenueLayout.ts'
import {distance,World,size} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {avenueCanopy} from '../src/poliakCanopy.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import verges from '../data/vergeCrowns.json' with {type:'json'}

// Build the control list independently of the two in-game spatial indices.
// The inferred plans retain reservations even where a survey wins the spot.
const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const cells=[...world.cells.values()]
const parks=cells.flatMap(c=>parkWalks(world,c).filter(t=>t.kind==='tree').map(t=>[t.x,t.z]))
const shops=[...avenueLayout(world).values()].flat().filter(t=>t.kind==='tree'&&t.seed!==191&&t.seed!==193).map(t=>t.p)
const peaks=cells.flatMap(c=>c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[])
const near=(points,source)=>points.filter(p=>source.some(q=>distance(p,q)<3.3))
const avenues=near(avenueCanopy(world),verges),walks=near(parks,verges),retail=near(shops,peaks)
const conflicts=[...avenues,...walks,...retail]
const dumka=[[283.5,-330.3],[252.7,-355]]
const at=([x,z])=>x.toFixed(4)+','+z.toFixed(4)

export function checkStems(stems){
  const positions=new Set(stems.map(at))
  const extra=conflicts.map(at).filter(p=>positions.has(p))
  console.log({avenue:avenues.length,walks:walks.length,shops:retail.length,duplicates:extra.length})
  assert.ok(avenues.length&&walks.length&&retail.length,'missing overlapping layer in the survey')
  for(const p of dumka)assert.ok(positions.has(at(p)),`missing surveyed stem at ${at(p)}`)
  assert.deepEqual(extra,[],'an inferred stem competes with a mapped tree')
}

if(import.meta.main){
  const owners=new Map()
  for(const p of [...conflicts,...dumka]){
    const ij=p.slice(0,2).map(n=>Math.floor(n/size))
    owners.set(ij.join(','),ij)
  }
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({offline:true})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto(pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html')).href+'?qa&reference&traffic=off#home')
    await page.waitForFunction(()=>window.sim?.stats.frames>4&&!sim.district.queue.length)
    const stems=await page.evaluate(({owners,size})=>{
      const {district,ui}=window.sim
      ui.paused=true
      const stems=[]
      for(const [i,j] of owners){
        district.update((i+.5)*size,(j+.5)*size,0,0)
        // Finish the in-flight page before forcing the exact near-detail
        // tile. Distant tiles intentionally omit stem collisions.
        if(district.pending){district.queue=[district.pending.request];district.load(Infinity)}
        district.queue=[{i,j,lod:0,architecture:0,priority:0}]
        district.load(Infinity)
        stems.push(...district.pages.get(i*65536+j).blocks)
      }
      return stems
    },{owners:[...owners.values()],size})
    assert.deepEqual(errors,[])
    checkStems(stems)
  }finally{await browser.close()}
}
