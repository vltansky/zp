import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {archBase,courtArches,inCourtArch,type CourtArch} from '../src/courtyardArchPlan.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {rows} from '../src/passageRows.ts'
import {Player} from '../src/motion.ts'
import {defaultModel} from '../src/handling.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'

const {world}=surveyWorld,obstacle=buildLandmarkObstacles(world.city)
const arches:{id:number,a:CourtArch}[]=[]
// Passage plans use object identity. Finish overrides can replace a building before the world registers it.
for(const b of world.city.buildings)for(const a of rows.get(b)??[courtArches.get(b)])if(a)arches.push({id:b.id,a})

// Each closed passage needs a reason that holds in the 2015-2016 city.
const onFoot=new Map([
  [60905932,'ZNU gates on Chabanenka are shut'],
  [164367169,'railed side passage to Stalevariv 12'],
  [164367174,'stairs into the cafe at Sobornyi 153'],
  [92417267,'1 m side bays beside the clock carriageway'],
  [532082992,'Sich entrance tower, a 2.4 m museum gate'],
  [532082993,'Sich bell tower, a 2.3 m museum gate'],
  [163559972,'narrow 2.8 m Lavrov exit at Sobornyi 177'],
  [115330957,'2.8 m mapped footway under Tsentralnyi 26'],
  [162775560,'3.3 m mapped footway under Sobornyi 230'],
  [60905879,'3.2 m mapped footway under Sobornyi 152-V'],
  [200241864,'path through Starodniprovska 30'],
  [6152833,'footway below the raised section of Kozaka Babury 10'],
  [200241932,'oblique footway 759537782'],
  [113220540,'right-angle footway under Vodohrajna 3']
])

test('only the reviewed pedestrian passages stay closed to cars',()=>{
  assert.equal(arches.length,55)
  assert.equal(arches.filter(({id})=>id===113220540).length,2)
  const closed=arches.filter(({a})=>a.walkOnly)
  assert.deepEqual([...new Set(closed.map(c=>c.id))].sort(),[...onFoot.keys()].sort())
  // Every opening wider than a typical 3.5 m courtyard drive takes a car,
  // except the shut gate and the stepped cafe portal.
  for(const {id,a} of closed)assert.ok(a.half<1.75||id===60905932||id===164367174,id+' '+onFoot.get(id))
})

function run(a:CourtArch,model:number,dir:1|-1,shift:number){
  const p=new Player(world)
  p.obstacle=obstacle;p.model=model;p.drive=true
  p.yaw=Math.atan2(dir*a.v,dir*a.u)
  const at=(d:number):[number,number]=>[a.x+a.v*d+a.u*shift,a.z-a.u*d+a.v*shift]
  const along=()=>(p.x-a.x)*a.v-(p.z-a.z)*a.u
  // Start from the farthest clear spot within 6 m of the mouth. The
  // garages at 353989962 face another row across a bent service lane.
  const mouth=dir>0?0:a.length
  let d=mouth-dir*6
  while(Math.abs(d-mouth)>1&&!p.clear(...at(d)))d+=dir*.25
  ;[p.x,p.z]=at(d)
  p.y=world.ground(p.x,p.z,undefined,true)
  const end=dir>0?a.length+4:-4
  let k=0,lateral=0
  for(;k<1500&&(end-along())*dir>0;k++){
    p.tick(1/60,1,0,false,false,false)
    assert.ok(p.clear(p.x,p.z))
    lateral=Math.max(lateral,Math.abs((p.x-a.x)*a.u+(p.z-a.z)*a.v-shift))
  }
  return {start:(mouth-d)*dir,through:(end-along())*dir<=0,lateral,seconds:k/60}
}

test('every car drives cleanly through each open passage in both directions',()=>{
  assert.equal(defaultModel,2)
  const open=arches.filter(({a})=>!a.walkOnly)
  assert.equal(open.length,39)
  for(const {id,a} of open){
    // Sweep off the axis while keeping the full car body inside the jambs.
    // Every car on the axis, then the Tavria and the Nexia along either jamb.
    const offset=a.half-.93-.03
    const cases=[0,1,2,3,4,5,6].map(model=>[model,0]).concat([2,3].flatMap(model=>[[model,offset],[model,-offset]]))
    for(const [model,shift] of cases)for(const dir of [1,-1] as const){
      const r=run(a,model,dir,shift),label=`${id} model ${model} dir ${dir} shift ${shift.toFixed(2)}`
      assert.ok(r.start>=1,label+' starts outside')
      assert.ok(r.through,label+' through')
      // Any wall contact would deflect the car sideways.
      assert.ok(r.lateral<.01,label+' snag '+r.lateral)
    }
  }
})

test('open passages keep solid flanks and roof clearance over the car',()=>{
  const p=new Player(world)
  p.obstacle=obstacle
  for(const {id,a} of arches.filter(({a})=>!a.walkOnly)){
    const yaw=Math.atan2(a.v,a.u),x=a.x+a.v*a.length/2,z=a.z-a.u*a.length/2
    assert.ok(p.clear(x,z,yaw),id+' centre')
    for(const sign of [-1,1]){
      // A car body that would overlap the jamb by 5 cm is refused.
      const s=a.half-.93+.05
      assert.ok(!p.clear(x+sign*a.u*s,z+sign*a.v*s,yaw),id+' flank '+sign)
      assert.ok(world.wall(x+sign*a.u*(a.half+.1),z+sign*a.v*(a.half+.1),.32),id+' wall '+sign)
    }
    // The tallest garage car is under 1.5 m. Keep a metre over its roof.
    const roof=archBase(a,world.height)+2.5
    assert.ok(inCourtArch(a,x,z,.1,world.height,roof),id+' headroom')
  }
})

test('Dumka terrace rails clear the full width in front of both arches',()=>{
  const rails=[...avenueLayout(world).values()].flat().filter(item=>item.kind==='terrace-rail')
  assert.ok(rails.length)
  for(const {a} of arches.filter(({id})=>id===680080215)){
    for(const {p:[x,z]} of rails){
      const across=Math.abs((x-a.x)*a.u+(z-a.z)*a.v)
      // Reserve the rail's 28 cm collider plus clearance outside the jamb.
      assert.ok(across>=a.half+.34,'terrace rail encroaches on the drive at '+x+', '+z)
    }
  }
})
