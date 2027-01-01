// One in-memory bundle keeps World and the renderer on the same WeakMap keys.
// Fail closed when a generator changes instead of recording a false zero.
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../../../cityPayload.mjs'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {inlineWorker} from '../../../inlineWorker.mjs'
import {applyFloorGuesses} from '../../../src/floorGuess.ts'

import {renderContext,restoredCalls} from './context.mjs'
import {levelHook,measurement} from './levels.mjs'

import {replay,replayHook} from './replay.mjs'
const routes=process.argv.includes('--replay')
const context=process.argv.includes('--context')
const levels=process.argv.includes('--levels')
const frontages=process.argv.includes('--frontages')
const bays=process.argv.includes('--bays')
const fittings=process.argv.includes('--fittings')
const slabs=process.argv.includes('--slabs')
const openings=process.argv.includes('--openings')
const yards=process.argv.includes('--yards')
const outlines=process.argv.includes('--outlines')
const read=path=>readFileSync(path,'utf8')
const ids=JSON.parse(read(0))
const selected=new Set(ids)
if(!ids.length||ids.length!==selected.size||ids.some(id=>!Number.isSafeInteger(id)||id<=0)){
  throw Error('Expected unique positive numeric way IDs on stdin')
}

const hooks=new Map([
  ['buildings.ts',[/^    facadeWalls\(\{/gm,'    globalThis.rec.shared=true;facadeWalls({']],
  ['facadeWalls.ts',[/else entry\(f,entryX,ground,1\.6,idx,form,faces,extra\)/g,
    'else {globalThis.rec.sides.push([f.u,f.v,f.x+f.u*entryX,f.z+f.v*entryX]);entry(f,entryX,ground,1.6,idx,form,faces,extra)}']],
  ['balcony.ts',[/^  const enclosed=finish.*$/gm,'$&\n globalThis.rec.balcony_sites.push([f.u,f.v,f.x+x*f.u,f.z+x*f.v,y,enclosed]);globalThis.rec.bal++;if(finish)globalThis.rec.finish++;']],
  ['porchRoof.ts',[/^export function porchRoof.*\{$/gm,'$&\n globalThis.rec.forms.push(form);']]
])
// Generic facades call a separate renderer. Keep its indices independent of
// the apartment slab and finish counters used by the frozen inventory.
if(levels){
  globalThis.levelTrace=new WeakMap()
  hooks.set('buildingStyle.ts',levelHook)
}
if(fittings)hooks.set('fittings.ts',[
  /^export function balcony\(f:Face,x:number,y:number,width:number,seed:number,detail:boolean,enclosed:boolean,painted=false\)\{$/gm,
  '$&\n globalThis.rec.fitting_sites.push([f.u,f.v,f.x+x*f.u,f.z+x*f.v,y,width,enclosed]);'
])
if(openings)hooks.set('entryHardware.ts',[
  /^    f\.panel\(\(l\+r\)\/2,y\+\.157,r-l-\.016,1\.812,\.199,leaf,b\.steel,1\.42\)$/gm,
  '    if(l===hinge)globalThis.rec.leaves.push([f.x,f.z,f.u,f.v,x,y,y+.157,y+.157+1.812]);\n$&'
])
if(yards)hooks.set('yardPlan.ts',[/result\.push\(\{kind,x:px/g,'result.push({origin:door,kind,x:px'])
if(frontages){
  // Record renderer calls even for unsigned gap fill outside the shopfronts map.
  const trace=renderer=>'$&\n globalThis.rec.frontages.push({renderer:"'+renderer+'",x:f.x+f.u*front.center,z:f.z+f.v*front.center,width:front.width,unsigned:!!front.unsigned,named:!!front.name})'
  hooks.set('facades.ts',[
    /^export function storefront\(f:Face,front:Frontage,y:number,seed:number,clearance:number,near:boolean\)\{$/gm,
    trace('storefront')
  ])
  hooks.set('stalevariv.ts',[
    /^export function streetDisplay\(f:Face,front:Frontage,y:number,id:number,near:boolean\)\{$/gm,
    trace('streetDisplay')
  ])
}
if(routes)hooks.set('doorPlan.ts',replayHook)
const measured=new Set()
const plugin={name:'measure',setup(bundle){
  bundle.onLoad({filter:/\/(doorPlan|buildingStyle|buildings|balcony|fittings|facadeWalls|porchRoof|entryHardware|yardPlan|facades|stalevariv)\.ts$/},({path})=>{
    const file=path.split('/').at(-1)
    if(!hooks.has(file))return
    const [pattern,replace]=hooks.get(file)
    let source=read(path)
    if(slabs&&file==='balcony.ts'){
      const call='  f.box(x,y-.14,width,.148,depth+.045,depth+.06,0x958e83)'
      if(source.split(call).length!==2)throw Error('Review changed balcony slab hook')
      const measure='globalThis.rec.slabs.push({call:globalThis.rec.bal-1,u:f.u,v:f.v,x:f.x+x*f.u,z:f.z+x*f.v,y,width,depth:depth+.045});'
      source=source.replace(call,measure+'\n'+call)
    }
    if(openings&&file==='porchRoof.ts'){
      const call='  f.box(w/2,h,w-.24,.061,.207,.061,paint,true)'
      if(source.split(call).length!==2) throw Error('Review changed service pipe hook')
      const measure='globalThis.rec.service_runs.push([f.x,f.z,f.u,f.v,.12,w-.12,h,h+.061]);'
      source=source.replace(call,measure+'\n'+call)
    }
    if(bays&&file==='facadeWalls.ts'){
      const loop='    for(let i=0;i<(layout?.length??col);i++){'
      if(source.split(loop).length!==2)throw Error('Review changed facade slot loop')
      source=source.replace(loop,'    const auditRun=globalThis.rec.nextRun++\n'+loop)
      const line=/^      const hasBalcony=archiveRear\?.*streetRow\?balconyBay\(streetRow,i,col\):dense\?i%3===1:i%4===1\)&&!door$/gm
      if(source.match(line)?.length!==1)throw Error('Review changed balcony selection rule')
      source=source.replace(line,`$&
      globalThis.rec.bays.push({
        wall_run:auditRun,shell_edge:edge,slot:i,slots:layout?.length??col,walk_bays:walkBays,dense,
        x:f.x+x*f.u,z:f.z+x*f.v,span:bay,door:!!door,stair:!!stair,
        ...(door?{entry_x:f.x+entryX*f.u,entry_z:f.z+entryX*f.v}:{}),
        rule:archiveRear?'archive':dovzhenkoRear?'dovzhenko':streetRow?'street':dense?'third':'fourth',
        selected:!!hasBalcony
      });`)
    }
    if(openings&&file==='facadeWalls.ts'){
      const call='        opening(f,windowX,sill,width,wh,windowSeed,'
      if(source.split(call).length!==2) throw Error('Review changed opening hook')
      const measure='globalThis.rec.opening_sites.push([edge,j+1,f.x+windowX*f.u,f.z+windowX*f.v,sill,width,wh]);'
      source=source.replace(call,measure+'\n'+call)
    }
    if(source.match(pattern)?.length!==1) throw Error('Review changed measurement hook in '+file)
    measured.add(file)
    return {contents:source.replace(pattern,replace),loader:'ts'}
  })
}}
const source=[
  yards?"export {entranceSeats} from './src/entranceSeats.ts'":'',
  yards?"export {streetFittings} from './src/streetFittings.ts'":'',
  yards?"export {yardPlan} from './src/yardPlan.ts'":'',
  routes?"export * as planner from './src/doorPlan.ts'":'',
  "export {sectionModule} from './src/doorPlan.ts'",
  "export {World} from './src/geography.ts'",
  "export {buildBuildings} from './src/buildings.ts'",
  "export {buildingStyle} from './src/buildingStyle.ts'",
  "export {buildingHooks} from './src/places/registry.ts'",
  "export {shopfronts} from './src/storefronts.ts'"
].join('\n')
const result=await build({
  stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},plugins:[inlineWorker,plugin],
  bundle:true,write:false,format:'esm',platform:'node',
  loader:Object.fromEntries(['png','webp','jpg','mp3','glb','hdr'].map(x=>['.'+x,'empty']))
})
if(measured.size!==hooks.size) throw Error('Missing generator module')
const {planner,entranceSeats,streetFittings,yardPlan,sectionModule,World,buildBuildings,buildingStyle,buildingHooks,shopfronts}=await import(
  'data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64')
)
// Furniture clearance depends on the production canopy, garden patches and hardscape.
const packed=process.argv.includes('--packed')
const city=packed?(await import('../../../qa/packedCity.ts')).packedCity():context||yards||slabs?JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()):JSON.parse(read('data/city.json'))
if(!packed&&!context&&!yards&&!slabs){
  applyFloorGuesses(city.buildings)
  city.details=JSON.parse(read('data/details.json'))
}
const w=new World(city),out=new Map()
function render(b){
  if(levels)globalThis.levelTrace.delete(b)
  const style=buildingStyle(b)
  const rec=globalThis.rec={
    id:b.id,p:b.p,n:style.levels,module:sectionModule(style.levels),type:style.type,num:b.number,mat:b.material,
    ...(levels?{level_inputs:measurement(b,style,globalThis.levelTrace)}:{}),
    ...(frontages?{frontages:[]}:{}),
    ...(bays?{bays:[],nextRun:0}:{}),
    ...(fittings?{fitting_sites:[]}:{}),
    ...(slabs?{slabs:[],contacts:[]}:{}),
    ...(openings?{opening_sites:[],service_runs:[],leaves:[]}:{}),
    specific:!!(style.profile||style.heritage||style.survey||buildingHooks.has(b.id)),
    shop:!!shopfronts.get(b)?.size,mapped:b.entrances?.length||0,
    plan:(w.doors.get(b)||[]).map(x=>x.source),sides:[],forms:[],balcony_sites:[],bal:0,finish:0,shared:false
  }
  const mesh=buildBuildings([b],w.height,0,w.doors,[],(x,z,r)=>w.wall(x,z,r),(x,z)=>w.wet(x,z))
  if(bays)delete rec.nextRun
  return {mesh,rec}
}
for(const b of w.city.buildings){
  if(!selected.has(b.id)) continue
  if(outlines){out.set(b.id,b);continue}
  if(out.has(b.id)) throw Error('Ambiguous building parts for '+b.id)
  const {mesh,rec}=render(b)
  mesh.traverse(m=>m.geometry?.dispose())
  if(rec.sides.flat().some(v=>!Number.isFinite(v))) throw Error('Invalid entry coordinates for '+b.id)
  if(bays&&rec.bays.some(({wall_run,shell_edge,slot,slots,walk_bays,dense,x,z,span,door,entry_x,entry_z})=>
    !Number.isInteger(walk_bays)||walk_bays<0||typeof dense!=='boolean'||
    !Number.isInteger(wall_run)||wall_run<0||![shell_edge,slot,slots,x,z,span].every(Number.isFinite)||span<=0||slot<0||slot>=slots||
    (door&&![entry_x,entry_z].every(Number.isFinite)))){
    throw Error('Invalid facade bay measurement for '+b.id)
  }
  if(frontages&&rec.frontages.some(({x,z,width})=>![x,z,width].every(Number.isFinite)||width<=0)){
    throw Error('Invalid shop frontage measurement for '+b.id)
  }
  if(fittings&&rec.fitting_sites.some(([u,v,x,z,y,width,enclosed])=>
    ![u,v,x,z,y,width].every(Number.isFinite)||width<=0||typeof enclosed!=='boolean')){
    throw Error('Invalid generic balcony measurement for '+b.id)
  }
  if(openings&&[...rec.opening_sites,...rec.service_runs,...rec.leaves].some(row=>!row.every(Number.isFinite))){
    throw Error('Invalid opening measurement for '+b.id)
  }
  out.set(b.id,{...rec,entries:rec.sides.length})
}
if(slabs&&!outlines){
  const {candidates,intersectSlab}=await import('./slabs.mjs')
  for(const [b,tests] of candidates(w.city.buildings,out.values())){
    const {mesh}=render(b)
    mesh.updateMatrixWorld(true)
    for(const {rec,site} of tests){
      const triangles=intersectSlab(mesh,site)
      if(triangles)rec.contacts.push({...site,neighbor:b.id,triangles})
    }
    mesh.traverse(m=>m.geometry?.dispose())
  }
}
if(yards&&!outlines){
  // Sample all cells touching the six-metre search square, including across seams.
  const benches=new Map()
  function sites(cell){
    if(!benches.has(cell)){
      const list=entranceSeats(w,cell).map(({building,p,door})=>({kind:'entrance',building,p,door}))
      for(const f of streetFittings(w,cell))if(f.kind==='seat')list.push({kind:'street',p:[f.x,f.z]})
      for(const o of cell.items)if(o.type==='bench')list.push({kind:'mapped',p:o.p})
      if(list.some(({p})=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error('Invalid bench')
      benches.set(cell,list)
    }
    return benches.get(cell)
  }
  function nearbySeats([x,z]){
    const cells=new Set()
    for(const dx of [-6,6])for(const dz of [-6,6])cells.add(w.near(x+dx,z+dz))
    return [...cells].flatMap(sites).filter(({p})=>Math.hypot(p[0]-x,p[1]-z)<=6)
  }
  for(const b of out.values())b.seats=b.sides.map(([,,x,z])=>nearbySeats([x,z]))
  // A walk may cross cells. Join by the original Door instance, never by nearest building.
  const walks=new Map()
  for(const [b,doors] of w.walkPlans){
    if(!selected.has(b.id))continue
    const list=out.get(b.id).walks=[]
    for(const door of doors){
      if(!door.to)continue
      if(walks.has(door))throw Error('Shared walk for '+b.id)
      const record={p:door.p,to:door.to,source:door.source,sites:[],endSeats:nearbySeats(door.to)}
      list.push(record)
      walks.set(door,record)
    }
    if(routes)out.get(b.id).replay=replay(planner,w,b,list,out.get(b.id).sides)
  }
  for(const b of out.values())b.walks??=[]
  for(const cell of w.cells.values()){
    if(!cell.walks.some(door=>walks.has(door)))continue
    for(const {origin,kind,x,z} of yardPlan(w,cell)){
      if(!origin||!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid yard site')
      walks.get(origin)?.sites.push({kind,x,z})
    }
  }
}
const missing=ids.filter(id=>!out.has(id))
if(missing.length) throw Error('Missing ways '+missing.join(', '))
const model=ids.map(id=>out.get(id))
if(outlines||process.argv.includes('--with-outlines')){
  const rings=w.city.buildings.map(({id,p})=>({id,p}))
  const snapshot=context?renderContext(w,city.scenery):undefined
  if(context)snapshot.restored=restoredCalls(w,selected,render)
  console.log(JSON.stringify(outlines?rings:{model,rings,context:snapshot}))
}else console.log(JSON.stringify(model))
