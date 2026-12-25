import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import type {Point} from '../src/types.ts'
import {settings,settingWalls,bronzeRing,bristle,cromlechRings,egg,eggHalf,greatRing,karakaika,menhir,mokosh,passage,scythian,smallRing} from '../src/khortytsia/plans/sanctuaryStones.ts'
import {hull,idols,mast,ship,shipWalls,simargl,stern} from '../src/khortytsia/plans/tryhlav.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const walls:[Point,Point,number][]=[]
const wall=(a:Point,b:Point,r:number)=>{walls.push([a,b,r])}
settingWalls(wall);shipWalls(wall)
const body=.32
const free=(x:number,z:number)=>walls.every(([a,b,r])=>distance([x,z],nearest(x,z,a,b))>r+body)
const named=(name:string)=>settings.find(s=>s.name===name)!

test('every stone and figure stands on dry ground off the mapped paths',()=>{
  const spots=[...settings.flatMap(s=>s.stones.map(({x,z}):[Point,string]=>[[x,z],s.name])),
    ...idols.map((i):[Point,string]=>[i.p,i.name]),...hull.map((p):[Point,string]=>[p,'hull'])]
  for(const [[x,z],name] of spots){
    assert.ok(!w.wet(x,z)&&!w.wall(x,z,.2),name+' '+[x,z])
    for(const e of w.near(x,z).edges)
      assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2,`${name} ${[x,z]} on ${e.r.w} m path`)
  }
})

test('the paths past each place stay walkable',()=>{
  const centres:Point[]=[...settings.map(s=>s.centre),[ship.x,ship.z]]
  for(const [x,z] of centres)for(const e of w.near(x,z).edges)for(let t=0;t<=1;t+=.05){
    const p:Point=[e.a[0]+(e.b[0]-e.a[0])*t,e.a[1]+(e.b[1]-e.a[1])*t]
    if(distance(p,[x,z])<30)assert.ok(free(...p),String(p))
  }
})

test('the Braharnia rings follow OSM and keep only the north-eastern passage open',()=>{
  const {x,z,r}=greatRing
  let open=0
  for(let i=0;i<360;i++){
    const a=i*Math.PI/180
    if(!free(x+r*Math.cos(a),z+r*Math.sin(a)))continue
    open++
    assert.ok(a-2*Math.PI>passage.from&&a-2*Math.PI<passage.to,'gap at '+i)
  }
  assert.ok(open>6,'passage degrees '+open)
  assert.ok(Math.abs((passage.to-passage.from)*r-2)<.25)
  assert.ok(Math.abs(distance([x,z],[smallRing.x,smallRing.z])-18.4)<.2)
})

test('sizes match the excavation notes',()=>{
  assert.equal(cromlechRings.length,9)
  const span=(stones:{x:number;z:number}[],axis:'x'|'z')=>Math.max(...stones.map(s=>s[axis]))-Math.min(...stones.map(s=>s[axis]))
  const eggStones=named('egg').stones
  assert.ok(span(eggStones,'x')<egg.length&&span(eggStones,'x')>egg.length-.8)
  assert.ok(span(eggStones,'z')<egg.width&&span(eggStones,'z')>egg.width-.8)
  // Blunt to the west, pointed to the east.
  assert.ok(eggHalf(-1.4)>eggHalf(1.4)*1.25)
  assert.ok(!eggStones.some(s=>distance([s.x,s.z],[egg.yolk.x,egg.yolk.z])<.45))
  assert.ok(bronzeRing.outer*2>=4.2&&bronzeRing.outer*2<=4.4)
  assert.ok(2*bristle.a===6&&Math.abs(2*bristle.b-4.5)<.3)
  assert.ok(2*scythian.outer>=4.8&&2*scythian.outer<=4.9)
  assert.ok(karakaika.outer>karakaika.inner)
  // The menhir is north-west of the rings, toward the midsummer sunset.
  assert.ok(menhir[0]<karakaika.p[0]&&menhir[1]<karakaika.p[1])
  assert.ok(distance([mokosh.x,mokosh.z],[egg.x,egg.z])>2.5)
})

test('Tryhlav keeps the order of its ship plan',()=>{
  const of=(name:string)=>idols.find(i=>i.name===name)!
  const perun=of('Перун')
  assert.ok(idols.every(i=>i===perun||i.h<perun.h))
  // The bow is east, the stern and the guards are west.
  assert.ok(simargl[0]>perun.p[0]&&perun.p[0]>mast.p[0]&&mast.p[0]>stern.p[0]&&stern.p[0]>of('Чур').p[0])
  assert.ok(of('Білобог').p[1]>ship.z&&of('Чорнобог').p[1]<ship.z)
  assert.ok(free(ship.x-7.3,ship.z)&&free(ship.x-1.6,ship.z+1.8),'western entrance')
})

test('the stone count stays small',()=>{
  for(const s of settings)assert.ok(s.stones.length>50&&s.stones.length<700,s.name+' '+s.stones.length)
  console.log(settings.map(s=>s.name+' '+s.stones.length).join(', '),'walls',walls.length)
})
