// One in-memory bundle keeps World and the renderer on the same WeakMap keys.
// Fail closed when a generator changes instead of recording a false zero.
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {inlineWorker} from '../../../inlineWorker.mjs'
import {applyFloorGuesses} from '../../../src/floorGuess.ts'

const openings=process.argv.includes('--openings')
const outlines=process.argv.includes('--outlines')
const read=path=>readFileSync(path,'utf8')
const ids=JSON.parse(read(0))
const selected=new Set(ids)
if(!ids.length||ids.length!==selected.size||ids.some(id=>!Number.isSafeInteger(id)||id<=0)){
  throw Error('Expected unique positive numeric way IDs on stdin')
}

const hooks=new Map([
  ['buildings.ts',[/^    facadeWalls\(\{/gm,'    globalThis.rec.shared=true;facadeWalls({']],
  ['facadeWalls.ts',[/else entry\(f,entryX,ground,1\.6,idx,form,faces\)/g,
    'else {globalThis.rec.sides.push([f.u,f.v,f.x+f.u*entryX,f.z+f.v*entryX]);entry(f,entryX,ground,1.6,idx,form,faces)}']],
  ['balcony.ts',[/^  const enclosed=finish.*$/gm,'$&\n globalThis.rec.balcony_sites.push([f.u,f.v,f.x+x*f.u,f.z+x*f.v,y,enclosed]);globalThis.rec.bal++;if(finish)globalThis.rec.finish++;']],
  ['porchRoof.ts',[/^export function porchRoof.*\{$/gm,'$&\n globalThis.rec.forms.push(form);']]
])
const measured=new Set()
const plugin={name:'measure',setup(bundle){
  bundle.onLoad({filter:/\/(buildings|balcony|facadeWalls|porchRoof)\.ts$/},({path})=>{
    const file=path.split('/').at(-1)
    const [pattern,replace]=hooks.get(file)
    let source=read(path)
    if(openings&&file==='facadeWalls.ts'){
      const call='        opening(f,x,sill,width,wh,windowSeed,'
      if(source.split(call).length!==2) throw Error('Review changed opening hook')
      const measure='globalThis.rec.opening_sites.push([edge,j+1,f.x+x*f.u,f.z+x*f.v,sill,width,wh]);'
      source=source.replace(call,measure+'\n'+call)
    }
    if(source.match(pattern)?.length!==1) throw Error('Review changed measurement hook in '+file)
    measured.add(file)
    return {contents:source.replace(pattern,replace),loader:'ts'}
  })
}}
const source=[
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
const {sectionModule,World,buildBuildings,buildingStyle,buildingHooks,shopfronts}=await import(
  'data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64')
)
const city=JSON.parse(read('data/city.json'))
applyFloorGuesses(city.buildings)
city.details=JSON.parse(read('data/details.json'))
const w=new World(city),out=new Map()
for(const b of w.city.buildings){
  if(!selected.has(b.id)) continue
  if(outlines){out.set(b.id,b);continue}
  if(out.has(b.id)) throw Error('Ambiguous building parts for '+b.id)
  const style=buildingStyle(b)
  const rec=globalThis.rec={
    id:b.id,p:b.p,n:style.levels,module:sectionModule(style.levels),type:style.type,num:b.number,mat:b.material,
    ...(openings?{opening_sites:[]}:{}),
    specific:!!(style.profile||style.heritage||style.survey||buildingHooks.has(b.id)),
    shop:!!shopfronts.get(b)?.size,mapped:b.entrances?.length||0,
    plan:(w.doors.get(b)||[]).map(x=>x.source),sides:[],forms:[],balcony_sites:[],bal:0,finish:0,shared:false
  }
  const mesh=buildBuildings([b],w.height,0,w.doors,[],(x,z,r)=>w.wall(x,z,r),(x,z)=>w.wet(x,z))
  mesh.traverse(m=>m.geometry?.dispose())
  if(rec.sides.flat().some(v=>!Number.isFinite(v))) throw Error('Invalid entry coordinates for '+b.id)
  if(openings&&rec.opening_sites.some(row=>!row.every(Number.isFinite))){
    throw Error('Invalid opening measurement for '+b.id)
  }
  out.set(b.id,{...rec,entries:rec.sides.length})
}
const missing=ids.filter(id=>!out.has(id))
if(missing.length) throw Error('Missing ways '+missing.join(', '))
console.log(JSON.stringify(outlines
  ?w.city.buildings.map(({id,p})=>({id,p}))
  :ids.map(id=>out.get(id))))
