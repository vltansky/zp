// What a town's streets carry besides the map of extract.mjs: traffic lights,
// the trolleybus network, fences and walls.
//   node data/towns/street.mjs <town> <osm.json> [routes.json]
// osm.json is an Overpass answer at 2016-08-01 with the nodes of
// highway=traffic_signals and crossing=traffic_signals, their ways, the
// trolleybus routes and the barriers with geometry. routes.json holds the same
// routes at 2019-01-01, for towns whose routes were drawn late: a street counts
// only if it was on the 2016 map.
import {readFileSync,writeFileSync} from 'node:fs'
import {clipLine,thin} from './outline.mjs'

const [,,town,osmFile,laterFile]=process.argv
const spec=JSON.parse(readFileSync(new URL('towns.json',import.meta.url),'utf8'))[town]
if(!spec||!osmFile)throw Error('Usage: street.mjs <town> <osm.json> [routes.json]')
const read=f=>JSON.parse(readFileSync(f,'utf8')).elements
const map=JSON.parse(readFileSync(new URL(town+'.json',import.meta.url),'utf8'))
const [south,west,north,east]=spec.bbox
const round=v=>Math.round(v*100)/100
const EAST=111320*Math.cos((south+north)/2*Math.PI/180)
const xy=({lat,lon})=>[round(spec.at[0]+(lon-(west+east)/2)*EAST),round(spec.at[1]+((south+north)/2-lat)*111180)]

const DRIVE=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|road)(_link)?$/
const roads=new Map(map.roads.filter(r=>DRIVE.test(r.type)).map(r=>[r.id,r]))
const elements=read(osmFile)

const signals=new Map()
for(const e of elements)if(e.type==='node'&&(e.tags?.highway==='traffic_signals'||e.tags?.crossing==='traffic_signals')){
  const kind=e.tags.highway==='traffic_signals'?e.tags.traffic_signals??'node':'crossing'
  signals.set(e.id,{id:e.id,p:xy(e),kind,ways:[]})
}
const facing=new Map(elements.filter(e=>e.type==='node').map(e=>[e.id,e.tags?.['traffic_signals:direction']]))
for(const way of elements)if(way.nodes&&roads.has(way.id))for(const n of new Set(way.nodes)){
  const back=way.tags.oneway==='-1',one=back||way.tags.oneway==='yes'||way.tags.oneway==='1'
  // extract.mjs turns a oneway=-1 street around, so it runs forward here.
  const sign=one?1:{forward:1,backward:-1}[facing.get(n)]??0
  signals.get(n)?.ways.push([way.id,sign])
}

const trolley=new Set()
for(const e of [...elements,...laterFile?read(laterFile):[]]){
  if(e.type==='relation'&&e.tags.route==='trolleybus')for(const m of e.members)if(m.type==='way'&&roads.has(m.ref))trolley.add(m.ref)
}

const details=[]
for(const e of elements)if(e.type==='way'&&e.tags?.barrier&&e.geometry){
  const wall=/wall$/.test(e.tags.barrier)
  const height=Number.parseFloat(e.tags.height)
  clipLine(e.geometry.filter(Boolean).map(xy),[map.bounds[0],map.bounds[1],map.bounds[2],map.bounds[3]]).forEach((part,i)=>{
    const p=thin(part,.12).map(c=>c.map(round))
    if(p.length>1)details.push({id:`way/${e.id}${i?'/'+i:''}`,kind:wall?'wall':'fence',p,
      ...e.tags.barrier==='hedge'?{fenceType:'hedge'}:e.tags.fence_type?{fenceType:e.tags.fence_type}:{},
      ...e.tags.material?{material:e.tags.material}:{},...height>0?{height}:{}})
  })
}

const out={signals:[...signals.values()].filter(s=>s.ways.length).sort((a,b)=>a.id-b.id),trolley:[...trolley].sort((a,b)=>a-b),details}
writeFileSync(new URL(`street/${town}.json`,import.meta.url),JSON.stringify(out)+'\n')
console.log(town,out.signals.length,'signals,',out.trolley.length,'trolleybus ways,',details.length,'barriers')
