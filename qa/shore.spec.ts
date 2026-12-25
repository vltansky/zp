import {guidePiers} from '../src/lockPlan.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const player=new Player(w)

test('Central Beach footway continues over water, turns at the T and stops at its edge',()=>{
  const route:Point[]=[[-817.26,1381.87],[-822.54,1386.37],[-854.03,1427.53],[-812.4,1463.4]]
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1], [u,v]=route[i]
    for(let k=0;k<=180;k++){
      const a=x+(u-x)*k/180,b=z+(v-z)*k/180
      assert.ok(player.free(a,b,false),`gap at ${a}, ${b}`)
    }
  }
  assert.ok(w.wet(-850,1423))
  assert.ok(!player.free(-850,1423,true))
  assert.ok(!player.free(-864,1439,false))
  assert.ok(w.ground(-850,1423)>w.height(-850,1423)+1)
  assert.ok(!player.free(-806,1468.5,false),'solid base of the end marker')
})

test('beach surfaces and the offshore dock network stay separate from dry roads',()=>{
  const shore=w.city.shore!
  assert.equal(shore.piers.length,87)
  assert.equal(shore.piers.filter(p=>p.line).length,37)
  assert.equal(new Set(shore.piers.map(p=>p.id)).size,87)
  for(const p of shore.piers){
    assert.ok(p.p.length>=3)
    for(const [x,z] of p.p){
      // The lock's own walls replace two of them.
      assert.equal(!!w.near(x,z).piers?.includes(p),!guidePiers.has(p.id))
      assert.ok(Number.isFinite(w.ground(x,z)))
    }
  }
  assert.ok(shore.furniture.length>10)
  for(const {p} of shore.furniture){
    assert.equal(w.wet(...p),false)
    assert.ok(w.wall(...p,.32))
  }
  assert.ok(!w.near(0,0).piers)
})

test('railings and mooring posts block the body, leaving the shore entrance open',()=>{
  assert.ok(!player.free(-825.55,1446.74))
  assert.ok(!player.free(-849.96,1426.88),'cannot cut the corner through the railing')
  assert.ok(!player.free(-811.43,1468.4))
  assert.ok(player.free(-822.54,1386.37))
})

test('open water sinks a car and returns it to dry ground',()=>{
  // Player report at the Central Beach, including the rear-first approach.
  // A person swims instead, see swimming.spec.ts.
  for(const dir of [1,-1]){
    const p=new Player(w)
    p.x=-195;p.z=1763;p.yaw=220*Math.PI/180+(dir<0?Math.PI:0)
    p.drive=true;p.y=w.ground(p.x,p.z)
    assert.ok(p.free(p.x,p.z))
    let sank=false,rescued=false
    for(let i=0;i<400;i++){
      const result=p.tick(.01,dir,0,false,false,false)
      if(p.y<w.height(p.x,p.z)-1){
        assert.ok(w.wet(p.x,p.z))
        assert.ok(!p.toggle())
        sank=true
      }
      if(result==='rescued'){rescued=true;break}
    }
    assert.ok(sank&&rescued)
    assert.ok(p.drive)
    assert.equal(p.speed,0)
    assert.ok(p.free(p.x,p.z))
    assert.ok(Math.hypot(p.x+195,p.z-1763)<2)
    assert.equal(p.y,w.ground(p.x,p.z))
  }
})

test('the water under piers and bridge decks never triggers a rescue',()=>{
  for(const [x,z] of [[-850,1423],[-286.4,6267],[-3568.54,-1392.08]]){
    const p=new Player(w)
    p.x=x;p.z=z;p.y=w.ground(x,z)
    for(let i=0;i<150;i++)assert.equal(p.tick(.01,i<10?1:0,0,false,false,false),undefined)
    assert.ok(Math.hypot(p.x-x,p.z-z)>.1)
    assert.ok(p.y>=w.ground(p.x,p.z))
  }
})

test('a jump can clear open water at either pool level and still land on dry ground',()=>{
  for(const level of w.city.river!.levels){
    const p=new Player({
      city:{river:w.city.river},ground:()=>level,height:()=>level,
      crossingAt:()=>undefined,wall:()=>false,pierStep:()=>false,
      wet:(_:number,z:number)=>z<-.15&&z> -1
    } as unknown as World)
    p.y=level
    let crossed=false
    for(let i=0;i<220;i++){
      assert.equal(p.tick(.01,1,0,true,i<45,false),undefined)
      if(p.world.wet(p.x,p.z)){
        assert.ok(p.y>level)
        crossed=true
      }
    }
    assert.ok(crossed&&p.z< -1)
    assert.equal(p.y,level)
  }
})
