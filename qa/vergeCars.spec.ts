import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,distance,isDrive,nearest,size} from '../src/geography.ts'
import {footPaths} from '../src/footPaths.ts'
import {vergeCars,type VergeCar} from '../src/vergeCars.ts'
import type {Point} from '../src/types.ts'

const read=(name:string)=>JSON.parse(readFileSync(new URL(`../data/${name}.json`,import.meta.url),'utf8'))
const world=new World({...read('city'),details:read('details'),trees:read('trees')})
const cars:VergeCar[]=[]
for(const cell of world.cells.values()){
  const plan=vergeCars(world,cell)
  let step=plan.next()
  while(!step.done)step=plan.next()
  for(const car of step.value){
    assert.ok(Math.floor(car.x/size)===cell.i&&Math.floor(car.z/size)===cell.j,'one page owns each car')
    cars.push(car)
  }
}
const along=(c:VergeCar,reach:number)=>[-reach,0,reach].map((k):Point=>[c.x+Math.cos(c.yaw)*k,c.z-Math.sin(c.yaw)*k])

test('yard lanes across the city have cars on the verge, and the squares have their rows',()=>{
  const core=cars.filter(c=>c.x>=-4714&&c.x<=8131&&c.z>=-5620&&c.z<=7227).length
  assert.ok(core>3000&&core<5500,String(core))
  assert.ok(cars.length>7000&&cars.length<8000,String(cars.length))
  assert.ok(cars.filter(c=>Math.hypot(c.x-2220,c.z-1222)<40).length>=14,'festival row')
  assert.ok(cars.filter(c=>Math.hypot(c.x-395,c.z)<55).length>=7,'fountain lot')
})

test('no verge car reaches into a carriageway, water or a wall',()=>{
  for(const c of cars){
    const label=`${c.x.toFixed(1)},${c.z.toFixed(1)}`
    for(const p of along(c,1.6)){
      assert.ok(!world.wet(...p),label)
      for(const e of world.near(...p).edges)if(isDrive(e.r)&&!e.r.bridge)
        assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.8,label)
    }
    for(const p of along(c,1.4))assert.ok(!world.wall(...p,.9),label)
  }
})

test('pedestrian routes keep a clear body width past the cars',()=>{
  const bad:string[]=[]
  for(let i=0;i<cars.length;i+=5){
    const c=cars[i]
    for(const e of footPaths(world,[c.x,c.z],8))for(const p of along(c,1.4))
      if(distance(p,nearest(...p,e.a,e.b))<.93+.3)bad.push(`${c.x.toFixed(1)},${c.z.toFixed(1)} ${e.r.id}`)
  }
  assert.deepEqual(bad,[])
})
