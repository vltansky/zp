import {packedWorld} from './packedWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {frame,shelterPostWidth} from '../src/mapDetail.ts'
import {drawShelterRoof} from '../src/shelterRoof.ts'
import type {Batch} from '../src/street.ts'

// Independent period OSM survey. Five already-covered ways and the two
// uncovered footprints account for every near-stop match from 2012–2015.
const covered=new Map([
  [162782377,1747386746],
  [356369649,6876233785],
  [356369650,6876237585],
  [362238850,255004948],
  [362238851,255003710],
])
const gaps=new Map([
  [357792339,6876236185],
  [362148228,6876246187],
])
const {world}=packedWorld
const cells=[...world.cells.values()]
const details=cells.flatMap(c=>c.details)
const byId=new Map(details.map(d=>[d.id,d]))

test('every mapped period shelter has a single mesh owner and keeps its passenger approach',()=>{
  for(const [way,node] of covered){
    assert.equal(byId.get('stop/'+node)?.stop?.shelter,true,String(way))
    assert.equal(byId.has('osm/w'+way),false)
  }
  // The five west market bays and the six nursery shelters are roofs without a bus stop.
  const roofs=details.filter(d=>d.kind==='shelter_roof'&&!/^(serhiienka\/roof|preobrazhenskoho)\//.test(d.id))
  assert.deepEqual(roofs.map(d=>d.id).sort(),[...gaps.keys()].map(id=>'osm/w'+id).sort())
  for(const roof of roofs){
    const stop=byId.get('stop/'+gaps.get(Number(roof.id.slice(5))))
    assert.ok(stop)
    assert.equal(stop.stop?.shelter,false)
    assert.ok(roof.shelterRoof)
    assert.ok(!cells.some(c=>c.covers.includes(roof)))
    const {length,depth}=roof.shelterRoof
    const at=frame(roof)
    for(const u of [0,-length/2,length/2])assert.equal(world.wall(...at(u,0),.3),false,roof.id+' open sides')
    for(const u of [-length/2+.22,length/2-.22])for(const v of [-depth/2+.22,depth/2-.22]){
      const [x,z]=at(u,v)
      assert.ok(world.wall(x,z,.08),roof.id+' post')
      const {edge,d}=world.street(x,z,false,true)
      assert.ok(edge&&d>edge.r.w/2,roof.id+' roadside clearance')
    }
  }
})

test('both roof silhouettes and their four supports persist across all three LODs',()=>{
  for(const roof of details.filter(d=>d.shelterRoof)){
    assert.ok(roof.shelterRoof)
    const counts=[]
    for(const lod of [0,1,2]){
      const stamps:number[][]=[],blocks:number[][]=[]
      const batch={
        stamp:(_geometry:unknown,_material:unknown,...pose:number[])=>stamps.push(pose),
        block:(...pose:number[])=>blocks.push(pose),
        rod:()=>{},
        shadow:()=>{},
      } as unknown as Batch
      drawShelterRoof(batch,roof,roof.shelterRoof,world.height,lod)
      assert.equal(stamps.length,1)
      assert.equal(stamps[0][3],roof.shelterRoof.length)
      assert.equal(blocks.filter(b=>b[3]===shelterPostWidth&&b[4]>2).length,4)
      counts.push(blocks.length)
    }
    assert.ok(counts[0]>counts[1])
    assert.equal(counts[1],counts[2])
  }
})
