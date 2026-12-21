import {pinnedWays,rows} from '../src/passageRows.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {archBase,courtArches} from '../src/courtyardArchPlan.ts'
import {Player} from '../src/motion.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city),player=new Player(world)
player.obstacle=buildLandmarkObstacles(city)
for(const [number,id] of [[149,1353938034],[151,1353938030],[186,1353938033],[190,1353938032]]){
  test('Sobornyi '+number+' has a continuous drive between solid walls',()=>{
    const [[x,z],[a,b]]=city.roads.find(r=>r.id===id)!.p
    const yaw=Math.atan2(a-x,z-b)
    for(let i=0;i<=80;i++){
      const u=x+(a-x)*i/80,v=z+(b-z)*i/80
      assert.ok(player.free(u,v,false),'walk '+i)
      for(const angle of [yaw,yaw+Math.PI])assert.ok(player.free(u,v,true,angle),'drive '+i)
    }
    for(const side of [-1,1]){
      const u=(x+a)/2,v=(z+b)/2
      assert.ok(world.wall(u+side*3.2*Math.cos(yaw),v+side*3.2*Math.sin(yaw),.32))
    }
  })
}

test('a raised chase camera remains under the vault',async()=>{
  const {PerspectiveCamera}=await import('three')
  const {followCamera}=await import('../src/followCamera.ts')
  const cam=new PerspectiveCamera(),follow=followCamera(cam)
  const [[x,z],[a,b]]=city.roads.find(r=>r.id===1353938030)!.p
  const car=new Player(world)
  car.x=(x+a)/2;car.z=(z+b)/2
  car.y=world.ground(car.x,car.z)
  car.drive=true;car.pitch=-1;car.yaw=Math.atan2(a-x,z-b)
  follow(car,false)
  const plan=courtArches.get(world.city.buildings.find(b=>b.id===60908481)!)!
  // Clearance is measured from the higher entrance, not the road midpoint.
  const ceiling=archBase(plan,world.height)+4.46
  assert.ok(cam.position.y+.18<ceiling-.24)
  assert.ok(cam.position.y>car.y+2)
})

for(const id of [164362728,163559972,163559967,92417267,162775560,60905879,164356357,115330957,6178517,163552849,162824576,115537723]){
  test('surveyed passage '+id+' connects both mouths and retains jambs',()=>{
    const a=courtArches.get(city.buildings.find(b=>b.id===id)!)
    assert.ok(a)
    const walkOnly=[163559972,162775560,60905879,115330957].includes(id)
    for(let i=0;i<=80;i++){
      const d=(a.length+1)*i/80-.5,x=a.x+a.v*d,z=a.z-a.u*d
      assert.ok(player.free(x,z,false),'walk '+i)
      if(!walkOnly||i===40)assert.equal(player.free(x,z,true,Math.atan2(a.v,a.u)),!walkOnly,'drive '+i)
      if(i===40)for(const side of [-1,1]){
        assert.ok(world.wall(x+side*a.u*a.half,z+side*a.v*a.half,.32))
      }
    }
  })
}

test('Sobornyi 190 has four solid column bases and two climbable shop stairs',()=>{
  const a=courtArches.get(city.buildings.find(b=>b.id===112577440)!)!
  for(const sign of [-1,1]){
    const at=(x:number,d:number):[number,number]=>[a.x+x*sign*a.u-d*a.v,a.z+x*sign*a.v+d*a.u]
    for(const x of [3.29,6.85])assert.ok(world.wall(...at(x,1.23),.28),'plinth '+x)
    let y=world.height(...at(5.07,4))
    const start=y
    for(let i=0;i<=34;i++){
      const p=at(5.07,4-i*.1)
      assert.ok(player.free(...p,false))
      const next=world.ground(...p)
      assert.ok(next>=y-.01&&next-y<.12,'walkable tread')
      y=next
    }
    assert.ok(y-start>1.14&&y-start<1.6,'shop landing')
    assert.ok(world.ground(...at(0,1))<start+.4)
  }
})

test('the shared portal at 192 and the short portal at 153 clear both walls',()=>{
  for(const id of [112577396,769123812,164367174]){
    const a=courtArches.get(city.buildings.find(b=>b.id===id)!)
    assert.ok(a)
    for(let i=0;i<=80;i++){
      const d=(a.length+1)*i/80-.5,x=a.x+a.v*d,z=a.z-a.u*d
      assert.ok(player.free(x,z,false),id+' walk '+i)
      // The receiving route at 153 is pedestrian in the period scene.
      if(i===40)assert.equal(player.free(x,z,true,Math.atan2(a.v,a.u)),id!==164367174)
    }
    for(const sign of [-1,1])assert.ok(world.wall(a.x+a.v*a.length/2+sign*a.u*a.half,a.z-a.u*a.length/2+sign*a.v*a.half,.32))
  }
})

test('Chabanenka ironwork blocks the university passage',()=>{
  const a=courtArches.get(city.buildings.find(b=>b.id===60905932)!)
  assert.ok(a)
  for(const d of [-1,.65,3])assert.equal(player.free(a.x+a.v*d,a.z-a.u*d,false),d!==.65)
})

test('gallery piers and the cafe portal keep their approaches clear',()=>{
  assert.ok(player.free(188.6,-423.5,false))
  // The measured portal turns northeast from the square. The former
  // south pier sat on the tower corner, well outside the passage.
  for(const [x,z] of [[188.28,-430.2],[191.9,-425.62]])assert.ok(!player.free(x,z,false))
  const a=courtArches.get(city.buildings.find(b=>b.id===164367174)!)!
  const x=a.x-a.u*(a.half+1.24)-a.v,z=a.z-a.v*(a.half+1.24)+a.u
  assert.ok(player.free(x,z,false))
})

test('additional marked ways clear both thresholds along the mapped axis',()=>{
  for(const id of [664585087,664585090,763037597,763037599,763046198,763046204,763046206,763046208,763046212,763057087,763057095,763067750,763112291,763136195,886132698,886132700]){
    const [[x,z],[a,b]]=city.roads.find(r=>r.id===id)!.p
    for(let i=0;i<=80;i++)assert.ok(player.free(x+(a-x)*i/80,z+(b-z)*i/80,false),id+' step '+i)
  }
})

test('all bays at the clock, cinema, Sobornyi 153 and clinic retain independent access and solid piers',()=>{
  for(const [id,count,walk] of [[92417267,3,2],[680080215,2,0],[164367202,2,0],[113560155,2,0]]){
    const b=city.buildings.find(b=>b.id===id)!
    const group=rows.get(b)!
    assert.equal(group.length,count)
    assert.equal(group.filter(a=>a.walkOnly).length,walk)
    for(const a of group){
      const x=a.x+a.v*a.length/2,z=a.z-a.u*a.length/2
      assert.equal(player.free(x,z,true,Math.atan2(a.v,a.u)),!a.walkOnly)
      for(const sign of [-1,1])assert.ok(world.wall(x+sign*a.u*a.half,z+sign*a.v*a.half,.32))
      for(let i=0;i<=40;i++){
        const d=(a.length+1)*i/40-.5
        assert.ok(player.free(a.x+a.v*d,a.z-a.u*d,false))
      }
    }
  }
})

test('the diagonal pedestrian gap beside the green fascia is clear',()=>{
  for(let i=0;i<=100;i++){
    const z=-371+i*.13
    assert.ok(player.free(152-(z+367)*.44,z,false))
  }
})

test('footway tunnels through housing open to cars between solid jambs',()=>{
  // Heroiv polku Azov 24, Tsentralnyi 3, Tbiliska 27, Avtozavodska 4 and 8-B, Ukraintsia 1.
  const ids=[164372352,115330952,164372355,113194808,311769697,311769691]
  assert.deepEqual(pinnedWays.toSorted(),[1196456659,1414614033,763042126,763042135,997997848].toSorted())
  for(const id of ids){
    const group=rows.get(city.buildings.find(b=>b.id===id)!)!
    assert.equal(group?.length,1,id+' indexed')
    const [a]=group
    assert.ok(!a.walkOnly&&a.half>=1.9&&a.length>11&&a.length<15&&a.clearance>3,id+' profile')
    assert.equal(!!a.paved,id!==311769691,id+' floor only where no mapped footway')
    // Include 8 m of approach on each side, clear of garden returns.
    for(let i=0;i<=120;i++){
      const d=(a.length+16)*i/120-8
      assert.ok(player.free(a.x+a.v*d,a.z-a.u*d,false),id+' walk '+d.toFixed(2))
    }
    const x=a.x+a.v*a.length/2,z=a.z-a.u*a.length/2
    for(const sign of [-1,1])assert.ok(world.wall(x+sign*a.u*(a.half+.1),z+sign*a.v*(a.half+.1),.32),id+' jamb')
    // The camera may enter but must stay below the soffit.
    const y=archBase(a,world.height)
    assert.ok(world.wall(x,z,.2,y+a.clearance))
    assert.ok(!world.wall(x,z,.2,y+1.6))
  }
})
