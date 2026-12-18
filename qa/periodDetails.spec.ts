import assert from 'node:assert/strict'
import {test} from 'node:test'
import {build} from 'esbuild'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {boulevardRoofs} from '../src/shevchenkoPlan.ts'
import {cafes,cafeKey} from '../src/cafes.ts'
import type {City} from '../src/types.ts'
import type {Batches} from '../src/masonry.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const bundle=await build({stdin:{contents:`
  export {hipRoof} from './src/hipRoof.ts'
  export {Face,batches} from './src/masonry.ts'
  export {World} from './src/geography.ts'
  export {shopfronts} from './src/storefronts.ts'
  export {buildBuildings} from './src/buildings.ts'`,resolveDir:process.cwd()},
  bundle:true,write:false,platform:'node',format:'esm',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {Face,batches,hipRoof,World,shopfronts,buildBuildings}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

test('every boulevard stack keeps its cap centre and height at skyline distance',()=>{
  for(const id of boulevardRoofs){
    const {p}=city.buildings.find(b=>b.id===id)!
    const ring=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()
    const caps=[0,1,2].map(lod=>{
      const mesh:Batches=batches()
      assert.ok(hipRoof(mesh,ring,10,id,0xff0000,lod))
      const xyz=mesh.plain.positions,top=Math.max(...xyz.filter((_,i)=>i%3===1))
      return xyz.flatMap((y,i)=>i%3===1&&y===top?[[xyz[i-1],y,xyz[i+1]].map(v=>Math.round(v*1000))]:[])
    })
    assert.deepEqual(caps[0],caps[1],String(id))
    assert.deepEqual(caps[0],caps[2],String(id))
  }
})

test('all dated café fascias survive bespoke building overrides at both shop distances',()=>{
  const world=new World(city)
  for(const venue of cafes.filter(c=>c.fascia)){
    const host=city.buildings.find(b=>[...shopfronts.get(b)?.values()??[]].flat().some(
      shop=>shop.source.node===cafeKey(venue)))
    assert.ok(host,venue.id)
    for(const lod of [0,1]){
      const words:string[]=[],original=Face.prototype.text
      try{
        Face.prototype.text=function(...args:unknown[]){
          if(args[6])words.push(String(args[0]))
          return original.apply(this,args)
        }
        buildBuildings([host],world.height,lod,world.doors)
      }finally{Face.prototype.text=original}
      assert.ok(words.includes(venue.name),venue.id+' lod '+lod)
      assert.equal(words.filter(w=>w==='cafe').length,venue.id==='teplo'?2:0)
    }
  }
})
