import {build} from 'esbuild'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, dirname, resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const output=process.argv[2]
if(!output) throw Error('Usage: node qa/facadeInventory.mjs OUTPUT.json')
const dir=await mkdtemp(join(tmpdir(),'zp-facades-'))
try {
  const source=`
import {readFileSync,writeFileSync} from 'node:fs'
import {World} from './src/geography.ts'
import {buildBuildings} from './src/buildings.ts'
import {buildingStyle} from './src/buildingStyle.ts'
import {Face} from './src/masonry.ts'
import {schools} from './src/schoolSites.ts'
import {profiles,delegated} from './src/profiles.ts'
const city=JSON.parse(readFileSync(process.argv[2],'utf8'))
const world=new World(city)
let current=[]
// Intercept the local primitives before packing loses building identity.
// Doors and shop panes can be present. The row pass requires repetition.
const pane=Face.prototype.pane
Face.prototype.pane=function(x,y,w,h,d,idx,col){
  if(w>=.35&&h>=.35&&w<=4&&h<=4){
    current.push([this.x+x*this.u-d*this.v,this.z+x*this.v+d*this.u,y,w,h,this.u,this.v])
  }
  return pane.call(this,x,y,w,h,d,idx,col)
}
const out=[]
for(const b of world.city.buildings){
  const style=buildingStyle(b), base=b.p.reduce((s,p)=>s+world.height(...p),0)/b.p.length
  current=[]
  if(b.p.length>=3){
    const group=buildBuildings([b],world.height,0,world.doors,[],(x,z,r)=>world.wall(x,z,r))
    group.traverse(o=>o.geometry?.dispose())
  }
  const seen=new Set()
  const windows=current.filter(w=>{
    w[2]-=base
    const key=w.map(n=>Math.round(n*100)).join(',')
    if(seen.has(key))return false
    seen.add(key);return true
  })
  // This is a conservative hint, not an exhaustive registry of custom geometry.
  const manual=profiles.has(b.id)||delegated.has(b.id)||!!b.party||!!b.roof
  const school=b.type==='school'||schools.has(b.id)
  const name=b.name??(schools.has(b.id)?'Школа №'+schools.get(b.id):undefined)
  out.push({id:b.id,p:b.p,type:b.type,number:b.number,name,school,levels:style.levels,rise:style.rise,manual,windows})
}
writeFileSync(process.argv[3],JSON.stringify(out))
`
  const bundle=join(dir,'worker.mjs')
  await build({stdin:{contents:source,resolveDir:root,sourcefile:'inventory-entry.js'},bundle:true,platform:'node',format:'esm',outfile:bundle,loader:{'.webp':'empty','.png':'empty','.jpg':'empty'},logLevel:'silent'})
  const {spawnSync}=await import('node:child_process')
  const run=spawnSync(process.execPath,[bundle,join(root,'data/city.json'),resolve(output)],{stdio:'inherit'})
  if(run.status!==0) throw Error(`Inventory worker failed: ${run.status ?? run.signal}`)
} finally { await rm(dir,{recursive:true,force:true}) }
