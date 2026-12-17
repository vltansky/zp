import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance} from '../src/geography.ts'
import {streetFittings} from '../src/streetFittings.ts'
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
const points=[]
const counters=new Set()
for(const c of [...w.cells.values()]){
  for(const f of streetFittings(w,c))if(f.kind==='seat')points.push(['seat',[f.x,f.z]])
  for(const f of parkWalks(w,c))points.push([f.kind,[f.x,f.z]])
  for(const d of c.details){
    if(d.id.startsWith('return/'))points.push(['rail',d.p[0]])
    if(d.id.startsWith('terrace/'))counters.add(Number(d.id.slice(8)))
  }
}
for(const m of monuments)points.push(['monument',m.p])
const tables=[...avenueLayout(w).values()].flat().filter(f=>f.outdoor)
for(const t of tables)points.push(['table',t.p])

const counts=new Map()
for(const [kind] of points)counts.set(kind,(counts.get(kind)??0)+1)
const locations=[]
for(const [,name,ref,x,z] of places.matchAll(/^- \[([^\]]+)\]\(([^)]+)\) · (-?\d+), (-?\d+)$/gm)){
  const p=[Number(x),Number(z)]
  const nearby=points.filter(([,q])=>distance(p,q)<=100)
  locations.push({name,ref,p,features:nearby.length,benches:nearby.filter(([k])=>k==='seat').length})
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
console.log('| Место | Позиций | Из них скамейки |\n|---|---:|---:|')
for(const p of locations.sort((a,b)=>a.features-b.features))console.log('| ['+p.name+']('+p.ref+') | '+p.features+' | '+p.benches+' |')
console.log('\n## Летние площадки\n\n| Узел | Столы | Примечание |\n|---|---:|---|')
for(const c of cafes.sort((a,b)=>a.count-b.count))console.log('| ['+c.name+'](https://www.openstreetmap.org/node/'+c.node+') | '+c.count+' | '+c.reason+' |')
console.error({counts:Object.fromEntries(counts),locations:locations.length,empty:locations.filter(p=>!p.features).length,
  cafes:cafes.length,counters:counters.size,terraces:cafes.filter(c=>c.count).length})
