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
import {cityJson} from './sharedPayload.ts'

// Rebuild these estimates outside the browser. A prefix allowlist alone
// could hide absent, duplicated or displaced objects in the shipped game.
function expectedEstimates(){
  const city=JSON.parse(cityJson())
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
const shards=Number(process.env.ZP_AUDIT_PAGES)||(process.platform==='darwin'?4:2)
// All temporarily queued pages live only in the isolated browser context.
await withBrowser(async browser=>{
  const authored=[...passages,...railings].map(d=>d.id)
  authored.push('145-178/rail','190/rail','192/rail','kryty/rail','lastivka/-18','lastivka/8')
  // Each photographed corner consists of a short side and a return.
  // Derive expected IDs independently of the streamed street inventory.
  for(const [way,count] of [[114432041,3],[52500958,2]])for(let i=0;i<count;i++){
    for(const side of [-1,1])for(const span of [1,2])authored.push(`garden/${way}/${i}/${side}/${span}`)
  }
  const allErrors=[]
  let fixtures
  const runShard=async shard=>{
    const {page,errors}=await openGame(browser,{viewport:{width:800,height:500},console:true})
    try{
      if(!fixtures){
        const stopsInWorld=await page.evaluate(()=>[...sim.world.cells.values()]
          .flatMap(c=>c.details.filter(d=>d.kind==='bus_stop')))
        fixtures=stopsInWorld.map(stop=>[stop.id,stopFixtures(stop)])
      }
      const part=await page.evaluate(async({fixtures,authored,estimates,shard,shards})=>{
        const predicted=new Map(estimates)
        const points=new Map(fixtures)
        const {world,district,city,renderer,player}=sim
        const allTargets=[...world.cells.entries()].filter(([,cell])=>cell.details.length||cell.parked.length)
          .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
        const targets=allTargets.filter((_,idx)=>idx%shards===shard)
        const stopSet=new Set(city.items.filter(n=>n.type==='bus_stop').map(n=>'stop/'+n.node))
        const registry=new Set(city.details.map(d=>d.id))
        const additions=new Set([...authored,...world.signals.heads.keys()].filter(id=>!registry.has(id)))
        for(const id of predicted.keys())additions.add(id)
        const seen=[],extra=[],stopHits=[],observedEstimates=[],failed=[],cells=[]
        let checkedFixtures=0,vehicles=0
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
              stopHits.push(r.id)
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
            if(predicted.has(r.id)){
              observedEstimates.push({id:r.id,kind:r.kind,p:r.p,angle:r.angle,area:r.area,height:r.height,material:r.material,fenceType:r.fenceType})
            }
            if(registry.has(r.id))seen.push(r.id)
            else if(additions.has(r.id))extra.push(r.id)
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
        return {
          meta:shard===0?{records:city.details.length,detailIds:city.details.map(d=>d.id),additions:[...additions],stops:[...stopSet]}:null,
          seen,extra,stopHits,observedEstimates,failed,checkedFixtures,vehicles,cells,
          lost:renderer.getContext().isContextLost(),
        }
      },{fixtures,authored,estimates,shard,shards})
      allErrors.push(...errors)
      return part
    }finally{await page.close()}
  }
  // Open shard 0 first so fixtures are computed once, then run remaining shards in parallel.
  const first=await runShard(0)
  const rest=shards>1?await Promise.all(Array.from({length:shards-1},(_,k)=>runShard(k+1))):[]
  const parts=[first,...rest]
  const meta=first.meta
  const stops=new Set(meta.stops),platforms=stops.size
  const predicted=new Map(estimates.map(([id,list])=>[id,[...list]]))
  const seen=new Set(),extra=new Set(),failed=[],cells=[]
  let checkedFixtures=0,vehicles=0,lost=false
  for(const part of parts){
    failed.push(...part.failed)
    cells.push(...part.cells)
    checkedFixtures+=part.checkedFixtures
    vehicles+=part.vehicles
    lost||=part.lost
    for(const id of part.seen)seen.add(id)
    for(const id of part.extra)extra.add(id)
    for(const id of part.stopHits)if(!stops.delete(id))failed.push(id+' duplicate or unknown')
    for(const r of part.observedEstimates){
      const expected=predicted.get(r.id)
      const index=expected.findIndex(d=>d.kind===r.kind&&d.p.length===r.p.length&&
        r.p.every(([x,z],i)=>Math.hypot(x-d.p[i][0],z-d.p[i][1])<=.001)&&
        Math.abs((r.angle??0)-(d.angle??0))<=.0001&&r.area===d.area&&
        r.height===d.height&&r.material===d.material&&r.fenceType===d.fenceType)
      if(index<0)failed.push(r.id+(expected.length?' mismatched':' duplicate'))
      else expected.splice(index,1)
    }
  }
  for(const id of meta.detailIds)if(!seen.has(id))failed.push(id+' missing')
  for(const id of meta.additions)if(!extra.has(id))failed.push(id+' missing')
  for(const [id,remaining] of predicted)if(extra.has(id)&&remaining.length)failed.push(id+' missing spans '+remaining.length)
  const cost=cells.map(c=>c.ms).sort((a,b)=>a-b)
  const report={records:meta.records,loaded:seen.size,added:extra.size,estimates:predicted.size,checkedFixtures,tiles:cells.length,failed,
    vehicles,platforms,placed:platforms-stops.size,unplaced:[...stops].sort(),
    lost,medianMs:cost[Math.floor(cost.length*.5)],
    p95Ms:cost[Math.floor(cost.length*.95)],cells}
  await mkdir(out,{recursive:true})
  await writeFile(new URL('audit.json',out),JSON.stringify({...report,errors:allErrors},null,2))
  const {cells:_,...summary}=report
  console.log(summary)
  assert.ok(report.records>0&&report.tiles>0)
  assert.equal(report.records,report.loaded)
  assert.ok(report.placed>0&&report.vehicles>0)
  assert.deepEqual(report.unplaced,[])
  assert.equal(report.lost,false)
  assert.deepEqual(report.failed,[])
  assert.deepEqual(allErrors,[])
})
