import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const player=new Player(world)
player.obstacle=buildLandmarkObstacles(world.city)
// Independent street survey, in metres from the right-hand doorway.
const point=(x:number,d:number):[number,number]=>[280.149+.7795*x-.6264*d,-349.63+.6264*x+.7795*d]
function walk(x:number,d:number){
  const [a,b]=point(x,d)
  player.speed=player.side=0
  player.yaw=Math.atan2(a-player.x,player.z-b)
  for(let i=0;i<360;i++){
    if(Math.hypot(player.x-a,player.z-b)<.055)return
    const y=player.y
    player.tick(1/60,1,0,false,false,false)
    assert.ok(Math.abs(player.y-y)<.24,'no floor teleport')
  }
  assert.fail(`blocked toward ${x},${d} at ${player.x},${player.z},${player.y}`)
}

test('Думка: pavement, bar, upper dining aisle and back through the same doorway',()=>{
  ;[player.x,player.z]=point(0,3)
  player.y=world.ground(player.x,player.z)
  walk(0,-.8)
  const base=player.y
  assert.ok(!player.free(...point(0,0),true))
  assert.ok(!player.free(...point(1,0)))
  walk(1,-1.2);walk(1,-4.5)
  assert.ok(!player.free(...point(1,-5.5)))
  player.speed=player.side=0
  for(let i=0;i<110;i++){
    player.tick(1/60,0,0,false,i<14||i>=16&&i<36,false)
    assert.ok(player.y<base+1,'head stays below the landing')
  }
  walk(1,-.85);walk(-.74,-.85);walk(-.74,-7)
  assert.ok(Math.abs(player.y-base-2.88)<.03)
  walk(1.3,-7);walk(1.3,-3)
  assert.ok(!player.free(...point(0,-3)))
  walk(3,-3)
  assert.ok(!player.free(...point(3,-1)))
  walk(1.3,-3);walk(1.3,-7);walk(-.74,-7);walk(-.74,-.85)
  walk(0,-.85);walk(0,3)
  assert.ok(Math.abs(player.y-base)<.4)
})
