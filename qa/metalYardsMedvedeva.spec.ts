import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const player=new Player(world)

test('the service road past Medvedieva 5 keeps both connections and admits cars in both directions',()=>{
  const raw=city.roads.find(road=>road.id===114806266)!
  const road=world.city.roads.find(road=>road.id===raw.id)!
  assert.deepEqual(road.p[0],raw.p[0])
  assert.deepEqual(road.p.at(-1),raw.p.at(-1))
  assert.equal(road.w,raw.w)
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],[endX,endZ]=road.p[i]
    const length=Math.hypot(endX-x,endZ-z)
    const yaw=Math.atan2(endX-x,z-endZ)
    const samples=Math.ceil(length/.2)
    for(let sample=0;sample<=samples;sample++){
      const s=sample/samples
      const at:Point=[x+s*(endX-x),z+s*(endZ-z)]
      for(const heading of [yaw,yaw+Math.PI])assert.ok(player.free(...at,true,heading),`${i}: ${at}`)
    }
  }
})

test('the photographed Medvedieva 4 porch has a walkable rise and solid side rails',()=>{
  const b=city.buildings.find(building=>building.id===163553721)!
  const [[x,z]]=b.entrances!
  const [ax,az]=b.p[2],[bx,bz]=b.p[1]
  const width=Math.hypot(bx-ax,bz-az),u=(bx-ax)/width,v=(bz-az)/width
  const at=(out:number,side=0):Point=>[x-v*out+u*side,z+u*out+v*side]
  const landing=at(.58)
  assert.ok(world.ground(...landing)-world.height(...landing)>.45)
  assert.ok(world.ground(...landing)-world.ground(...at(2.22))>.4)
  for(let d=.58;d<=2.22;d+=.08)assert.ok(player.free(...at(d),false),String(d))
  for(const s of [-1.09,1.09])assert.ok(world.wall(...at(1.34,s),.28))
  assert.equal(player.free(...at(1.45),true,Math.atan2(-v,-u)),false)
})

test('the Medvedieva 4 apron joins its mapped path without adding doors to nearby homes',()=>{
  const raw=city.roads.find(road=>road.id===1444721775)!
  const path=world.city.roads.find(road=>road.id===raw.id)!
  const apron=world.city.roads.find(road=>road.id===-raw.id)!
  assert.deepEqual(path,raw)
  assert.deepEqual(apron.p[0],path.p.at(-1))
  assert.equal(apron.surface,'paving_stones')
  for(const point of apron.p)assert.ok(player.free(...point,false))
  for(const id of [113812710,114520204,114520208]){
    const untouched=city.buildings.find(b=>b.id===id)!
    assert.deepEqual(world.city.buildings.find(b=>b.id===id)?.entrances,untouched.entrances)
  }
})
