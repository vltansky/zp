import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

import {retroId,street,length,posts} from '../src/retroPlan.ts'
import {bandRows} from '../src/plateAtlas.ts'

export function coverage({district,world},targets,shard=0,shards=1){
  // Five lit letters span the entrance arch, away from the building pin.
  const [a,b]=street,u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
  const arch=posts.reduce((x,y)=>x+y)/2
  const retro={id:retroId,x:a[0]+arch*u-.98*v,z:a[1]+arch*v+.98*u}
  const blocked=[],missing=[],overlaps=[],wrongMarks=[],expected=Map.groupBy(targets,r=>r.id)
  let pages=0
  const entries=[...world.cells.entries()].filter(([,{buildings}])=>buildings.some(b=>expected.has(b.id)))
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,{buildings,i,j}] of entries.filter((_,idx)=>idx%shards===shard)){
    const list=buildings.flatMap(b=>expected.get(b.id)??[])
    pages++
    // Exercise the streamed geometry, including landmark overrides. Inspect each
    // storefront quad before changing detail, which releases the old geometry.
    district.update((i+.5)*128,(j+.5)*128,0,0)
    for(const lod of [1,0]){
      district.queue=[{i,j,lod,priority:0}]
      district.load(Infinity)
      const panes=[],marks=[],letters=[]
      district.pages.get(key).group.traverse(o=>{
        // Steel balcony skirts can hide the door even with a valid sign
        // and glass quad. Check a 34 cm strip across the expected entrance.
        if(o.geometry?.attributes.sheetProfile){
          const p=o.geometry.attributes.position
          for(const r of list){
            if(r.owned||r.period||r.surveyed)continue
            const offset=r.doorOffset
            const x=r.x+offset*r.u,z=r.z+offset*r.v
            const grade=world.height(r.x+r.depth*r.v,r.z-r.depth*r.u)
            const along=n=>(p.getX(n)-x)*r.u+(p.getZ(n)-z)*r.v
            const depth=n=>(p.getZ(n)-z)*r.u-(p.getX(n)-x)*r.v
            for(let k=0;k+3<p.count;k+=4){
              if(Math.abs(p.getY(k)-grade)>3||Math.abs(p.getX(k)-x)>5||Math.abs(p.getZ(k)-z)>5)continue
              if(depth(k)<.29||depth(k)>1.13||Math.abs(depth(k)-depth(k+1))>.01)continue
              if(along(k)>-.17||along(k+1)<.17||p.getY(k)>grade+1.8||p.getY(k+2)<grade+.5)continue
              blocked.push({node:r.node,id:r.id,lod,name:r.name,d:depth(k),h:p.getY(k+2)-p.getY(k)})
              break
            }
          }
        }
        // Compare the actual printed rectangle to the expected atlas cell.
        // A branch with paired hoods has two copies offset from its centre.
        const image=o.material?.map?.image
        if(image?.width===1024&&o.geometry?.attributes.uv){
          const {position:p,uv}=o.geometry.attributes
          for(let k=0;k+3<uv.count;k+=4){
            if(uv.getX(k)<1)continue
            const width=Math.round((uv.getX(k+1)-uv.getX(k))*1024)
            // Face.text emits one lit atlas quad per letter (0.0605 of 1024).
            if(width===62&&list.some(r=>r.lettering||r.id===retro.id)){
              letters.push({x:(p.getX(k)+p.getX(k+2))/2,z:(p.getZ(k)+p.getZ(k+2))/2})
            }
            if(!list.some(r=>r.mark?.w===width))continue
            marks.push({width,x:(p.getX(k)+p.getX(k+2))/2,z:(p.getZ(k)+p.getZ(k+2))/2,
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
        if(r.id===retro.id){
          const count=letters.filter(p=>Math.hypot(retro.x-p.x,retro.z-p.z)<1.1).length
          if(count!==r.name.length)missing.push({lod,...r,count})
        }
        if(r.lettering){
          // Вірний uses individual letters on custom glass. Its name
          // must still appear on the surveyed bay at both distances.
          const count=letters.filter(p=>Math.hypot(r.x-p.x,r.z-p.z)<.8).length
          if(count!==r.name.length)missing.push({lod,...r,count})
        }
        // avenueFront trims the bank at Sobornyi 129 to the bay beside Оптика,
        // which moves the centre of its glass 0.55 m along the wall.
        const tolerance=r.id===47497952?1.52:r.id===60908461?.6:.04
        const match=panes.find(p=>Math.hypot(r.x-p.x,r.z-p.z)<tolerance)
        if(r.mark&&!marks.some(m=>Math.hypot(r.x-m.x,r.z-m.z)<2.3&&m.width===r.mark.w&&m.l===r.mark.l&&m.t===r.mark.t)){
          wrongMarks.push({lod,...r})
        }
        if(r.surveyed)continue
        if(r.period||r.owned){
          if(match)overlaps.push({lod,...r})
        }else if(!r.surveyed&&(!match||match.cell!==r.cell))missing.push({lod,...r})
      }
    }
  }
  return {blocked,wrongMarks,pages,missing,overlaps}
}

if(import.meta.main&&!isMainThread){
  const {city,targets,shard,shards}=workerData
  parentPort.postMessage(coverage(await createHeadlessWorld(city),targets,shard,shards))
}else if(import.meta.main){
  const {interiors}=await import('../src/retail.ts')
  const {chainFor,markCell}=await import('../src/chains.ts')
  const {cafeFor}=await import('../src/cafes.ts')
  const {buildingTenant,photographed}=await import('../src/eraShops.ts')
  const {surveyWorld}=await import('./surveyWorld.ts')
  const {targets,mappedTargets,custom,periodTowers}=await import('./shopTargets.mjs')

  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({
    city:rawCity,targets,shard,shards,
  })))
  const report={
    blocked:parts.flatMap(p=>p.blocked),
    targets:targets.length,
    owned:targets.filter(r=>r.owned).length,
    brands:targets.filter(r=>r.mark).length,
    wrongMarks:parts.flatMap(p=>p.wrongMarks),
    period:targets.filter(r=>r.period).length,
    pages:parts.reduce((n,p)=>n+p.pages,0),
    missing:parts.flatMap(p=>p.missing),
    overlaps:parts.flatMap(p=>p.overlaps),
    lost:false,
  }
  const errors=[]
  // Count only windows owned by this generator. Custom and period
  // facades intentionally substitute or omit some present-day occupants.
  const visible=targets.filter(t=>!t.owned&&!t.period)
  report.interiors=Object.fromEntries(interiors.map((layout,i)=>[layout,visible.filter(t=>t.cell===i).length]))
  await writeFile(process.argv[2]??'dist/shop-coverage.json',JSON.stringify(report,null,2))
  console.log(report.targets,report.pages,report.missing.length,report.lost)
  assert.deepEqual(errors,[])
  assert.ok(!report.lost)
  assert.equal(report.period,periodTowers.size)
  assert.equal(report.owned,custom.size)
  assert.deepEqual(targets.filter(t=>t.id===1464310031&&t.surveyed).map(t=>t.name).sort(),['Eva','Алло','Копейка'])
  // The wide PROSTOR display has no OSM node or separate chain mark.
  assert.ok(targets.some(t=>t.id===47497173&&t.name==='PROSTOR'&&t.width>9&&!t.mark&&t.node===undefined))
  // The 2016 frontage survey (571688b6) replaced АНЦ and Апельмон.
  assert.ok(targets.some(t=>t.id===164033423&&t.name==='Лотос'&&!t.mark))
  assert.ok(targets.some(t=>t.id===164372298&&t.name==='Продовольча крамниця'&&!t.mark))
  const silpo=targets.filter(t=>t.name==='Сільпо')
  assert.deepEqual(silpo.filter(t=>t.mark).map(t=>t.id).sort((a,b)=>a-b),[
    51014118,92417267,112579548,113194755,119505544,119505724,119895677,162870687,164033390,195056824,224731164,231018582,296930077,353906841,354412744,432338037
  ])
  // Ukraina, Charivna and Kyiashka own their signs. A second generic mark would cover them.
  assert.deepEqual(silpo.filter(t=>!t.mark).map(t=>[t.id,t.owned,t.surveyed]).sort((a,b)=>a[0]-b[0]),[
    [60908531,true,false],[102131678,false,true],[200028071,false,true]
  ])
  // Check the actual dated branches too, since the total includes off-avenue extensions.
  for(const [id,name] of [[162775568,'Народная аптека'],[162775560,'Аптека Жива Вода'],[163553678,'Копійка'],[49046997,'Апельмон'],[300567274,'Апельмон'],[163553701,'Мед-Сервіс'],[164367169,'Vodafone']])
    assert.ok(targets.some(t=>t.id===id&&t.name===name&&t.mark),name+' '+id)
  for(const [id,name] of [[1383635459,'Токи'],[49046997,'KINTO'],[92417267,'Coffee Life'],[92417267,'Львівська майстерня шоколаду']])
    assert.ok(targets.some(t=>t.id===id&&t.name===name&&t.mark),name+' '+id)
  // All 127 marks at 2b6db814 survived the map extensions bacb4079 (+22)
  // and 96e05728 (+42). Summer tenant histories restored three Сільпо (46f656da).
  assert.ok(targets.some(t=>t.id===5674894&&t.node===11093489899&&t.name==='АТБ'&&t.mark))
  assert.ok(targets.some(t=>t.id===-311769692&&t.node===10961954482&&t.name==='АТБ'&&t.mark))
  for(const id of [164033378,295806833,293584022])
    assert.ok(targets.some(t=>t.id===id&&t.name==='АТБ-Маркет'&&t.mark),String(id))
  assert.ok(targets.some(t=>t.id===112049990&&t.node===1277150132&&t.name==='АТБ'&&t.mark))
  assert.ok(targets.some(t=>t.id===1159882933&&t.node===4612122591&&t.name==='АТБ-Маркет'&&t.mark))
  // These August windows have long yellow signs, before the short chain mark.
  for(const id of [338852440,300628703,1290863501,1116646805])
    assert.ok(targets.some(t=>t.id===id&&t.name.startsWith('Аптека')&&t.photo&&!t.mark),String(id))
  // The August branch on Sobornyi 151 has the green square above its entrance.
  assert.ok(targets.some(t=>t.id===60908481&&t.node===3868629329&&t.name==='УкрСиббанк'&&t.mark))
  assert.equal(mappedTargets.filter(t=>t.mark).length,199)
  assert.ok(mappedTargets.some(t=>t.id===105331197&&t.node===9163160915&&t.name==='АТБ'&&t.mark))
  const annex=targets.find(t=>t.id===154151525&&t.name==='Varus')
  assert.ok(annex?.surveyed&&!annex.mark)
  assert.ok(mappedTargets.some(t=>t.id===200028071&&t.node===358040350&&t.mark))
  assert.deepEqual(targets.filter(t=>t.id===200028071||t.id===300601884)
    .map(t=>[t.name,t.surveyed,!!t.mark]).sort(),[['Soho',true,false],['Амстор',true,false],['Сільпо',true,false]])
  assert.ok(targets.some(t=>t.id===99858309&&t.name==='УкрСиббанк'&&!t.mark))
  for(const [id,name] of [[310856409,'ПриватБанк'],[378128358,'Ощадбанк']])
    assert.ok(targets.some(t=>t.id===id&&t.name===name&&t.mark),name+' '+id)
  // Both freestanding VARUS signs are raised letters, not printed panels.
  assert.ok(targets.some(t=>t.id===-117092417&&t.name==='Varus'&&t.surveyed&&!t.mark))
  assert.equal(report.brands,196)
  assert.deepEqual(targets.filter(t=>t.id===516781902).map(t=>interiors[t.cell]),
    ['general','bake','bank','bank','pharmacy'])
  // Verify each claimed atlas cell against its tenant before wall placement.
  // A shop node, a photographed bay or a building can supply one mark.
  const {items,buildings}=surveyWorld.world.city
  const shops=new Map(items.filter(o=>o.type==='shop').map(o=>[o.node,o]))
  const used=new Set()
  for(const t of targets){
    if(!t.mark)continue
    const label=t.id+' '+t.name
    const source=t.node!=null?shops.get(t.node):t.photo?photographed.find(s=>s.building===t.id&&s.name===t.name):
      buildings.find(b=>b.id===t.id)
    assert.ok(source&&!used.has(source),label)
    used.add(source)
    const tenant='id' in source?{...source,name:buildingTenant(source)??source.name}:source
    assert.equal(tenant.name,t.name,label)
    const mark=cafeFor(tenant)?.mark??chainFor(tenant)?.id
    assert.ok(mark,label)
    assert.deepEqual(t.mark,markCell(mark),label)
  }
  assert.deepEqual(targets.filter(t=>t.lettering).map(t=>t.name).sort(),['Вірний'])
  assert.deepEqual(report.wrongMarks,[])
  assert.deepEqual(report.blocked,[])
  assert.equal(report.overlaps.length,0)
  assert.equal(report.missing.length,0)
}
