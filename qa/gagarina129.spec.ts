import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const scope=[60908461,157613082,60908535,60908515,60908590]

test('the fitted walks stay outside all walls including the gap between No. 129 and No. 6',()=>{
  const paths=world.city.roads.filter(r=>r.id<=-260600&&r.id>=-260606)
  assert.equal(paths.length,7)
  for(const {p,w,id} of paths)for(let i=1;i<p.length;i++){
    const [x,z]=p[i-1],[u,v]=p[i],length=Math.hypot(u-x,v-z),n=Math.ceil(length*4)
    for(let j=0;j<=n;j++)for(const side of [-w/3,0,w/3]){
      const a=x+(u-x)*j/n-side*(v-z)/length,b=z+(v-z)*j/n+side*(u-x)/length
      assert.ok(!world.wall(a,b,.4),`clear walk ${id}/${i}/${j}/${side}`)
    }
  }
  for(const id of [130114083,170515751,808727818,133033995])
    assert.deepEqual(world.city.roads.find(r=>r.id===id),city.roads.find(r=>r.id===id))
  for(const id of scope)assert.deepEqual(world.city.buildings.find(b=>b.id===id)?.p,city.buildings.find(b=>b.id===id)?.p)
})

test('the 2016 brick wing has five storeys and three walkable shop treads',()=>{
  const building=world.city.buildings.find(b=>b.id===157613082)!
  assert.equal(buildingStyle(building).levels,5)
  assert.ok(buildingStyle(building).brick)
  const shop=world.approaches.find(a=>a.buildingId===building.id)
  assert.equal(shop?.steps?.count,3)
  assert.ok(shop)
  const at=(s:number):Point=>[shop.x-shop.v*s,shop.z+shop.u*s]
  assert.ok(!world.wall(...at(1.2),.37)&&world.wall(...at(1.2),.83))
  for(let s=.45;s<2.9;s+=.06)
    assert.ok(Math.abs(world.ground(...at(s))-world.ground(...at(s+.06)))<.20)
})
