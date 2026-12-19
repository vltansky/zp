import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,nearest,distance} from '../src/geography.ts'
import {profiles} from '../src/profiles.ts'
import {quarter22Paved,quarter22Walks} from '../src/quarter22.ts'
import {clinic7} from '../src/quarter22ClinicPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the recessed clinic stair joins the recessed entrance to its paved forecourt',()=>{
  const b=city.buildings.find(b=>b.id===clinic7)!
  assert.equal(profiles.get(clinic7)?.[0],2)
  const access=world.approaches.find(a=>a.buildingId===clinic7)!
  assert.ok(access?.steps)
  assert.ok(distance([access.x,access.z],nearest(access.x,access.z,b.p[2],b.p[3]))<.02)
  const at=(depth:number):Point=>[access.x-access.v*depth,access.z+access.u*depth]
  assert.ok(quarter22Paved(...at(5)))
  assert.ok(!world.wall(...at(2),.42))
  assert.ok(world.wall(...at(2),.87))
  assert.ok(world.ground(...at(1))>world.ground(...at(4))+.22)
})

test('the seven addresses retain open access strips without filling the main gardens',()=>{
  assert.deepEqual(quarter22Walks.map(({id})=>id),[112577416,112577433,769123812,112577396,112577440,112577406,1327359810])
  for(const {id,bands} of quarter22Walks)for(const {a,b} of bands){
    for(let i=0;i<=20;i++){
      const p:Point=[a[0]+(b[0]-a[0])*i/20,a[1]+(b[1]-a[1])*i/20]
      assert.ok(quarter22Paved(...p),`${id} at ${p}`)
      assert.ok(!world.wall(...p,.38),`${id} clear at ${p}`)
    }
  }
  for(const p of [[1151,308],[1311,380],[1380,374],[1425,365]] as Point[])assert.ok(!quarter22Paved(...p))
})

test('all mapped service drives and both portals stay open through the block',()=>{
  for(const id of [114689164,114689166,114689167,514247246,516076210,516076212,763046206,1175804216,664585085,1353938032]){
    const {p}=world.city.roads.find(r=>r.id===id)!
    for(let i=1;i<p.length;i++){
      const [a,b]=[p[i-1],p[i]]
      const n=Math.ceil(distance(a,b)*2)
      for(let j=0;j<=n;j++)assert.ok(!world.wall(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,id===664585085?.4:.87),`${id} segment ${i} at sample ${j}`)
    }
  }
})
