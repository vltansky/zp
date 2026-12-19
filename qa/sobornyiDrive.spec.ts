import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City,Point} from '../src/types.ts'
import {distance,nearest} from '../src/geography.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('the Sobornyi tower drive fits between the walls at full width, retaining both junctions',()=>{
  const road=city.roads.find(r=>r.id===379542220)!
  const wall=city.buildings.find(b=>b.id===163559970)!.p
  for(const [node,id] of [[0,113812715],[-1,379542221],[-1,379542222]] as const){
    const join=road.p.at(node)!
    assert.ok(city.roads.find(r=>r.id===id)?.p.some(p=>distance(join,p)<.01))
  }
  let gap=Infinity
  for(let i=1;i<road.p.length;i++){
    const a=road.p[i-1],b=road.p[i],n=Math.ceil(distance(a,b)*10)
    for(let k=0;k<=n;k++){
      const p:Point=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]
      for(let j=0;j<wall.length;j++)gap=Math.min(gap,distance(p,nearest(...p,wall[j],wall[(j+1)%wall.length])))
    }
  }
  assert.ok(gap>=road.w/2+.15,'distance to the wall '+gap)
})
