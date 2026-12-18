// Usage: node qa/coverageOsm.mjs <scratch OSM inventory.json> [scratch report.json]
import {mkdtempSync,readFileSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {build} from 'esbuild'
import {cityPayload} from '../cityPayload.mjs'
import {areaType,itemType} from './gapAudit.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))
const normalize=name=>name?.normalize('NFC').toLocaleLowerCase('uk').trim()
const distance=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):Infinity
const segmentDistance=(p,[x,z],[u,v])=>{
  const dx=u-x,dz=v-z,t=Math.min(1,Math.max(0,((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz||1)))
  return distance(p,[x+t*dx,z+t*dz])
}
const nearby=(p,ring)=>p&&ring.some((a,i)=>segmentDistance(p,a,ring[(i+1)%ring.length])<1)
function inside(p,ring){
  if(!p)return false
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[x,z]=ring[j]
    if((b>p[1])!==(z>p[1])&&p[0]<(x-a)*(p[1]-b)/(z-b)+a)hit=!hit
  }
  return hit
}

async function runtime(){
  const result=await build({absWorkingDir:root,entryPoints:['qa/coverageRuntime.ts'],bundle:true,
    platform:'node',format:'esm',write:false,loader:{'.png':'empty','.jpg':'empty','.webp':'empty','.svg':'empty','.glb':'empty'}})
  // Three.js uses canvas for generated textures. Stub only the raster surface
  // here. Geometry and atlas operations are exercised by the real functions.
  let context
  globalThis.Image=class Image {async decode(){}}
  globalThis.Path2D=class Path2D {constructor(){return context}}
  globalThis.document={createElement:()=>({style:{},getContext:()=>context}),
    createElementNS:()=>({addEventListener(){},removeEventListener(){}})}
  const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  context=new Proxy({measureText:s=>({width:s.length*7}),createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h)},
    {get:(obj,k)=>obj[k]??(()=>context)})
  const dir=mkdtempSync(join(tmpdir(),'zp-coverage-')),file=join(dir,'runtime.mjs')
  writeFileSync(file,result.outputFiles[0].contents)
  try{
    const {collect}=await import(pathToFileURL(file))
    return collect(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  }finally{
    // Keep stack traces readable without leaving a generated bundle behind.
    unlinkSync(file)
    rmdirSync(dir)
  }
}

export function compare(source,game){
  const group=(rows,key)=>Map.groupBy(rows,key)
  const id=(prefix,id)=>prefix+id
  const building=group(game.buildings,b=>b.id)
  const architecture=group(game.architecture,b=>b.id)
  const roads=group(game.roads,r=>id('w',r.id))
  const items=group(game.items.filter(item=>item.node),item=>id('n',item.node))
  const coordinates=group(game.items.filter(item=>!item.node&&!item.basin),item=>item.type+':'+item.p.join(','))
  const basins=group(game.items.filter(item=>item.basin),item=>item.basin.relation?id('r',item.basin.relation):id('w',item.basin.way))
  const details=group(game.details.filter(d=>d.id.startsWith('osm/')),d=>d.id.slice(4))
  const stops=group(game.details.filter(d=>d.id.startsWith('stop/')),d=>id('n',d.id.slice(5)))
  const fronts=group(game.fronts,f=>f.node?id('n',f.node):id('w',f.way))
  const names=group(game.items.filter(o=>o.name),o=>normalize(o.name))
  const transitNames=group(source.filter(o=>o.name&&o.p&&o.types.some(([,k,v])=>
    k==='public_transport'&&['platform','stop_position'].includes(v)||k==='railway'&&['tram_stop','platform'].includes(v)||k==='highway'&&v==='bus_stop')),o=>normalize(o.name))
  const campus=new Map(game.campuses.map(o=>[o.id,o]))
  const memorials=new Map(game.monuments.map(o=>[id('n',o.node),o]))
  const exclusions=new Map(game.excludedMonuments.map(o=>[id('n',o.node),o.reason]))
  const crossings=new Set(game.crossings.map(node=>id('n',node)))
  const bumps=new Set(game.bumps.map(node=>id('n',node)))
  const streetBlocks=new Set(game.streetBlocks?.map(node=>id('n',node)))
  const mappedDoors=new Set(game.mappedDoors?.map(p=>p.join(',')))
  const rockTerrain=new Set(game.rockTerrain?.map(way=>id('w',way)))
  const nodes=new Set(game.treeNodes.map(node=>id('n',node[3])))
  const treeRows=new Set(game.treeRows.map(row=>id('w',row.id)))
  const piers=new Set(game.piers.map(pier=>id('w',pier)))
  const busLines=new Set(game.busLines?.map(line=>id('r',line)))
  const barrows=new Set(game.bars.map(way=>id('w',way)))
  const memorialStrips=new Set(game.memorialStrips?.map(way=>id('w',way)))
  const stoneCircles=new Set(game.stoneCircles.map(way=>id('w',way)))
  const bridges=group(game.bridges.filter(b=>b.name),b=>normalize(b.name))
  const atlas=Object.fromEntries(Object.entries(game.atlas).map(([kind,rows])=>[kind,new Set(rows)]))
  const platformPaint=new Set(game.platformPaint)
  const areas=group(game.areas.map((a,i)=>({i,...a})),a=>a.type)

  return source.map(row=>{
    const tags=Object.fromEntries(row.types.map(([,key,value])=>[key,value]))
    const num=Number(row.id.slice(1)), prefix=row.id[0]
    const model=[],map=[],indexed=[],aliases=[]
    const omit=[],notes=[]
    const year=/^\d{4}/.exec(row.start??'')
    if(year&&Number(year[0])>2016)omit.push('Start/opening date '+row.start)
    if(exclusions.has(row.id))omit.push(exclusions.get(row.id))
    const usableBuilding=tags.building&&!['no','construction','ruins','roof','greenhouse'].includes(tags.building)
    if(prefix!=='n'&&usableBuilding&&building.get(num)?.some(b=>inside(row.p,b.p)||nearby(row.p,b.p))){
      indexed.push('building')
      if(atlas.buildings.has(String(num)))map.push('building')
      for(const b of architecture.get(num)??[]){
        if(b.lod.length)model.push('mesh:building:lod='+b.lod.join('/'))
        else if(b.delegated)aliases.push('delegated:landmarks')
      }
    }
    if(roads.has(row.id)&&(tags.highway||tags.railway)){
      indexed.push('road')
      if(atlas.roads.has(String(num)))map.push('road')
    }
    if(campus.has(row.id))indexed.push('campus:'+campus.get(row.id).type)
    const expected=itemType({...tags,name:row.name},prefix==='n'?num:undefined)
    const colocated=prefix==='n'&&row.p?coordinates.get(expected+':'+row.p.join(','))??[]:[]
    const compatible=colocated.filter(item=>normalize(item.name)===normalize(row.name??undefined))
    const spatial=compatible.length===1&&!items.has(row.id)?compatible:[]
    for(const item of [...items.get(row.id)??[],...basins.get(row.id)??[],...spatial]){
      if(expected!==item.type)continue
      indexed.push('item:'+item.type)
      if(item.type==='fountain')model.push('generator:landmarks/fountain')
    }
    for(const d of [...details.get(row.id)??[],...stops.get(row.id)??[]]){
      indexed.push('detail:'+d.kind)
      if(d.lod.length)model.push('mesh:detail:'+d.kind+':lod='+d.lod.join('/'))
    }
    if(expected==='crossing'&&crossings.has(row.id))model.push('texture:crossing-paint')
    if(expected==='shop'&&fronts.has(row.id))model.push('plan:storefront')
    if(expected==='monument'&&memorials.has(row.id))model.push('generator:monument:'+memorials.get(row.id).form)
    if(tags.traffic_calming==='bump'&&bumps.has(row.id))model.push('mesh:road-hump')
    if(tags.barrier==='block'&&streetBlocks.has(row.id))model.push('plan:street-block')
    if(prefix==='n'&&tags.entrance&&tags.entrance!=='no'&&row.p&&mappedDoors.has(row.p.join(',')))
      model.push('plan:mapped-door')
    if(['cliff','rock','bare_rock'].includes(tags.natural)&&rockTerrain.has(row.id))
      model.push('terrain:surveyed-rock')
    if(tags.natural==='tree'&&nodes.has(row.id))indexed.push('tree-node')
    if(tags.natural==='tree_row'&&treeRows.has(row.id))model.push('generator:tree-row')
    if(tags.route==='bus'&&busLines.has(row.id))model.push('plan:bus-service')
    if(tags.man_made==='pier'&&piers.has(row.id))model.push('mesh:deck:lod=2')
    if(barrows.has(row.id))model.push('terrain:barrow-grade')
    // The named park outline encloses terrain models keyed to individual
    // mounds. Both sides of the modern memorial have their own stands.
    if(row.id==='w109128704'&&barrows.size)model.push('terrain:barrow-complex')
    if(memorialStrips.has(row.id)){
      model.push('generator:remembrance-panels')
      notes.push('Authored later scene: published in October 2025, docs/prospect.md')
    }
    if(stoneCircles.has(row.id))model.push('generator:stone-circle')
    if(tags.man_made==='bridge'&&row.name&&row.p){
      for(const run of bridges.get(normalize(row.name))??[]){
        if(run.p.some((p,i)=>i>0&&segmentDistance(row.p,run.p[i-1],p)<25))
          aliases.push('nearby-span:w'+run.id)
      }
    }
    const area=tags.railway==='platform'?'pedestrian':areaType(tags)
    for(const a of areas.get(area)??[]){
      if(prefix==='n'||!inside(row.p,a.p)||a.holes?.some(h=>inside(row.p,h)))continue
      const matchingOutline=row.boundary?.length>=3&&row.boundary.every(p=>nearby(p,a.p))
      if(a.id===num||matchingOutline){
        indexed.push('area:'+area)
        if(atlas.areas.has(String(a.i)))map.push('area:'+area)
        if(tags.railway==='platform'&&platformPaint.has(a.i))model.push('texture:rail-edge')
      }else{
        // Most areas lose their OSM IDs on clipping. Overlap alone can
        // explain a lead but never proves that this object drew the fill.
        aliases.push('overlap:'+area+(atlas.areas.has(String(a.i))?':atlas':''))
      }
    }
    const label=normalize(row.name)
    if(label&&atlas.labels.has(row.name)&&indexed.includes('building'))map.push('label')
    if(label&&row.p&&(tags.railway==='tram_stop'||tags.public_transport==='stop_position')){
      for(const candidate of transitNames.get(label)??[]){
        if(candidate.id!==row.id&&stops.has(candidate.id)&&distance(row.p,candidate.p)<=80)
          aliases.push('nearby-platform:'+candidate.id)
      }
    }
    if(label&&row.p)for(const item of names.get(label)??[]){
      if(item.node&&id('n',item.node)!==row.id&&item.type===expected&&distance(row.p,item.p)<=45)
        aliases.push('nearby:'+id('n',item.node))
    }
    // Route stops, boundary members and outer rings have their own semantics.
    // A known member provides a lead, never proof that its relation rendered.
    for(const [member,role] of row.members??[]){
      if(details.has(member)||roads.has(member)||items.has(member))
        aliases.push('member:'+member+(role?':'+role:''))
    }
    const status=omit.length?'excluded/datable':model.length?'3d-evidence':map.length?'atlas-evidence':
      indexed.length?'indexed':aliases.length?'lead':'unmatched'
    return {...row,status,indexed,model,map,aliases:[...new Set(aliases)],omit,notes}
  })
}

export function summarize(rows){
  const groups=new Map()
  for(const row of rows)for(const [family,key,value] of row.types){
    const type=key+'='+value
    for(const group of [family,family+'/'+type]){
      let tally=groups.get(group)
      if(!tally)groups.set(group,tally=new Map())
      // Two tags in the same family must count one OSM object only.
      tally.set(row.id,row.status)
    }
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([type,tally])=>{
    const result={type,total:tally.size}
    for(const status of tally.values())result[status]=(result[status]??0)+1
    return result
  })
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,input,output]=process.argv
  if(!input)throw Error('Usage: node qa/coverageOsm.mjs <inventory.json> [report.json]')
  const rows=compare(JSON.parse(readFileSync(input,'utf8')),await runtime())
  const totals=summarize(rows)
  if(output)writeFileSync(output,JSON.stringify({totals,rows}))
  console.log(rows.length+' source objects')
  console.table(totals.filter(r=>!r.type.includes('/')))
}
