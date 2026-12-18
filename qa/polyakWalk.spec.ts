import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {distance,nearest,World} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'
import {Player} from '../src/motion.ts'
import type {City,Point} from '../src/types.ts'
import {polyakWalk,polyakViews} from './polyakWalk.ts'

const read=(name:string)=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const city:City=read('../data/city.json')
city.details=read('../data/details.json')
const world=new World(city)

test('second door to Poliaka stays clear of walls, parked cars and shelter supports',()=>{
  const player=new Player(world)
  const door=world.approaches.find(a=>a.buildingId===138150860&&a.steps.edge===0&&a.steps.center<.4)
  assert.ok(door)
  assert.ok(distance(polyakWalk[0],[door.x-.62*door.v,door.z+.62*door.u])<.01)
  const shelter=world.near(...polyakWalk.at(-1)!).details.find(d=>d.id==='stop/1738581416')
  assert.ok(shelter?.stop?.shelter)
  assert.ok(distance(polyakWalk.at(-1)!,frame(shelter)(0,1))<.02)
  for(const [i,a] of polyakWalk.slice(0,-1).entries()){
    const b=polyakWalk[i+1],steps=Math.ceil(distance(a,b)/.05)
    for(let n=0;n<=steps;n++){
      const q:Point=[a[0]+(b[0]-a[0])*n/steps,a[1]+(b[1]-a[1])*n/steps]
      assert.ok(player.free(...q),'blocked at '+q)
    }
  }
})

test('review cameras match both headings of the walk',()=>{
  const views=polyakViews()
  assert.equal(new Set(views.map(v=>v.id)).size,views.length)
  assert.equal(views.length,22)
  for(const [i,{x,z}] of views.slice(0,11).entries()){
    const reverse=views.at(-1-i)!
    assert.deepEqual([reverse.x,reverse.z],[x,z])
    const nearestDistance=Math.min(...polyakWalk.slice(1).map((b,j)=>
      distance([x,z],nearest(x,z,polyakWalk[j],b))))
    assert.ok(nearestDistance<2,'camera off route at '+i)
  }
  assert.ok(polyakViews(17,'Rain').every(v=>v.hour===17&&v.weather==='Rain'))
})
