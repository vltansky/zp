import {importSource} from './mount.mjs'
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
  walk(0,-2.94)
  assert.ok(!player.free(...point(0,-3.68)),'passage ends at the turn')
  assert.ok(!player.free(...point(-1,-2)),'left wall of passage')
  walk(1.7,-2.94)
  assert.ok(!player.free(...point(1.7,-1.96)),'bar on the right after turning')
  assert.ok(!player.free(...point(3.63,-3.5)),'no shortcut through the stairs')
  player.speed=player.side=0
  for(let i=0;i<110;i++){
    player.tick(1/60,0,0,false,i<14||i>=16&&i<36,false)
    assert.ok(player.y<base+1,'head stays below the landing')
  }
  walk(1.7,-4.46)
  walk(2.84,-4.46);walk(1.7,-4.46)
  walk(1.7,-5.98);walk(-.8,-5.98)
  assert.ok(!player.free(...point(-.8,-4.8)),'small side room')
  assert.ok(!player.free(...point(-.8,-7.4)),'opposite seating')
  walk(2.46,-5.98);walk(2.46,-7.56);walk(4.44,-7.56)
  assert.ok(Math.abs(player.y-base)<.03)
  walk(4.44,-8.32);walk(2.5,-8.32);walk(2,-11.24)
  walk(-.7,-11.24);walk(4.55,-11.24)
  assert.ok(!player.free(...point(4.1,-12.58)),'rear booth')
  walk(2,-11.24);walk(2,-13.25)
  assert.ok(!player.free(...point(2,-13.62)),'rear wall')
  assert.ok(Math.abs(player.y-base)<.03,'rear hall remains downstairs')
  walk(2.5,-8.32);walk(4.44,-8.32);walk(4.44,-7.56)
  walk(4.44,-4.52)
  assert.ok(Math.abs(player.y-base-1.44)<.12,'flight rises back towards the avenue')
  walk(4.44,-1.06)
  assert.ok(Math.abs(player.y-base-2.88)<.03)
  assert.ok(!player.free(...point(2,-8.34)),'upstairs still ends above the landing')
  assert.ok(!player.free(...point(2.53,-.96)),'window booth')
  walk(4.44,-1.92);walk(2.7,-1.92);walk(2.7,-4.3)
  assert.ok(!player.free(...point(3.64,-4.3)),'upper balustrade')
  walk(2.7,-1.92);walk(4.44,-1.92);walk(4.44,-7.56)
  walk(2.46,-7.56);walk(2.46,-5.98);walk(1.7,-5.98);walk(1.7,-2.94)
  walk(0,-2.94);walk(0,3)
  assert.ok(Math.abs(player.y-base)<.4)
})

test('both street arches transmit sightlines through every wall skin at walking distances',async()=>{
  const {Face,batches,cinemaFront,Ray,Vector3}=await importSource(`
    export {Face,batches} from './src/masonry.ts'
    export {cinemaFront} from './src/dumka.ts'
    export {Ray,Vector3} from 'three'`)
  for(const lod of [0,1,2]){
    const b=batches(),f=new Face([0,0],[49,0],b)
    cinemaFront(f,[{x:9,half:2,ceiling:5.08,spans:[[3.5,7],[24.5,27],[45.5,7]]},
      {x:40,half:2,ceiling:5.08}],20,lod,()=>0,-1)
    const occluded=(x:number,y:number)=>{
      const ray=new Ray(new Vector3(x,y,-.14),new Vector3(0,0,1))
      const hit=new Vector3(),a=new Vector3(),c=new Vector3(),d=new Vector3()
      for(const {positions:p,indices:k} of Object.values(b) as {positions:number[],indices:number[]}[]){
        for(let j=0;j<k.length;j+=3){
          a.fromArray(p,k[j]*3);c.fromArray(p,k[j+1]*3);d.fromArray(p,k[j+2]*3)
          if(ray.intersectTriangle(a,c,d,false,hit)&&hit.z<.37)return true
        }
      }
      return false
    }
    for(const axis of [.5,1.5]){
      const x=24.5+axis*2.519
      assert.equal(occluded(x-.32,4.19),lod===2)
      assert.equal(occluded(x-.21,5.18),lod===2)
    }
    assert.ok(occluded(24.5+2.519,4.19))
    if(!lod)assert.ok(b.timber.positions.length>0)
  }
})

test('Думка: the party room opens from the upper landing, its table leaves a way round',()=>{
  const upper=()=>player.y
  ;[player.x,player.z]=point(4.44,-1.63)
  player.y=world.ground(...point(1.7,-2.94))+2.88
  const level=upper()
  walk(6.0,-1.63);walk(6.0,-6.1);walk(9.65,-6.1);walk(9.65,-.7);walk(6.0,-.7);walk(6.0,-1.63)
  assert.ok(Math.abs(player.y-level)<.1)
  assert.ok(!player.free(...point(7.86,-3.45)),'the long table')
  assert.ok(!player.free(...point(5.3,-4)),'the wall beside the door')
  assert.ok(!player.free(...point(10.1,-3)),'the outer wall')
  walk(4.44,-1.63)
  // Downstairs the same place stays solid.
  player.y-=2.88
  assert.ok(!player.free(...point(7,-3)))
})
