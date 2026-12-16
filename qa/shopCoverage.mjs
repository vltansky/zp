import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {World} from '../src/geography.ts'
import {shopfronts,walls} from '../src/storefronts.ts'
import {cell} from '../src/chains.ts'
import {bandRows} from '../src/plateAtlas.ts'
import {retailStyle} from '../src/retail.ts'

const city=new World(JSON.parse(await readFile('data/city.json','utf8'))).city
// OSM has three newer tenants on the two custom towers at Poliak Square.
// Those panels belong to the period model in april.ts, including the 2015
// green fascia at 171A. Require its ownership at both distances.
const periodTowers=new Map([[8258266417,312042971],[13472915775,92417267],[4316627791,92417267]])
// At 212 the newer tenant projects inside the eastern cinema arch.
// cinemaFront owns the glazing between the two pedestrian routes.
// Ukraina has its own continuous podium. The bakery at 186 retains only
// its lettering above the arcade. Neither should acquire a second glass pane.
const custom=new Map([[7760307619,680080215],[4921777522,60908531],[9430357523,60908531],
  [442087027,60908531],[14250024151,112577435]])
const targets=[]
for(const b of city.buildings){
  const front=shopfronts.get(b)
  if(!front)continue
  for(const {a,end,length} of walls(b)){
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    for(const shop of front.get(a)??[]){
      const {center:c,source}=shop
      const {chain,index}=retailStyle(source,0)
      const owned=custom.get(source.node??source.id)===b.id
      // The building pin coincides with the middle of five podium bays (i % 4).
      const room=source.id===60908531?2:index
      targets.push({id:b.id,owned,mark:chain&&!owned?cell(chain):undefined,x:a[0]+u*c-v*.268,z:a[1]+v*c+u*.268,node:source.node,period:periodTowers.get(source.node)===b.id,cell:room})
    }
  }
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(({targets,bandRows})=>{
    const {district,world}=sim
    const missing=[],overlaps=[],wrongMarks=[],expected=Map.groupBy(targets,r=>r.id)
    let pages=0
    for(const [key,{buildings,i,j}] of world.cells){
      const list=buildings.flatMap(b=>expected.get(b.id)??[])
      if(!list.length)continue
      pages++
      // Exercise the streamed geometry, including landmark overrides. Inspect each
      // storefront quad before changing detail, which releases the old geometry.
      district.update((i+.5)*128,(j+.5)*128,0,0)
      for(const lod of [1,0]){
        district.queue=[{i,j,lod,priority:0}]
        district.load(Infinity)
        const panes=[],marks=[]
        district.pages.get(key).group.traverse(o=>{
          // Compare the actual printed rectangle to the expected atlas cell.
          // A branch with paired hoods has two copies offset from its centre.
          const image=o.material?.map?.image
          if(image?.width===1024&&o.geometry?.attributes.uv){
            const {position:p,uv}=o.geometry.attributes
            for(let k=0;k+3<uv.count;k+=4){
              if(uv.getX(k)<1||Math.round((uv.getX(k+1)-uv.getX(k))*1024)!==500)continue
              marks.push({x:(p.getX(k)+p.getX(k+2))/2,z:(p.getZ(k)+p.getZ(k+2))/2,
                l:Math.round((uv.getX(k)-1)*1024),t:bandRows*128-Math.round(uv.getY(k+2)*image.height)})
            }
          }
          if(!o.material?.emissiveMap)return
          const {position:p,uv}=o.geometry.attributes
          for(let k=0;k+3<uv.count;k+=4){
            if(uv.getX(k)<2)continue
            panes.push({x:(p.getX(k)+p.getX(k+2))/2,z:(p.getZ(k)+p.getZ(k+2))/2,cell:Math.floor(uv.getY(k))})
          }
        })
        for(const r of list){
          const tolerance=r.id===47497952?1.52:.04
          const match=panes.find(p=>Math.hypot(r.x-p.x,r.z-p.z)<tolerance)
          if(r.mark&&!marks.some(m=>Math.hypot(r.x-m.x,r.z-m.z)<2.3&&m.l===r.mark.l&&m.t===r.mark.t)){
            wrongMarks.push({lod,...r})
          }
          if(r.period||r.owned){
            if(match)overlaps.push({lod,...r})
          }else if(!match||match.cell!==r.cell)missing.push({lod,...r})
        }
      }
    }
    return {targets:targets.length,owned:targets.filter(r=>r.owned).length,brands:targets.filter(r=>r.mark).length,wrongMarks,period:targets.filter(r=>r.period).length,pages,missing,overlaps,lost:sim.renderer.getContext().isContextLost()}
  },{targets,bandRows})
  await writeFile(process.argv[2]??'dist/shop-coverage.json',JSON.stringify(report,null,2))
  console.log(report.targets,report.pages,report.missing.length,report.lost)
  assert.deepEqual(errors,[])
  assert.ok(!report.lost)
  assert.equal(report.period,periodTowers.size)
  assert.equal(report.owned,custom.size)
  assert.equal(report.brands,66)
  assert.deepEqual(report.wrongMarks,[])
  assert.equal(report.overlaps.length,0)
  assert.equal(report.missing.length,0)
}finally{
  await browser.close()
}
