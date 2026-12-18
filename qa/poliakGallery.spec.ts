import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {Player} from '../src/motion.ts'
import {resolvedOutlines} from '../src/outlines.ts'
import {pavedAtPoliak} from '../src/aprilPlan.ts'
import type {City,Point} from '../src/types.ts'

const raw:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(raw),player=new Player(world)
player.obstacle=buildLandmarkObstacles(world.city)
const tower=raw.buildings.find(b=>b.id===312042971)!
const wing=raw.buildings.find(b=>b.id===87150230)!

// Independent of the generated piers. The diagonal cross in M2000 joins
// the short return of the wing with the upper-left corner of the tower.
const front:Point=[190.115,-427.94],rear:Point=[194.2,-431.96]
const at=(s:number,t:number):Point=>[front[0]+t*(rear[0]-front[0])+.68*s,front[1]+t*(rear[1]-front[1])+.73*s]

test('the 214 gallery connects the square to the yard through an unobstructed diagonal',()=>{
  for(const step of [-1,1])for(const s of [-1,0,1]){
    for(let i=-35;i<=135;i++){
      const t=(step<0?100-i:i)/100
      const p=at(s,t)
      assert.ok(player.free(...p,false),'blocked at '+p)
      if(s===0&&t>=0&&t<=1)assert.ok(pavedAtPoliak(...p),'grass under 214 at '+p)
    }
  }
  for(const s of [-2.78,2.78])for(const t of [.12,.5,.85]){
    const p=at(s,t)
    assert.ok(!player.free(...p,false),'missing pier '+p)
  }
})

test('the full tower corner and three bays are visible from the square',()=>{
  const [a,b]=tower.p
  for(let i=0;i<=38;i++){
    const t=i*.25/distance(a,b)
    const p:Point=[a[0]+t*(b[0]-a[0])-.61,a[1]+t*(b[1]-a[1])-.49]
    assert.ok(player.free(...p,false),'pier across tower frontage at '+p)
  }
  assert.ok(player.free(188.6,-428.85,false),'the old projecting pier left an invisible barrier')
})

test('the 214 alignment is shared by the shell and collision without mutating or overriding a new survey',()=>{
  const reviewed=world.city.buildings.find(b=>b.id===wing.id)!
  assert.equal(wing.p.length,6)
  assert.deepEqual(wing.p[5],[185.16,-429.39])
  assert.ok(distance(reviewed.p[5],[187.92,-430.68])<.15)
  assert.ok(world.wall(188.68,-432.81,.02))
  assert.ok(!world.wall(185.2,-429.6,.05))
  assert.deepEqual(resolvedOutlines([wing]),[wing])
  const edited={...tower,p:tower.p.map(([x,z]):Point=>[x+.7,z])}
  assert.deepEqual(resolvedOutlines([edited,wing]),[edited,wing])
  assert.deepEqual(resolvedOutlines([tower,reviewed]),[tower,reviewed])
})

test('scan every detached square tower before matching addresses, including unnumbered ways',()=>{
  const towers=raw.buildings.filter(b=>b.levels&&b.levels>=7&&b.levels<=10&&b.p.length===4&&
    b.p.every((p,i)=>Math.abs(distance(p,b.p[(i+1)%4])-16)<4))
  const candidates=towers.flatMap(t=>raw.buildings.filter(b=>b!==t&&b.levels===5&&
    b.p.some(p=>t.p.some(q=>distance(p,q)<18))).map(b=>[t.id,b.id]))
  assert.deepEqual(towers.map(b=>b.id).sort((a,b)=>a-b),[9298376,312042971])
  assert.deepEqual(candidates,[[312042971,87150230]])
  assert.equal(tower.number,undefined)
})
