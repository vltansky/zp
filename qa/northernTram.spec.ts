import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {nearest,distance} from '../src/geography.ts'
import {withNorthernTram} from '../src/places/scenery/northernTramPlan.ts'

const {world}=packedWorld
const roofs=[
  [-34147493,4475,-2662,-1],
  [-17471539,3725,-2502,-1],
  [-792238497,2860,-2601,1],
  [-753216225,3328,-2563,1],
]
test('one small street-facing building per missing roof on the northern line',()=>{
  assert.equal(withNorthernTram(world.city),world.city)
  for(const [id,x,z,direction] of roofs){
    const matches=world.city.buildings.filter(b=>b.id===id)
    assert.equal(matches.length,1,String(id))
    const [{p,levels}]=matches
    assert.equal(levels,1)
    assert.ok(world.wall(x,z,.26))
    const front=(p[0][1]+p[1][1])/2
    assert.ok(direction*(front-z)>1)
    assert.ok(!world.wall((p[0][0]+p[1][0])/2,front+direction,.28))
    for(const {a,b,r} of world.near(x,z).edges){
      for(const [u,v] of p){
        assert.ok(distance([u,v],nearest(u,v,a,b))>r.w/2+1,[id,r.id].toString())
      }
    }
  }
})
test('the two forecourts have flanking metal sheets and a clear approach',()=>{
  const fences=world.city.details!.filter(r=>String(r.id).startsWith('northern-tram/'))
  assert.equal(fences.length,4)
  for(const {p} of fences){
    const [[x,z],[u,v]]=p
    assert.ok(world.wall((x+u)/2,(z+v)/2,.26))
  }
  for(const [id] of roofs.slice(0,2)){
    const {p:[a,b]}=world.city.buildings.find(b=>b.id===id)!
    const w=distance(a,b)
    for(let d=1;d<=10;d+=.5){
      const x=(a[0]+b[0])/2-(a[1]-b[1])/w*d,z=(a[1]+b[1])/2+(a[0]-b[0])/w*d
      assert.ok(!world.wall(x,z,.29),[id,x,z].toString())
    }
  }
})
