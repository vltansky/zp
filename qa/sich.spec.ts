import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {churchVolumes, peakHeight} from '../src/sich.ts'
import {towerRoof} from '../src/sichGates.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {inside} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
test('three log chambers follow the mapped church and the central cross reaches 22 metres',()=>{
  assert.equal(churchVolumes.length,3)
  const ring=city.buildings.find(b=>b.id===426011451)!.p
  const [left,right,main]=churchVolumes
  for(const {x,z,r} of churchVolumes){
    assert.ok(inside(x,z,ring))
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4
      assert.ok(inside(x+r*.85*Math.sin(angle),z+r*.85*Math.cos(angle),ring))
    }
  }
  assert.ok(left.x<main.x && main.x<right.x)
  assert.equal(peakHeight(main),22)
  assert.equal(peakHeight(left),peakHeight(right))
  assert.ok(peakHeight(left)<19)
})

test('the stockade stops a walker without sealing the mapped gate approaches',()=>{
  const blocked=buildLandmarkObstacles(city)
  const wall=city.areas.find(a=>a.type==='palisade')!
  const [a,b]=[wall.p[7],wall.p[8]]
  assert.ok(blocked((a[0]+b[0])/2,(a[1]+b[1])/2,.3),'solid wall')
  const towerRoads=city.roads.filter(r=>r.id===763037597||r.id===763037599)
  assert.equal(towerRoads.length,2)
  for(const {p:[a,b]} of towerRoads)for(let t=0;t<=1;t+=.1){
    assert.equal(blocked(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.3),false,'tower passage')
  }
  for(const [x,z] of [[-2609.23,-748.29],[-2710.36,-874.68],[-2668.04,-862.18]])
    assert.equal(blocked(x,z,.3),false,'open gate')
  assert.equal(blocked(-2692.32,-892.18,.3),true,'closed northern gate')
})

test('the three Sich watch roofs have lapped courses, outward normals and a narrow ridge',()=>{
  towerRoof.computeBoundingBox()
  const {min,max}=towerRoof.boundingBox!
  assert.equal(min.y,0)
  assert.equal(max.y,1)
  assert.ok(max.x>=.5&&max.x<.56)
  const {position,normal,uv}=towerRoof.attributes
  const rows=new Set<number>()
  let overhang=0
  for(let i=0;i<position.count;i++){
    assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)))
    const x=position.getX(i),z=position.getZ(i),v=position.getY(i)
    rows.add(v)
    if(v===1)assert.ok(Math.max(Math.abs(x),Math.abs(z))<.05)
    if(normal.getY(i)<0){
      assert.ok(normal.getY(i)<-.99)
      overhang++
    }else assert.ok(x*normal.getX(i)+z*normal.getZ(i)>0)
  }
  assert.equal(rows.size,17)
  assert.equal(overhang,4*15*6)
})
