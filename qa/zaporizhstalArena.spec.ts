import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {importSource} from './mount.mjs'

test('arena-scale unclassified rectangles keep separate identities and solid edges',async()=>{
  const city=JSON.parse(readFileSync('data/city.json','utf8'))
  const candidates=city.buildings.filter(({type,levels,p})=>{
    if(type!=='yes'||levels||p.length!==4)return false
    const edges=p.map(([x,z],i)=>Math.hypot(x-p[(i+1)%4][0],z-p[(i+1)%4][1]))
    return Math.min(...edges)>60&&Math.min(...edges)<80&&Math.max(...edges)>110&&Math.max(...edges)<150
  })
  assert.deepEqual(candidates.map(b=>b.id).sort(),[114432043,354814504,378321480,379450628])
  const world=new World(city)
  const {place,batches}=await importSource(`
    export {place} from './src/places/zaporizhstalArena.ts'
    export {batches} from './src/masonry.ts'`)
  const hooks=new Map(place.buildings)
  assert.deepEqual([...hooks.keys()],[114432043])
  for(const building of candidates){
    const {p,id}=building
    for(const [i,[x,z]] of p.entries()){
      const [a,c]=p[(i+1)%4],len=Math.hypot(x-a,z-c)
      for(const t of [.1,.5,.9]){
        const u=x+(a-x)*t,v=z+(c-z)*t
        assert.ok(world.wall(u,v,.25))
        assert.ok(!world.wall(u+(c-z)/len,v-(a-x)/len,.25))
      }
    }
    if(!hooks.has(id))continue
    let triangles=Infinity
    for(const lod of [0,1,2]){
      const b=batches()
      assert.ok(hooks.get(id).shell({b,building,lod,y:0,bottom:-2,elevation:()=>0}))
      const roof=b.plain.positions.slice(0,24).filter((_,i)=>i%3===1)
      assert.deepEqual(roof,[14.4,9.8,9.8,14.4,9.8,14.4,14.4,9.8])
      assert.equal(b.glass.positions.length,0,'no residential atlas windows')
      assert.equal(b.sign.positions.length>0,lod<2)
      assert.ok(b.plain.indices.length/3<triangles)
      triangles=b.plain.indices.length/3
    }
  }
})
