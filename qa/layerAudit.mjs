import {stopFixtures} from '../src/stopFixtures.ts'
import {passages} from '../src/platforms.ts'
import {railings} from '../src/restaurantCourt.ts'
import {withBrowser,openGame} from './harness.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

import {World} from '../src/geography.ts'
import {spans} from '../src/mapDetail.ts'
import {shelterRoofs} from '../src/shelterRoofPlan.ts'
import {avenueForecourts,planFuelForecourt} from '../src/fuelForecourtPlan.ts'
import {cityPayload} from '../cityPayload.mjs'
import {gunzipSync} from 'node:zlib'

// Rebuild these estimates outside the browser. A prefix allowlist alone
// could hide absent, duplicated or displaced objects in the shipped game.
function expectedEstimates(){
  const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
  const forecourts=avenueForecourts(city.buildings)
  assert.deepEqual(forecourts.find(f=>f.building.id===1366547400)?.detail,planFuelForecourt(city.buildings)?.detail)
  // Include every surveyed canopy and fail if a changed outline drops a known site.
  const stations=new Set(forecourts.map(f=>f.building.id))
  for(const id of [1366547400,162950535,354362946])assert.ok(stations.has(id),'Missing forecourt '+id)
  const w=new World(city)
  const details=[...w.cells.values()].flatMap(c=>c.details)
  const rails=details.filter(r=>r.id.startsWith('return/'))
  const terraces=details.filter(r=>r.id.startsWith('terrace/'))
  assert.ok(rails.length>100&&rails.every(r=>r.kind==='fence'&&r.fenceType==='garden'))
  // 2480402 drops Bella Vita (442489297), the only terrace counter, from src/avenueLayout.ts.
  assert.ok(terraces.every(r=>r.kind==='kiosk'&&r.estimated))
  const plans=[...rails,...terraces,...shelterRoofs,...forecourts.map(f=>f.detail),...w.campus.fences]
  assert.equal(new Set(plans.map(r=>r.id)).size,plans.length)
  // A campus fence has one plan ID but several independently streamed spans.
  // Derive those spans from the plan before comparing the browser's cell owners.
  const rows=plans.flatMap(r=>[...spans(r)])
  return [...Map.groupBy(rows,r=>r.id)]
}
const estimates=expectedEstimates()
const out=new URL('../dist/layers/',import.meta.url)
// All temporarily queued pages live only in the isolated browser context.
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{viewport:{width:800,height:500},console:true})
  // Compute expected offsets outside the built game. Check every fixture
  // against the streamed world, including the far side of the carriageway.
  const stopsInWorld=await page.evaluate(()=>[...sim.world.cells.values()]
    .flatMap(c=>c.details.filter(d=>d.kind==='bus_stop')))
  const fixtures=stopsInWorld.map(stop=>[stop.id,stopFixtures(stop)])
  const authored=[...passages,...railings].map(d=>d.id)
  authored.push('145-178/rail','190/rail','192/rail','kryty/rail','lastivka/-18','lastivka/8')
  // Each photographed corner consists of a short side and a return.
  // Derive expected IDs independently of the streamed street inventory.
  for(const [way,count] of [[114432041,3],[52500958,2]])for(let i=0;i<count;i++){
    for(const side of [-1,1])for(const span of [1,2])authored.push(`garden/${way}/${i}/${side}/${span}`)
  }
  const report=await page.evaluate(async({fixtures,authored,estimates})=>{
    const predicted=new Map(estimates)
    const points=new Map(fixtures)
    const {world,district,city,renderer,player}=sim
    const targets=[...world.cells.entries()].filter(([,cell])=>cell.details.length||cell.parked.length)
      .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
    // Stops are derived from city.items. Check their membership separately so
    // a newly drawn platform cannot hide a missing detail from the registry.
    const stops=new Set(city.items.filter(n=>n.type==='bus_stop').map(n=>'stop/'+n.node))
    const platforms=stops.size,seen=new Set(),failed=[],cells=[]
    // Signals may reuse a surveyed pole. Count each registry id once even
    // if a long fence spans several cells or also supports a generated head.
    const registry=new Set(city.details.map(d=>d.id))
    const additions=new Set([...authored,...world.signals.heads.keys()].filter(id=>!registry.has(id)))
    for(const id of predicted.keys())additions.add(id)
    const extra=new Set()
    let checkedFixtures=0
    // Exercise the production loader with a narrow queue. Only the cell under
    // test needs geometry here. The screenshot sweep covers normal visibility.
    let vehicles=0
    for(const [key,cell] of targets){
      const {i,j,details}=cell
      const cars=cell.parked.filter(c=>world.near(c.x,c.z)===cell)
      vehicles+=cars.length
      const x=(i+.5)*128,z=(j+.5)*128
      const start=performance.now()
      district.update(x,z,0,0)
      for(const lod of [1,0]){
        district.queue=[{i,j,priority:0,lod}]
        district.load(Infinity)
        const page=district.pages.get(key)
        if(!page||page.lod!==lod||!page.group.children.length)failed.push({i,j,lod})
        if(!cars.length)continue
        const visible=[]
        // Parked rows are drawn by the traffic pools from this marker.
        page.group.traverse(o=>{
          if(o.name==='parked-cars')for(const [x,,z] of o.userData.parked)visible.push([x,z])
        })
        for(const car of cars){
          if(!world.wall(car.x,car.z,.2)||!visible.some(([u,v])=>Math.hypot(u-car.x,v-car.z)<.75))
            failed.push({i,j,lod,car})
        }
      }
      for(const r of details){
        if(r.kind==='bus_stop'){
          if(!stops.delete(r.id))failed.push(r.id+' duplicate or unknown')
          const [x,z]=r.p[0],angle=r.angle??0,c=Math.cos(angle),s=Math.sin(angle)
          const solid=(u,v)=>world.wall(x+u*c-v*s,z+u*s+v*c,.14)
          if(r.stop.bench&&!solid(...(r.id==='stop/1747386719'?[-1.46,0]:[0,-.39])))failed.push(r.id+' bench')
          for(const {kind,u,v} of points.get(r.id)){
            checkedFixtures++
            if(!solid(u,v))failed.push(r.id+' '+kind+' at '+u+','+v)
          }
          if([-.65,0,.65].every(u=>solid(u,.66)))failed.push(r.id+' blocked approach')
          continue
        }
        const parts=predicted.get(r.id)
        if(parts){
          // Cell order need not follow the way. Consume each expected span only once.
          const index=parts.findIndex(d=>d.kind===r.kind&&d.p.length===r.p.length&&
            r.p.every(([x,z],i)=>Math.hypot(x-d.p[i][0],z-d.p[i][1])<=.001)&&
            Math.abs((r.angle??0)-(d.angle??0))<=.0001&&r.area===d.area&&
            r.height===d.height&&r.material===d.material&&r.fenceType===d.fenceType)
          if(index<0)failed.push(r.id+(parts.length?' mismatched':' duplicate'))
          else parts.splice(index,1)
        }
        if(registry.has(r.id))seen.add(r.id)
        else if(additions.has(r.id))extra.add(r.id)
        else failed.push(r.id+' unknown')
        if(r.kind==='kiosk'&&player.free(...r.p[0],false))failed.push(r.id)
        if(r.kind==='fence'||r.kind==='wall'){
          const [a,b]=r.p
          if(!world.wall((a[0]+b[0])/2,(a[1]+b[1])/2,.32))failed.push(r.id)
        }
      }
      cells.push({i,j,count:details.length,ms:performance.now()-start})
      if(cells.length%45===0)await new Promise(resolve=>requestAnimationFrame(resolve))
    }
    const cost=cells.map(c=>c.ms).sort((a,b)=>a-b)
    for(const d of city.details)if(!seen.has(d.id))failed.push(d.id+' missing')
    for(const id of additions)if(!extra.has(id))failed.push(id+' missing')
    for(const [id,parts] of predicted)if(extra.has(id)&&parts.length)failed.push(id+' missing spans '+parts.length)
    return {records:city.details.length,loaded:seen.size,added:extra.size,estimates:predicted.size,checkedFixtures,tiles:cells.length,failed,
      vehicles,platforms,placed:platforms-stops.size,unplaced:[...stops].sort(),
      lost:renderer.getContext().isContextLost(),medianMs:cost[Math.floor(cost.length*.5)],
      p95Ms:cost[Math.floor(cost.length*.95)],cells}
  },{fixtures,authored,estimates})
  await mkdir(out,{recursive:true})
  await writeFile(new URL('audit.json',out),JSON.stringify({...report,errors},null,2))
  const {cells,...summary}=report
  console.log(summary)
  assert.ok(report.records>0&&report.tiles>0)
  assert.equal(report.records,report.loaded)
  assert.ok(report.placed>0&&report.vehicles>0)
  // Same reviewed exceptions as the platform placement test in stops.spec.ts.
  assert.deepEqual(report.unplaced,[1461011200,1735563374,3901484928,13153140565,13252537198,13690495080,13690495083,13695258539].map(id=>'stop/'+id).sort())
  assert.equal(report.lost,false)
  assert.deepEqual(report.failed,[])
  assert.deepEqual(errors,[])
})
