import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopfronts,walls} from '../src/storefronts.ts'
import {prospectBays} from '../src/prospectBays.ts'
import {shopRows} from '../src/shopRows.ts'
import type {Building} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const find=(id:number)=>world.city.buildings.find((b:Building)=>b.id===id)!

test('every surveyed row still has its wall and is mostly shop fronts',()=>{
  for(const {building,from,to,spans} of shopRows){
    const b=find(building),wall=walls(b).find(w=>w.a===b.p[from]&&w.end===b.p[to])
    assert.ok(wall,`${building}: the outline changed, measure the row again`)
    const fronts=[...shopfronts.get(b)?.get(wall.a)??[],...prospectBays.get(b)?.get(wall.a)??[]]
    for(const [start,stop] of spans){
      assert.ok(start>=0&&stop<=wall.length&&start<stop,`${building} ${start}-${stop} of ${wall.length}`)
      const covered=fronts.reduce((sum,f)=>sum+Math.max(0,Math.min(stop,f.center+f.width/2)-Math.max(start,f.center-f.width/2)),0)
      assert.ok(covered/(stop-start)>.75,`${building}: ${(covered/(stop-start)).toFixed(2)} of ${start}-${stop}`)
    }
  }
})
test('flats between and beside the spans keep their windows',()=>{
  for(const {building,from,spans} of shopRows){
    const b=find(building)
    for(const bay of prospectBays.get(b)?.get(b.p[from])??[])
      assert.ok(spans.some(([start,stop])=>bay.center-bay.width/2>start-.1&&bay.center+bay.width/2<stop+.1),`${building} bay at ${bay.center}`)
  }
})
test('blocks seen without a row get none',()=>{
  for(const id of [137939400,164033452,87175754,90815175,163559992,60908549,162939759])assert.ok(!prospectBays.has(find(id)),String(id))
})
