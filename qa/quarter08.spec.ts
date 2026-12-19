import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,distance} from '../src/geography.ts'
import {institutions} from '../src/institutionPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the pre-clinic scene keeps the historic volume and suppresses the 2025 entrance',()=>{
  const source=city.buildings.find(b=>b.id===529064384)!
  const period=world.city.buildings.find(b=>b.id===source.id)!
  assert.deepEqual(period.p,source.p)
  assert.equal(period.levels,source.levels)
  assert.deepEqual(source.entrances,[[-682.14,-896.17]])
  assert.ok(!period.entrances?.length)
  assert.ok(!period.name&&!period.amenity&&!institutions.has(period))
  assert.ok(!world.approaches.some(a=>a.buildingId===source.id))
})

test('the porch seen at Fanatska 21 joins the courtyard on three walkable steps',()=>{
  const b=world.city.buildings.find(b=>b.id===163557389)!
  assert.equal(b.material,'brick')
  const porch=world.approaches.find(a=>a.buildingId===b.id)
  assert.equal(porch?.steps?.count,3)
  assert.ok(porch)
  const at=(d:number):Point=>[porch.x-porch.v*d,porch.z+porch.u*d]
  const door=world.doors.get(b)?.find(d=>distance(d.p,[porch.x,porch.z])<.02)
  assert.ok(door?.to)
  assert.ok(!world.wall(...at(1.3),.4)&&world.wall(...at(1.3),.88))
  for(let d=.68;d<3;d+=.08)
    assert.ok(Math.abs(world.ground(...at(d))-world.ground(...at(d+.08)))<.20,`continuous flight at ${d}`)
})

test('the fitted six footway runs avoid all buildings and stop at the shared service network',()=>{
  const paths=world.city.roads.filter(r=>r.id<=-80500&&r.id>=-80505)
  assert.equal(paths.length,6)
  for(const {p,id} of paths){
    for(let i=1;i<p.length;i++)for(let j=0;j<=20;j++){
      const t=j/20,a=p[i-1],b=p[i]
      assert.ok(!world.wall(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),.4),`clear walk ${id}/${i}/${j}`)
    }
  }
  for(const id of [529064377,529064378,529064382,529064385,113812697]){
    assert.deepEqual(world.city.roads.find(r=>r.id===id),city.roads.find(r=>r.id===id))
  }
})

test('the later clinic perimeter is absent from the period scene and its gates leave the approach open',()=>{
  const details:NonNullable<City['details']>=JSON.parse(readFileSync('data/details.json','utf8'))
  const source=details.filter(d=>d.id.startsWith('osm/w1367383863#')||
    d.id==='osm/n12663216155'||d.id==='osm/n12663216157')
  assert.equal(source.length,5)
  const period=new World({...city,details})
  for(const {id} of source)assert.ok(!period.city.details?.some(d=>d.id===id),id)
  for(const id of [529064377,529064385]){
    const route=city.roads.find(r=>r.id===id)!
    for(let i=1;i<route.p.length;i++)for(let j=0;j<=12;j++){
      const [x,z]=route.p[i-1],[u,v]=route.p[i]
      assert.ok(!period.wall(x+(u-x)*j/12,z+(v-z)*j/12,.72),`clear drive ${id}/${i}/${j}`)
    }
  }
})

test('the corner railing has continuous collision and leaves an open route alongside',()=>{
  const rail=world.city.details?.find(d=>d.id==='fanatska21/corner-rail')
  assert.ok(rail)
  assert.equal(rail.fenceType,'railing')
  const [[x,z],[u,v]]=rail.p,length=distance([x,z],[u,v])
  const dx=(u-x)/length,dz=(v-z)/length
  for(let i=0;i<=12;i++){
    const a=x+dx*length*i/12,b=z+dz*length*i/12
    assert.ok(world.wall(a,b,.12))
    assert.ok(!world.wall(a-dz*1.25,b+dx*1.25,.35))
  }
})
