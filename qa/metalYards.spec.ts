import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const player=new Player(world)

test('both balcony landings can be reached on foot without driving onto the stairs',()=>{
  for(const [id,front,end,side] of [[680080215,11,10,1],[49046997,0,1,-1]] as const){
    const b=city.buildings.find(b=>b.id===id)!
    const [x,z]=b.p[front],[nx,nz]=b.p[end]
    const width=Math.hypot(nx-x,nz-z),u=(nx-x)/width,v=(nz-z)/width
    const at=(s:number,d:number):Point=>[x+u*s-v*d*side,z+v*s+u*d*side]
    const foot=at(.8,3.4),landing=at(6.05,3.4)
    assert.ok(world.ground(...landing)-world.height(...landing)>1.25,String(id))
    assert.ok(world.ground(...landing)-world.ground(...foot)>1.9)
    for(let s=.4;s<=6.1;s+=.11)assert.ok(player.free(...at(s,3.4),false),`${id} ends at ${s}`)
    assert.ok(player.free(...at(6.05,1.35),false))
    assert.equal(player.free(...at(3.8,3.4),true,Math.atan2(u,-v)),false)
    assert.equal(player.free(...at(8.4,1.2),true,Math.atan2(u,-v)),false)
    assert.equal(world.wall(...at(9,2.5),.35,undefined,true),true)
  }
})

test('the service route between both stairs keeps the same vehicle clearance',()=>{
  const [a,b]=city.roads.find(r=>r.id===799673468)!.p
  const yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
  for(const direction of [yaw,yaw+Math.PI]){
    for(let s=0;s<=1;s+=.025)assert.ok(player.free(a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s,true,direction),String(s))
  }
})
