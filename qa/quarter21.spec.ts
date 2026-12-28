import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {inside,World} from '../src/geography.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import type {MapDetail,PlayUnit} from '../src/mapDetail.ts'
import type {City,Point} from '../src/types.ts'

// World records facts about each building object it reads. A second map needs its own objects.
const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const {sites,plans}:{sites:MapDetail[];plans:Record<string,PlayUnit[]>}=JSON.parse(readFileSync('data/playgrounds.json','utf8'))
const park=sites.find(d=>d.id==='mtm/151')!
const world=new World({...city,details:[{...park,play:plans[park.id]}]})
const yardRoads=[514247215,514247218,514247221,514247224,514247226,514247231,514247234,
  514247236,514247241,514247243,664585092,873417538,1163378294,1163378295,1353938030]

test('the archival paths on both sides of Stalevariv clear the walls and the playground',()=>{
  const paths=world.city.roads.filter(r=>r.id<=-210600&&r.id>=-210613)
  assert.equal(paths.length,14)
  const indexed=world.near(1210,530).covers.find(d=>d.id===park.id)
  assert.deepEqual(indexed?.play?.map(p=>p.kind),['bridge','swing','ladder'])
  for(const {p,w,id} of paths)for(let i=1;i<p.length;i++){
    const [x,z]=p[i-1],[u,v]=p[i],length=Math.hypot(u-x,v-z),n=Math.ceil(length*4)
    for(let j=0;j<=n;j++)for(const side of [-w*.33,0,w*.33]){
      const a=x+(u-x)*j/n-side*(v-z)/length,b=z+(v-z)*j/n+side*(u-x)/length
      assert.ok(!world.wall(a,b,.38)&&!inside(a,b,park.p),`clear walk ${id}/${i}/${j}/${side}`)
    }
  }
  for(const id of yardRoads)
    assert.deepEqual(world.city.roads.find(r=>r.id===id),city.roads.find(r=>r.id===id))
})

test('three shop treads and the planted edges use the documented Honcharenka frontage',()=>{
  const door=world.approaches.find(a=>a.buildingId===1446986838)
  assert.equal(door?.steps?.count,3)
  assert.ok(door)
  const at=(s:number):Point=>[door.x-door.v*s,door.z+door.u*s]
  assert.ok(!world.wall(...at(1.2),.35)&&world.wall(...at(1.2),.82))
  for(let s=.36;s<=2.9;s+=.06)assert.ok(Math.abs(world.ground(...at(s))-world.ground(...at(s+.06)))<.20)
  assert.ok(world.city.details?.some(d=>d.id==='quarter21/honcharenka-rail'))
  assert.ok(world.city.areas.some(a=>a.id===-210620&&a.type==='flowerbed'))
  const arch=courtArches.get(world.city.buildings.find(b=>b.id===164367174)!)!
  const carArch=courtArches.get(world.city.buildings.find(b=>b.id===60908481)!)!
  for(const a of [arch,carArch])for(const d of [-1,0,2,a.length,a.length+1]){
    assert.ok(!world.wall(a.x+a.v*d,a.z-a.u*d,.38))
  }
})

test('the pre-2016 fast-food point stays independent of the residential building number',()=>{
  const fastFood=world.city.items.find(i=>i.node===622289923)
  const home=world.city.buildings.find(b=>b.id===60908481)!
  assert.equal(fastFood?.retail,'fast_food')
  assert.ok(fastFood&&!fastFood.name&&!inside(...fastFood.p,home.p))
  assert.ok(!world.city.buildings.some(b=>b.number==='151-Б'))
})

test('both photographed residential entries at 153 have climbable steps and clear approaches',()=>{
  const entries=world.approaches.filter(a=>a.buildingId===164367202)
  assert.equal(entries.length,2)
  for(const a of entries){
    const at=(depth:number,side=0):Point=>[a.x-a.v*depth+a.u*side,a.z+a.u*depth+a.v*side]
    const length=a.steps!.landing+a.steps!.count*.34
    for(let d=.51;d<=length+1;d+=.12)assert.ok(!world.wall(...at(d),.35),`${a.x} at ${d}`)
    assert.ok(Math.abs(world.ground(...at(.38))-a.floor)<.01)
    assert.ok(world.ground(...at(.38))>world.ground(...at(length+.3))+.2)
    assert.ok(world.wall(...at(.94,a.steps!.width*.5+.17),.25))
  }
})

test('Stalevariv 12 has an open pedestrian route under the lintel',()=>{
  const arch=courtArches.get(world.city.buildings.find(b=>b.id===164367169)!)!
  assert.equal(arch.style,'lintel')
  const [a,b]=world.city.roads.find(r=>r.id===873417538)!.p.slice(-2)
  for(let i=0;i<=200;i++){
    const x=a[0]+(b[0]-a[0])*i/200,z=a[1]+(b[1]-a[1])*i/200
    assert.ok(!world.wall(x,z,.35),`blocked at ${x},${z}`)
  }
  const x=arch.x+arch.v*arch.length/2,z=arch.z-arch.u*arch.length/2
  assert.ok(world.wall(x,z,.93))
  for(const s of [-2,2])assert.ok(world.wall(x+s*arch.u,z+s*arch.v,.32))
})

test('the parking recess at 153 stays off both the through road and the western steps',()=>{
  const lot=world.city.areas.find(a=>a.id===-210623)!
  assert.equal(lot.parking?.cars.length,3)
  for(const [x,z] of lot.parking!.cars){
    assert.ok(inside(x,z,lot.p))
    assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
    assert.ok(world.street(x,z,false,true).d>5)
  }
})
