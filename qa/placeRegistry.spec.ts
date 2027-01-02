import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync,readdirSync} from 'node:fs'

// Place code lives in src/places/<name>.ts and reaches the engine only
// through one of two registries. See adr/0001-place-registry.md.

// Two lists: building renderers in src/places, entrance data in
// src/places/entrances. Each holds every file of its folder once, sorted.
const towns=['dnipro','kharkiv','kherson','mariupol','mykolaiv'].map(t=>'src/places/towns/'+t)
for(const dir of ['src/places','src/places/entrances',...towns,...towns.map(t=>t+'/scenery')]){
  test(`${dir}/index.ts lists every place file once, sorted`,()=>{
    const source=readFileSync(`${dir}/index.ts`,'utf8')
    const kind=dir.endsWith('/scenery')?'scene':'place'
    const lines=source.split('\n').filter(l=>l.startsWith('export')&&l!=='export {}')
    const names=lines.map(l=>/^export \{(place|scene) as (\w+)\} from '\.\/(\w+)\.ts'$/.exec(l))
    names.forEach((m,i)=>assert.ok(m&&m[1]===kind&&m[2]===m[3],`${dir} index line ${i+1} must read: export {${kind} as <name>} from './<name>.ts'`))
    const listed=names.map(m=>m![2])
    assert.deepEqual(listed,[...listed].sort(),`keep ${dir}/index.ts sorted so parallel additions merge cleanly`)
    const files=readdirSync(dir).filter(f=>f.endsWith('.ts')&&!['index.ts','registry.ts','place.ts'].includes(f)).map(f=>f.slice(0,-3)).sort()
    assert.deepEqual(listed,files,`every ${dir} file is exported from its index.ts`)
  })
}

// Engine modules use TypeScript-only syntax, so bundle like aristokrat.spec.
async function load(source:string){
  const result=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
}

test('place names are unique and no engine stair shadows a place stair',async()=>{
  const {names,shadowed}=await load(`import * as buildings from './src/places/index.ts'
    import * as entrances from './src/places/entrances/index.ts'
    import {placeStairs} from './src/places/entrances/registry.ts'
    import {stairs} from './src/entrances.ts'
    export const names=[buildings,entrances].map(index=>Object.values(index).map(p=>p.name))
    export const shadowed=[...placeStairs.keys()].filter(id=>Map.prototype.has.call(stairs,id))`)
  for(const list of names)assert.equal(new Set(list).size,list.length,'duplicate place.name')
  assert.deepEqual(shadowed,[],'a stair registered by a place is also listed in entrances.ts')
})

// qa/gapAudit.mjs loads geography -> entrances in plain node, which cannot
// strip masonry.ts. Entrance place files must never import a renderer.
test('entrance data never reaches masonry',async()=>{
  const result=await build({entryPoints:['src/geography.ts'],bundle:true,write:false,metafile:true,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'},logLevel:'silent'})
  const reached=Object.keys(result.metafile.inputs)
  assert.ok(!reached.includes('src/masonry.ts'),'src/geography.ts reaches src/masonry.ts. Keep renderers out of src/places/entrances')
})

// Geometry tests can load entrance plans before the engine. Exercise both
// orders in fresh processes so cached modules cannot hide initialization cycles.
test('engine modules load first without an import-cycle crash',async()=>{
  for(const entry of ['./src/entrances.ts','./src/buildings.ts','./src/places/entrances/index.ts']){
    const {ok}=await load(`import * as m from '${entry}'
      export const ok=Object.keys(m).length`)
    assert.ok(ok>0,entry)
  }
})

// The interface and the startup grow with every feature. New ones get their own
// module; lower the number whenever a part moves out.
test('control.ts and main.ts only shrink',()=>{
  for(const [file,max] of [['src/control.ts',2317],['src/main.ts',1483]] as const){
    const lines=readFileSync(file,'utf8').split('\n').length
    assert.ok(lines<=max,`${file}: ${lines} lines > ${max}. Put the feature in its own module and connect it here`)
  }
})

// Ceilings only go down. Add place code in src/places/, not here.
const ceilings:Record<string,{imports:number,ids:number,lines:number}>={
  'src/buildings.ts':{imports:60,ids:11,lines:500},
  'src/facadeWalls.ts':{imports:125,ids:56,lines:800},
  'src/entrances.ts':{imports:17,ids:44,lines:500},
  'src/street.ts':{imports:108,ids:5,lines:810},
}

test('engine files do not grow new place imports or id literals',()=>{
  for(const [file,max] of Object.entries(ceilings)){
    const source=readFileSync(file,'utf8')
    const imports=source.split('\n').filter(l=>/^import .* from '\.\//.test(l)).length
    const ids=(source.match(/\b[1-9]\d{5,}\b/g)??[]).length
    const lines=source.split('\n').length
    assert.ok(imports<=max.imports,`${file}: ${imports} relative imports > ${max.imports}. Move the place into src/places/`)
    assert.ok(ids<=max.ids,`${file}: ${ids} building id literals > ${max.ids}. Register the id from a place file`)
    assert.ok(lines<=max.lines,`${file}: ${lines} lines > ${max.lines}. Split by concept`)
  }
})

// A town's ids join the home registry in the town worker, where a clash would stop every street tile.
test('town landmarks claim no id twice and sit inside their own map',async()=>{
  const {ids}=await load(`import './src/places/towns/all.ts'
    import * as dnipro from './src/places/towns/dnipro/index.ts'
    import * as kharkiv from './src/places/towns/kharkiv/index.ts'
    import * as kherson from './src/places/towns/kherson/index.ts'
    import * as mariupol from './src/places/towns/mariupol/index.ts'
    import * as mykolaiv from './src/places/towns/mykolaiv/index.ts'
    export const ids=Object.entries({dnipro,kharkiv,kherson,mariupol,mykolaiv})
      .map(([town,index])=>[town,Object.values(index).flatMap(p=>[...p.buildings].map(([id])=>id))])`)
  for(const [town,claimed] of ids as [string,number[]][]){
    const mapped=new Set(JSON.parse(readFileSync(`data/towns/${town}.json`,'utf8')).buildings.map((b:{id:number})=>b.id))
    assert.deepEqual(claimed.filter(id=>!mapped.has(id)),[],`${town}: no such building on its map`)
  }
})
