import test from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import city from '../data/city.json' with {type:'json'}

test('the terracotta stacks project above shop level on alternating axes of the surveyed front',async()=>{
  const {batches,buildingHooks,windowCount}=await importSource(`
    export {batches} from './src/masonry.ts'
    export {windowCount} from './src/buildingStyle.ts'
    export {buildingHooks} from './src/places/registry.ts'`)
  const house=city.buildings.find(b=>b.id===279454652)!
  const [x,z]=house.p[0],width=Math.hypot(house.p[7][0]-x,house.p[7][1]-z)
  const n=windowCount(house.type,5,width)
  for(const near of [false,true]){
    const b=batches(),hooks=buildingHooks.get(house.id)
    const building={...house,p:house.p.map((p,i)=>i===0?[0,0]:i===7?[width,0]:p)}
    assert.equal(hooks.facade({building,b,y:0,top:17.01,lod:near?0:2}),false)
    for(let i=0;i<n;i++){
      assert.equal(hooks.upperBay(7,i),i%2===1)
      assert.equal(hooks.upperBay(6,i),false)
    }
    const v=b.plain.positions,axes=new Set()
    for(let i=0;i<v.length;i+=3)if(v[i+2]>.6){
      assert.ok(v[i+1]>=3.27)
      axes.add(Math.floor(v[i]*n/width))
    }
    assert.deepEqual([...axes].sort((a,b)=>a-b),Array.from({length:Math.floor(n/2)},(_,i)=>2*i+1))
  }
})
