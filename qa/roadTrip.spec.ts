import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {descent,duration} from '../src/itinerary.ts'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {along,roadLevel} from '../src/damba.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
test('Damba route stays on the upper carriageway with room for the whole car',()=>{
  const p=new Player(world)
  p.drive=true;p.yaw=Math.atan2(.804,-.595);p.y=roadLevel(34)
  for(let i=1;i<descent.length;i++)for(let j=0;j<=20;j++){
    const [u,v]=descent[i-1],[a,b]=descent[i]
    const x=u+(a-u)*j/20,z=v+(b-v)*j/20
    p.y=world.ground(x,z,p.y)
    assert.ok(p.free(x,z),String([x,z]))
    assert.ok(Math.abs(p.y-roadLevel(along(x,z)))<.5)
  }
  assert.equal(duration(125.9),'2:05')
})
test('a collision records impact once, and recovery checks the hull before resetting the car',()=>{
  const p=new Player(world)
  const [x,z]=descent[4]
  Object.assign(p,{x,z,y:world.ground(x,z),drive:true,yaw:2.2,speed:14})
  p.obstacle=()=>true
  p.tick(.01,0,0,false,false,false)
  const damage=p.damage
  assert.ok(damage>0&&damage<=100)
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.damage,damage)
  assert.equal(p.recover(),false)
  assert.deepEqual([p.x,p.z,p.damage],[x,z,damage])
  p.obstacle=()=>false
  assert.equal(p.recover(),true)
  assert.ok(p.free(p.x,p.z))
  assert.equal(p.damage,0)
  assert.equal(p.speed,0)
})
