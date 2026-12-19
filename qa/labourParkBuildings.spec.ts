import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {Building,City,Point} from '../src/types.ts'
// @ts-expect-error untyped QA helper
import {importSource} from './mount.mjs'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const {places,batches,cap,drawRossiya,rossiyaId,drawOlgaChapel,olgaChapelId}=await importSource(`
  export * as places from './src/places/index.ts'
  export {batches} from './src/masonry.ts'
  export {cap} from './src/roofline.ts'
  export {drawRossiya,rossiyaId} from './src/rossiya.ts'
  export {drawOlgaChapel,olgaChapelId} from './src/olgaChapel.ts'`)
const find=(id:number)=>world.city.buildings.find(b=>b.id===id)!
const centre=(p:Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
const hooked=new Set((Object.values(places) as any[]).flatMap(p=>[...(p.buildings??[])].filter(([,h])=>h.replace).map(([id])=>id)))

test('the restored restaurant shell and the chapel have their own renderers',()=>{
  // src/labourParkMemory.ts restores the shell the import drops. Without the
  // hook it would fall back to a generic hall.
  assert.ok(hooked.has(rossiyaId)&&hooked.has(olgaChapelId))
  assert.equal(find(rossiyaId).name,undefined)
  assert.equal(find(olgaChapelId).type,'church')
})

test('the restaurant tiers sit inside the outline whatever vertex it starts from',()=>{
  const shell=find(rossiyaId) as Building
  const tops=(p:Point[])=>{
    const b=batches()
    assert.equal(drawRossiya({...shell,p},b,()=>0,2,cap),true)
    return Object.values(b).reduce((n:number,x:any)=>n+(x?.positions?.length??0),0)
  }
  const base=tops(shell.p)
  for(const p of [shell.p.slice().reverse(),[...shell.p.slice(3),...shell.p.slice(0,3)]])assert.equal(tops(p),base)
  const xs=shell.p.map(q=>q[0]),zs=shell.p.map(q=>q[1])
  const b=batches()
  drawRossiya(shell,b,()=>0,2,cap)
  const pos=(Object.values(b) as any[]).flatMap(x=>x?.positions?[...x.positions]:[])
  for(let i=0;i<pos.length;i+=3){
    assert.ok(pos[i]>Math.min(...xs)-2&&pos[i]<Math.max(...xs)+2,`x ${pos[i]}`)
    assert.ok(pos[i+2]>Math.min(...zs)-2&&pos[i+2]<Math.max(...zs)+2,`z ${pos[i+2]}`)
  }
})

test('the restaurant and the chapel block the player and leave the park walks open',()=>{
  for(const id of [rossiyaId,olgaChapelId])assert.ok(world.wall(...centre(find(id).p),.3),String(id))
  // East lawn and the path north of the chapel.
  assert.ok(!world.wall(487,268,.3))
  assert.ok(!world.wall(627,80,.3))
})

test('both renderers draw at every level of detail and shed detail with distance',()=>{
  const grade=()=>0
  for(const id of [rossiyaId,olgaChapelId]){
    const draw=id===rossiyaId?drawRossiya:drawOlgaChapel
    const counts=([0,1,2] as const).map(lod=>{
      const b=batches()
      assert.equal(draw(find(id) as Building,b,grade,lod,cap),true)
      return Object.values(b).reduce((n:number,x:any)=>n+(x?.positions?.length??0),0)/3
    })
    assert.ok(counts[2]>0&&counts[0]>=counts[1]&&counts[1]>counts[2],`${id} ${counts}`)
  }
})
