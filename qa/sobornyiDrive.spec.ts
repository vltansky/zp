import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City,Point} from '../src/types.ts'
import {distance,nearest} from '../src/geography.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

// Separate records for the two ends of the same lane catch corrections
// that clear one corner by cutting through a neighbour's porch.
const lanes=[
  {address:'175',road:379542220,walls:[163559970],joins:[[0,113812715],[-1,379542221],[-1,379542222]]},
  {address:'148-А',road:206321485,walls:[60905819,60905940,60905842,164165399],
    joins:[[0,300607406],[1,362148233],[2,520223950],[3,300623079],[4,300623073],[-1,163009349],[-1,501963637]]}
] as const

for(const lane of lanes){
  const road=city.roads.find(r=>r.id===lane.road)!
  test('Sobornyi '+lane.address+' retains the mapped connections to adjacent lanes',()=>{
    for(const [node,id] of lane.joins){
      const join=road.p.at(node)!
      assert.ok(city.roads.find(r=>r.id===id)?.p.some(p=>distance(join,p)<.01),String(id))
    }
  })
  for(const id of lane.walls)test('the full width of lane '+road.id+' clears building '+id,()=>{
    const wall=city.buildings.find(b=>b.id===id)!.p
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
}
