// Prints every trunk and other obstacle the built game places on the cells of
// the streets in src/streetSpecies.ts, as [x,z,r]. Trees repeat with r=9.
// Input of streetPlan.ts.
//   pnpm build && node data/streetStems.mjs > stems.json
import {gunzipSync} from 'node:zlib'
import {withBrowser,openGame} from '../qa/harness.mjs'
import {cityPayload} from '../cityPayload.mjs'
import {World,key,size} from '../src/geography.ts'
import {viewedStreets} from '../src/streetSpecies.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const cells=[...world.cells.values()].filter(c=>c.edges.some(e=>viewedStreets.includes(e.r.name))).map(c=>[c.i,c.j,key(c.i,c.j)])
await withBrowser(async browser=>{
  const {page}=await openGame(browser,{query:'qa&reference&traffic=off',hash:'home',offline:true,frames:4})
  const stems=await page.evaluate(({cells,size,tree})=>{
    const {district,ui}=window.sim,stems=[]
    ui.paused=true
    for(const [i,j,k] of cells){
      district.update((i+.5)*size,(j+.5)*size,0,0)
      if(district.pending){district.queue=[district.pending.request];district.load(Infinity)}
      district.queue=[{i,j,lod:0,architecture:0,priority:0}]
      district.load(Infinity)
      const page=district.pages.get(k)
      for(const [x,z,r] of page.blocks)stems.push([x,z,r])
      for(const {matrix:{elements:m}} of page.crowns)stems.push([m[12],m[14],tree])
    }
    return stems
  },{cells,size,tree:9})
  process.stdout.write(JSON.stringify(stems))
})
