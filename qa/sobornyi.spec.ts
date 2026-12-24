import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {retailWall,units,avenuePaving} from '../src/sobornyiPlan.ts'
import {World} from '../src/geography.ts'
import {pavedFronts,shopfronts,walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the retail row at 156 face the avenue, clear of the side wing',()=>{
  const b=world.near(2550,1492).walls.find(b=>b.id===112577443)!
  const front=walls(b).find(w=>w.length>100&&w.end[0]>w.a[0])!
  const shops=shopfronts.get(b)?.get(front.a)??[]
  // Подорожник is a pharmacy mapped in 2025: a later tenant on an unsigned, paved front.
  // The other names are read on the August 2016 panorama.
  assert.deepEqual(shops.map(s=>s.name).sort(),['Arber','Eva','Модниця','Стильний одяг','Цитрус'])
  assert.ok(pavedFronts(b)?.get(front.a)?.some(f=>!f.name))
  for(const s of shops){
    const t=s.center/front.length
    const x=front.a[0]+t*(front.end[0]-front.a[0]),z=front.a[1]+t*(front.end[1]-front.a[1])
    assert.ok(world.wall(x,z,.35))
    assert.ok(!world.wall(x-1.3,z+1.55,.35))
  }
})

test('all five shop runs and the restaurant approach use the outward winding',()=>{
  let count=0
  for(const b of world.city.buildings){
    for(const {a,end,length} of walls(b)){
      if(!retailWall(b,a,end))continue
      count++
      const row=units(b.id,length,shopfronts.get(b)?.get(a)??[])
      let right=0
      for(const {x,w} of row){
        assert.ok(w>1.4&&x-w/2>=right-.001&&x+w/2<=length+.001)
        right=x+w/2
      }
      assert.ok(avenuePaving.some(([x,z,w,d,angle])=>Math.abs(w-length)<.01&&
        Math.hypot(x+d*Math.sin(angle)/2-(a[0]+end[0])/2,z-d*Math.cos(angle)/2-(a[1]+end[1])/2)<.01))
    }
  }
  assert.equal(count,5)
})

test('all distances keep the rounded tower, the roof and the street signs',async()=>{
  const {build}=await import('esbuild')
  const result=await build({entryPoints:['src/ecoTower.ts'],write:false,bundle:true,format:'esm',platform:'node',loader:{'.png':'empty','.jpg':'empty','.webp':'empty'}})
  const {ecoTower}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  const b=world.city.buildings.find(b=>b.id===179269646)!
  const ring=walls(b).map(w=>w.a)
  let last=Infinity
  for(const lod of [0,1,2]){
    let vertices=0,signs=0,peak=0
    const batch={vertex(...v:number[]){assert.ok(v.every(Number.isFinite));vertices++;peak=Math.max(peak,v[1])},quad(){},porches:[]}
    const sign={...batch,vertex(...v:number[]){batch.vertex(...v);signs++}}
    const caps:number[]=[]
    ecoTower({plain:batch,glass:batch,sign},ring,86,83,lod,world.height,shopfronts.get(b),
      (_:unknown,outline:number[][])=>caps.push(outline.length))
    assert.deepEqual(caps,[5,11])
    assert.ok(Math.abs(peak-154.38)<.01)
    assert.ok(vertices<last&&signs>=4*15)
    last=vertices
  }
})
