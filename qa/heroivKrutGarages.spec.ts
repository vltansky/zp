import assert from 'node:assert/strict'
import {test} from 'node:test'
import {garageFronts} from '../src/garageFronts.ts'
import {clockwise} from '../src/storefronts.ts'
import {addMetalYards16sw} from '../src/metalYards16sw.ts'
import {buildBuildings,player,world} from './passageGeometry.mjs'
import type {Building,City,Point} from '../src/types.ts'
import type {Mesh} from 'three'

const city:City=world.city
const fronts=(b:Building)=>garageFronts(clockwise(b.p),(x,z,r)=>world.wall(x,z,r))

test('garage rows added after import also have accessible fronts',()=>{
  const rows=city.buildings.filter(b=>b.type==='garages'||b.type==='garage')
  assert.deepEqual(rows.filter(b=>!fronts(b).size).map(b=>b.id),[])
})

test('the Krut garage row faces the lane and both wings stay solid at the cell seam',()=>{
  const rows=city.buildings.filter(b=>b.type==='garages'&&b.p.some(([x,z])=>Math.hypot(x-6,z+278)<12))
  assert.equal(rows.length,1)
  const [row]=rows
  assert.deepEqual([...fronts(row)],[2])
  assert.equal(addMetalYards16sw(city).buildings.length,city.buildings.length)
  for(const p of [[-1,-274],[6,-271],[11,-285]] as Point[]){
    assert.ok(world.wall(...p,.28),String(p))
    assert.ok(!player.free(...p,false))
  }
  const [a,b]=city.roads.find(r=>r.id===516076218)!.p
  const yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
  for(let i=0;i<=100;i++){
    const x=a[0]+(b[0]-a[0])*i/100,z=a[1]+(b[1]-a[1])*i/100
    assert.ok(player.free(x,z,true,yaw),String([x,z]))
  }
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([row],world.height,lod,world.doors)
    const points=(group.children as Mesh[]).flatMap(m=>Array.from(m.geometry.attributes.position.array))
    assert.ok(points.every(Number.isFinite))
    const x=points.filter((_,i)=>i%3===0)
    assert.ok(Math.min(...x)<-2.5&&Math.max(...x)>15,`both wings at LOD ${lod}`)
  }
})
