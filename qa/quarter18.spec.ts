import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,inArea} from '../src/geography.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const buildings=[47497952,47497954,47497960,1486400478,47497957,47497955,47497962,47497964]
const drives=[516076215,516076216,117691340,117691341,516076214,763046198,763046199]

test('eight fitted walks and the open apron stay clear of all courtyard walls',()=>{
  const paths=world.city.roads.filter(r=>r.id<=-180600&&r.id>=-180607)
  assert.equal(paths.length,8)
  for(const {p,id,w,type} of paths){
    assert.equal(type,'footway')
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[u,v]=p[i],span=Math.hypot(u-x,v-z)
      const count=Math.ceil(span*4)
      for(let j=0;j<=count;j++)for(const offset of [-w/3,0,w/3]){
        const t=j/count
        assert.ok(!world.wall(x+t*(u-x)-(v-z)*offset/span,z+t*(v-z)+(u-x)*offset/span,.4),
          `clear walk ${id}/${i}/${j}/${offset}`)
      }
    }
  }
  const apron=world.city.areas.find(a=>a.id===-180610)!
  assert.ok(apron)
  assert.equal(apron.use,'footway')
  for(let x=868;x<=891;x++)for(let z=-22;z<=12;z++){
    if(inArea(x,z,apron))assert.ok(!world.wall(x,z,.4),`clear apron ${x},${z}`)
  }
})

test('all eight contours, mapped vehicle access and the arch remain available',()=>{
  for(const id of buildings){
    const original=city.buildings.find(b=>b.id===id)!
    const model=world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(model.p,original.p,`outline ${id}`)
    assert.deepEqual(model.entrances,original.entrances,`entrance source ${id}`)
  }
  for(const id of drives){
    assert.deepEqual(world.city.roads.find(r=>r.id===id),city.roads.find(r=>r.id===id),`drive ${id}`)
  }
  const building=world.city.buildings.find(b=>b.id===47497964)!
  const arch=courtArches.get(building)!
  assert.ok(arch&&!arch.walkOnly&&arch.half>=2)
  for(const t of [.1,.5,.9]){
    const p:Point=[arch.x+arch.v*arch.length*t,arch.z-arch.u*arch.length*t]
    assert.ok(!world.wall(...p,.84),`arch at ${t}`)
  }
})

test('the 2016 street views inform the brick finish and keep the low lawn rail off the drive',()=>{
  for(const id of [1486400478,47497964]){
    const model=world.city.buildings.find(b=>b.id===id)!
    assert.equal(model.material,'brick')
    assert.ok(buildingStyle(model).brick)
  }
  const rail=world.city.details?.find(d=>d.id==='quarter18/pivdenna3-rail')
  assert.equal(rail?.fenceType,'arched_railing')
  assert.ok(rail)
  assert.ok(world.wall(...rail.p[1],.15))
  const drive=world.city.roads.find(r=>r.id===516076215)!
  const [a,b]=drive.p
  for(let i=0;i<=40;i++){
    const t=i/40
    assert.ok(!world.wall(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.84))
  }
})

test('the photographed No. 3-A porch meets the yard without blocking its drive',()=>{
  const porch=world.approaches.find(a=>a.buildingId===47497957)
  assert.ok(porch?.steps)
  assert.ok(Math.hypot(porch.x-865.3,porch.z+15.3)<.3)
  const p=(a:number,d:number):Point=>[porch.x+a*porch.u-d*porch.v,porch.z+a*porch.v+d*porch.u]
  const toe=porch.steps.landing+porch.steps.count*.34
  assert.ok(Math.abs(world.ground(...p(0,.54))-porch.floor)<.01)
  assert.ok(Math.abs(world.ground(...p(0,toe))-(porch.floor-porch.steps.count*.15))<.02)
  assert.ok(!world.wall(...p(0,porch.steps.landing),.4),'open landing axis')
  assert.ok(world.wall(...p(1.16,porch.steps.landing),.12),'landing guard is solid')
  const drive=world.city.roads.find(r=>r.id===516076215)!
  for(let i=1;i<drive.p.length;i++){
    const [a,b]=drive.p.slice(i-1,i+1)
    for(let j=0;j<=60;j++){
      const t=j/60
      assert.ok(!world.wall(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.84))
    }
  }
})
