import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {World,inArea} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {City,Point} from '../src/types.ts'

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')) as City
const world=new World(city)
const stationId=1366547400
const service=city.roads.find(r=>r.id===1366547401)!

test('Sobornyi 17-V service lane is open to a car between both avenueside cuts',()=>{
  const p:Point[]=[[5571.8,5008.04],...service.p,[5559.7,5049]]
  const player=new Player(world)
  const apron=world.city.areas.find(a=>a.use==='forecourt'&&inArea(...service.p[2],a))
  assert.ok(apron,'the driveway leads to a paved forecourt')
  for(let i=1;i<p.length;i++){
    const [ax,az]=p[i-1],[bx,bz]=p[i]
    const yaw=Math.atan2(bx-ax,az-bz),steps=Math.ceil(Math.hypot(bx-ax,bz-az)*4)
    for(let j=0;j<=steps;j++){
      const x=ax+(bx-ax)*j/steps,z=az+(bz-az)*j/steps
      assert.ok(inArea(x,z,apron),'approaches and circulation stay on pavement')
      assert.ok(player.free(x,z,true,yaw),`lane blocked at ${x}, ${z}`)
    }
  }
})

test('canopy belongs to one cell and only the shop and fixtures block movement',()=>{
  const details=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.kind==='fuel_canopy')
  assert.equal(details.length,1)
  const roof=details[0].fuel!
  assert.equal(roof.fixtures.filter(f=>f.kind==='pump').length,3)
  for(const f of roof.fixtures)assert.ok(world.wall(...f.p,.32))
  assert.ok(world.wall(5508,5037,.32),'the attendant shop remains solid')
  assert.equal(world.city.buildings.filter(b=>b.id===stationId).length,1)
  for(const b of city.buildings.filter(b=>b.id!==stationId&&['fuel','car_wash'].includes(b.amenity??''))){
    assert.deepEqual(world.city.buildings.find(a=>a.id===b.id)?.p,b.p,`unexpected change to ${b.id}`)
  }
})
