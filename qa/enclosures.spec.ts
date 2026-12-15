import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,isDrive,distance,nearest} from '../src/geography.ts'
import {enclosures} from '../src/enclosures.ts'
import {bins} from '../src/enclosure-data.ts'
import type {Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)

test('street furniture preserves driving and walking space along mapped paths',()=>{
  let count=0
  for(let i=-1;i<=0;i++)for(let j=-3;j<=0;j++){
    const cell=world.at(i,j)
    const blocks:Blocker[]=[]
    const group=enclosures(world,cell,0,blocks)
    if(blocks.length)assert.ok(group.children.length)
    for(const [x,z,r] of blocks){
      for(const e of cell.edges){
        const clearance=distance([x,z],nearest(x,z,e.a,e.b))-r
        if(clearance<(isDrive(e.r)?1.15:.45))assert.fail('Blocked road '+e.r.id+' at '+[x,z])
      }
      count++
    }
  }
  assert.ok(count>200)
})

test('foreground and mid-distance pages share bin positions and collision boundaries',()=>{
  for(const [,p] of bins){
    const cell=world.near(...p)
    const foreground:Blocker[]=[],middle:Blocker[]=[]
    enclosures(world,cell,0,foreground)
    enclosures(world,cell,1,middle)
    assert.deepEqual(foreground,middle)
    assert.ok(foreground.some(([x,z,r])=>distance(p,[x,z])<r))
  }
  assert.equal(enclosures(world,world.at(15,20),0,[]).children.length,0)
})
