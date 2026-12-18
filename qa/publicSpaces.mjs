import {siteFixtures} from './siteFixtures.ts'
import {playTrees} from '../src/playTrees.ts'
import {parkPockets} from '../src/parkPaving.ts'
import {unionTrees} from '../src/unionTrees.ts'
import {fixtureChanges} from './walkGaps.ts'
import {ring,pole,displays} from '../src/unityPlan.ts'
import {roofExhibits} from '../src/roofExhibits.ts'
import {sites} from '../src/memorySites.ts'
import {barrows,stoneCircles,uprightStones,exhibits} from '../src/barrows.ts'
import {remembrance} from '../src/remembrance.ts'
import {memorialTrees} from '../src/memorialTrees.ts'
import {boulevardCanopy} from '../src/boulevardCanopy.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,inArea,nearest} from '../src/geography.ts'
import {streetFittings} from '../src/streetFittings.ts'
import {patches} from '../src/woodland.ts'
import {gardenPeak} from '../src/gardenPeaks.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {shopfronts} from '../src/storefronts.ts'
import {monuments} from '../src/monumentPlan.ts'
import assert from 'node:assert/strict'

// Pin the map to a saved build when other surveys are updating the workspace.
// Placement rules still come from the current checkout.
const payload=process.argv[2]
  ? readFileSync(process.argv[2],'utf8').match(/id="data">([^<]+)</)?.[1]
  : cityPayload()
assert.ok(payload,'Expected a standalone city build with embedded map data')
const w=new World(JSON.parse(gunzipSync(Buffer.from(payload,'base64')).toString()))
const source=readFileSync('docs/public-spaces.md','utf8')
const [places,outdoor]=source.split('## Кафе')
const points=siteFixtures(w)
// A crown sample can share a trunk with other peaks. Neither it nor
// paving under a bench represents another object in the route ranking.
const peaks=[],landings=[],rows=[]
const counters=new Set()
for(const c of [...w.cells.values()]){
  for(const f of streetFittings(w,c))if(f.kind==='seat')points.push(['seat',[f.x,f.z]])
  for(const f of remembrance(w,c))points.push(['stand',[f.x,f.z]])
  for(const f of memorialTrees(w,c))points.push(['sapling',[f.x,f.z]])
  for(const p of playTrees(w,c))points.push(['play-peak',p])
  for(const p of parkPockets(w,c))points.push(['park-peak',p])
  for(const [x,z] of unionTrees(w,c))points.push(['park-group',[x,z]])
  for(const f of boulevardCanopy(w,c))points.push(['canopy',[f.x,f.z]])
  for(const f of parkWalks(w,c)){
    points.push([f.kind,[f.x,f.z]])
    if(f.row)rows.push([f.x,f.z])
    if(f.landing)landings.push([f.x,f.z])
  }
  if(c.woodland)for(const [x,z,,natural] of patches(c.i,c.j,c.woodland)){
    if(!natural&&gardenPeak(x,z,c.areas,c.edges))peaks.push([x,z])
  }
  for(const d of c.details){
    if(d.id.startsWith('return/'))points.push(['rail',d.p[0]])
    if(d.id.startsWith('terrace/'))counters.add(Number(d.id.slice(8)))
  }
}
// A stone circle is a single installation. Counting every boulder would
// make the surroundings seem artificially dense.
for(const m of [...barrows,...stoneCircles,...uprightStones,...exhibits])points.push(['heritage',[m.x,m.z]])
for(const {x,z,kind} of sites)points.push([kind==='beacon'?'heritage':'stand',[x,z]])
const hillSites=[ring,pole,...displays.map(d=>d.p)]
for(const p of hillSites)points.push(['heritage',p])
for(const m of monuments)points.push(['monument',m.p])
const tables=[...avenueLayout(w).values()].flat().filter(f=>f.outdoor)
for(const t of tables)points.push(['table',t.p])

const counts=new Map()
for(const [kind] of points)counts.set(kind,(counts.get(kind)??0)+1)
const locations=[]
for(const [,name,ref,x,z] of places.matchAll(/^- \[([^\]]+)\]\(([^)]+)\) · (-?\d+), (-?\d+)$/gm)){
  const p=[Number(x),Number(z)]
  const nearby=points.filter(([,q])=>distance(p,q)<=100)
  locations.push({name,ref,p,landings:landings.filter(q=>distance(p,q)<=100).length,
    heritage:nearby.filter(([k])=>k==='heritage').length,stands:nearby.filter(([k])=>k==='stand').length,saplings:nearby.filter(([k])=>k==='sapling').length,rows:rows.filter(q=>distance(p,q)<=100).length,canopy:nearby.filter(([k])=>k==='canopy').length,
    playTrees:nearby.filter(([k])=>k==='play-peak').length,pockets:nearby.filter(([k])=>k==='park-peak').length,groups:nearby.filter(([k])=>k==='park-group').length,
    peaks:peaks.filter(q=>distance(p,q)<=100).length,features:nearby.length,benches:nearby.filter(([k])=>k==='seat').length,
    trees:nearby.filter(([k])=>k==='tree').length,lamps:nearby.filter(([k])=>k==='lamp').length})
}
assert.ok(locations.length>0)
const venues=new Map()
for(const [,name,id] of outdoor.matchAll(/^- \[([^\]]+)\]\(https:\/\/www.openstreetmap.org\/node\/(\d+)\)/gm)){
  venues.set(Number(id),name)
}
venues.set(4178423391,'Думка')
const matched=new Set()
for(const b of w.city.buildings){
  for(const row of shopfronts.get(b)?.values()??[])for(const f of row)matched.add(f.source.node)
}
const cafes=Array.from(venues,([node,name])=>{
  const count=tables.filter(t=>t.outdoor===node).length
  return {node,name,count,reason:count?(counters.has(node)?'Киоск по оценке':''):matched.has(node)?'Проверить ширину прохода':'Проверить привязку фасада'}
})
assert.ok(cafes.length>1)
assert.ok(tables.every(t=>venues.has(t.outdoor)))

// Rank sparse neighbourhoods first. Counts around two adjacent anchors
// can overlap, so they are never summed to estimate city totals.
console.log('# Проверка окружения\n')
console.log('В радиусе 100 м от каждой опорной точки учтены кандидаты новых генераторов, включая прежние дворовые скамейки. Счётчики до проверки видимости. Области пересекаются. Ноль требует осмотра.\n')
console.log('Площадки под скамейками и замеры крон учитываются отдельно. Несколько замеров могут относиться к одному дереву.\n')
console.log('| Место | Позиций | Скамейки | Деревья у дорожек | Фонари у дорожек | Площадки под скамейками | Замеры крон в скверах и на аллеях | Из скамеек в рядах | Посадки бульваров и дворов | Деревья на игровых площадках | Стволы на мощении по замерам | Стволы по группам на снимке | Именные деревья | Стенды и группы знаков памяти | Курганы, круги, изваяния и вышки |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
locations.sort((a,b)=>a.features-b.features)
if(process.argv[3]){
  // Keep OSM identity when ranks change or two names share a junction.
  const route=locations.map(({name,ref,p:[x,z]})=>({id:ref.split('/').slice(-2).join('-'),name,x,z}))
  writeFileSync(process.argv[3],JSON.stringify(route,null,2))
}
for(const p of locations)console.log('| ['+p.name+']('+p.ref+') | '+p.features+' | '+p.benches+' | '+p.trees+' | '+p.lamps+' | '+p.landings+' | '+p.peaks+' | '+p.rows+' | '+p.canopy+' | '+p.playTrees+' | '+p.pockets+' | '+p.groups+' | '+p.saplings+' | '+p.stands+' | '+p.heritage+' |')
console.log('\n## Летние площадки\n\n| Узел | Столы | Примечание |\n|---|---:|---:|---:|---:|---:|---:|---|')
for(const c of cafes.sort((a,b)=>a.count-b.count))console.log('| ['+c.name+'](https://www.openstreetmap.org/node/'+c.node+') | '+c.count+' | '+c.reason+' |')
console.error({rows:rows.length,landings:landings.length,peaks:peaks.length,counts:Object.fromEntries(counts),locations:locations.length,empty:locations.filter(p=>!p.features).length,
  cafes:cafes.length,counters:counters.size,terraces:cafes.filter(c=>c.count).length})

// Exact source coordinates distinguish adjacent works. Special scenery may
// have its own anchor, so unmatched points still require a visual check.
const anchors=new Set([...hillSites.map(p=>p.join()),...monuments.map(m=>m.p.join()),...[...uprightStones,...sites,...roofExhibits(w)].map(m=>[m.x,m.z].join())])
// Export the same anchor set used to filter the memorial queue. The
// optional OSM audit must measure against the identical build and bounds.
if(process.argv[5])writeFileSync(process.argv[5],JSON.stringify({
  bounds:w.city.bounds,anchors:[...anchors].map(key=>key.split(',').map(Number))
}))
if(w.city.buildings.some(b=>b.id===9298377))anchors.add('2360.65,1264.44')
const mapped=w.city.items.filter(i=>i.type==='monument')
// Retain the old coordinate in the audit. A different object at the same
// location must return to the queue for inspection after a map refresh.
const moved=mapped.filter(i=>i.p[0]===-2398.78&&i.p[1]===-2722.03&&i.name==='МЛ-20')
const review=mapped.filter(i=>!anchors.has(i.p.join())&&!moved.includes(i)).map(({p,name})=>{
  const closest=locations.map(l=>({name:l.name,d:distance(l.p,p)})).sort((a,b)=>a.d-b.d)[0]
  return {p,name,closest}
})
console.log('\n## Памятные места для осмотра\n')
console.log('Точек для проверки после исключения известных переносов — '+review.length+' из '+mapped.length+'. Индивидуальные объекты сцены могут стоять рядом. Расстояние по прямой до ближайшей точки маршрута.\n')
console.log('| Название | x, z | Ориентир | м |\n|---|---|---|---:|')
for(const {p:[x,z],name,closest} of review.sort((a,b)=>a.closest.d-b.closest.d)){
  const map='https://www.google.com/maps/@'+(47.85-z/111180).toFixed(7)+','+(35.11+x/74800).toFixed(7)+',90m/data=!3m1!1e3'
  console.log('| ['+(name||'Без названия')+']('+map+') | '+x+', '+z+' | '+closest.name+' | '+Math.round(closest.d)+' |')
}

if(moved.length)console.log('\n## Перенесённые объекты\n\n[МЛ-20](https://www.openstreetmap.org/node/1672652107) — [перенесена в музей](https://suspilne.media/zaporizhzhia/237781-u-zaporizzi-demontuvali-radansku-gaubicu-ii-perenesli-v-muzej/).')

// Reuse publicInteriors' path and obstacle checks for the next sweep.
// Coordinate IDs survive sorting and duplicate names in different parks.
if(process.argv[4]){
  // A facade plaque can sit just inside the surveyed outline. Only flag
  // deep interior anchors. Game collision includes fences and planters.
  const interior=(x,z)=>w.near(x,z).walls.some(b=>inArea(x,z,b)&&
    b.p.every((p,i)=>distance([x,z],nearest(x,z,p,b.p[(i+1)%b.p.length]))>2))
  const report=review.map(({p:[x,z],name,closest})=>({
    id:'mem-'+Math.round(100*x)+'-'+Math.round(100*z),name:name||'Без названия',
    x,z,walkOnly:true,insideBuilding:interior(x,z),nearest:closest.name,distance:Math.round(closest.d)
  }))
  assert.equal(new Set(report.map(r=>r.id)).size,report.length)
  writeFileSync(process.argv[4],JSON.stringify({report},null,2))
}

// Save the full inventory so the next sweep can compare across builds
// without applying today's placement rules to yesterday's map.
const [inventory,prior]=process.argv.slice(6)
if(inventory){
  const previous=prior?JSON.parse(readFileSync(prior,'utf8')).points:points
  assert.ok(Array.isArray(previous),'Expected a previous publicSpaces inventory')
  writeFileSync(inventory,JSON.stringify({points,...fixtureChanges(previous,points)}))
}
