import {packedWorld} from './packedWorld.ts'
import {craftMix} from '../src/craftSound.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh,PerspectiveCamera,Vector3} from 'three'
import {Player} from '../src/motion.ts'
import {Waterway} from '../src/waterway.ts'
import {Airspace,ceiling,Helicopter,type Stick} from '../src/flight.ts'
import {createCraft,type PeerCraft} from '../src/craft.ts'
import {Boats} from '../src/boats.ts'
import {AerialCity} from '../src/aerialCity.ts'
import {helicopterModel} from '../src/helicopterModel.ts'
import {storkModel} from '../src/storkModel.ts'
import {boatShape,outboard} from '../src/boatModel.ts'
import {roofTop} from '../src/roofTops.ts'
import {patches} from '../src/woodland.ts'

const {world:w}=packedWorld
const water=new Waterway(w),air=new Airspace(water)
const still={f:0,s:0,up:0},noon={hour:13,weather:'Clear',light:1}
const markers=createCraft(w).markers()
const pad=markers.find(m=>m.kind==='heli')!

function airborne(x=pad.x,z=pad.z,y?:number){
  const h=new Helicopter(air)
  h.place(x,z,0);h.running=true;h.rotor=1;h.landed=false
  h.y=y??w.height(x,z)+80
  return h
}
const fly=(h:Helicopter,seconds:number,stick:Stick|((t:number)=>Stick),hz=60)=>{
  for(let i=0;i<seconds*hz;i++)h.tick(1/hz,typeof stick==='function'?stick(i/hz):stick)
  return h
}

test('the helicopter flies the same from 20 to 120 frames a second',()=>{
  const plan=(t:number)=>({f:t+1e-9<10?1:.3,s:t+1e-9<5?0:.4,up:t+1e-9<3?1:0})
  const runs=[20,30,60,120].map(hz=>fly(airborne(pad.x,pad.z,170),16,plan,hz))
  for(const h of runs){
    assert.ok(Math.hypot(h.x-runs[3].x,h.z-runs[3].z)<.2)
    assert.ok(Math.abs(h.y-runs[3].y)<.05)
  }
})
test('it needs rotor speed to lift, then holds its height and position hands off',()=>{
  const h=new Helicopter(air)
  h.place(pad.x,pad.z,0);h.running=true
  fly(h,2,{...still,up:1})
  assert.ok(h.landed)
  fly(h,7,{...still,up:1})
  assert.ok(!h.landed&&h.height>10)
  fly(h,6,still)
  const {x,y,z}=h
  fly(h,20,still)
  assert.ok(Math.hypot(h.x-x,h.z-z)<.5&&Math.abs(h.y-y)<.05)
})
test('a descent over open ground ends in a gentle landing',()=>{
  const h=airborne()
  let touch=0
  for(let i=0;i<60*60&&!h.landed;i++){touch=h.climb;h.tick(1/60,{...still,up:-1})}
  assert.ok(h.landed&&touch> -1.2,'touchdown '+touch)
  assert.ok(Math.abs(h.y-w.height(h.x,h.z))<.1)
})
test('it hovers above water and never lands there, and the ceiling is soft',()=>{
  const h=fly(airborne(-700,1900,60),40,{...still,up:-1})
  assert.ok(!h.landed&&h.y>14.5+1.8&&h.y<14.5+3.2,String(h.y))
  const top=fly(airborne(),200,{...still,up:1})
  assert.ok(top.y>ceiling-25&&top.y<=ceiling+.5,String(top.y))
})
test('map edges stop the flight without a wall hit',()=>{
  const [l,t,r,b]=w.city.bounds
  for(let k=0;k<4;k++){
    const h=airborne(k===0?r-900:k===2?l+900:0,k===1?b-900:k===3?t+900:0,390)
    h.yaw=[Math.PI/2,Math.PI,-Math.PI/2,0][k]
    fly(h,60,{...still,f:1})
    assert.ok(h.x>l+40&&h.x<r-40&&h.z>t+40&&h.z<b-40)
    assert.equal(h.hit,0)
  }
})
test('low flight across the city never enters a roof, a bridge, a mast or the dam',()=>{
  const starts:[number,number,number][]=[[80,-472,22],[500,-124,30],[-1900,520,30],[-1800,820,25],[-3560,-1320,25],[-1700,-1700,70],[1842,491,40],[-1540,-300,50],[-2500,3400,30]]
  let contacts=0
  for(const [i,[x,z,up]] of starts.entries())for(let a=0;a<5;a++){
    const h=airborne(x,z,w.height(x,z)+up)
    h.yaw=a*1.256
    if(air.probe(h.x,h.y,h.z,6).blocked)continue
    for(let k=0;k<20*35;k++){
      h.tick(.05,{f:1,s:Math.sin(k*.02+i*2+a)*.7,up:Math.sin(k*.011+a)*.5})
      const p=air.probe(h.x,h.y,h.z,5.6)
      assert.ok(!p.blocked,'inside something at '+[h.x,h.y,h.z].map(Math.round))
      assert.ok(h.y>=w.height(h.x,h.z)-.01)
    }
    if(h.hit)contacts++
  }
  assert.ok(contacts>4,'no wall was exercised')
})
test('a parked helicopter starts on level, dry, open ground clear of roads and trees',()=>{
  assert.ok(air.clearing(pad.x,pad.z))
  const road=w.city.roads.find(r=>r.type==='primary'&&!r.bridge)!
  assert.ok(!air.clearing(...road.p[1]))
  assert.ok(!air.clearing(-700,1900))
  const b=w.city.buildings.find(o=>(o.levels??0)>8)!
  assert.ok(!air.clearing(...b.p[0]))
  for(const m of markers)if(m.kind==='heli')assert.ok(air.clearing(m.x,m.z),'pad '+m.index)
})

test('woodland samples keep a pad off them and leave the glade beside them open',()=>{
  const pages:[number,number,string][]=JSON.parse(readFileSync(new URL('../data/woodland.json',import.meta.url),'utf8'))
  const [i,j,page]=pages.find(p=>p[0]===19&&p[1]===20)!
  const wood=[...patches(i,j,page)],cell=w.near(2542,2562)
  assert.equal(cell.woodland,page)
  // Level dry ground away from roads: only the trees rule it out.
  assert.ok(wood.some(([x,z])=>x===2542&&z===2562))
  assert.ok(!air.clearing(2542,2562))
  for(const [x,z] of wood)assert.ok(!air.clearing(x,z),x+','+z)
  assert.equal(w.near(2444,2640),cell)
  assert.ok(air.clearing(2444,2640))
})
test('the player can board every berth from its pier and step off again',()=>{
  const all=markers.filter(m=>m.kind==='boat')
  assert.ok(all.length>=15)
  for(const m of all){
    const craft=createCraft(w),p=new Player(w)
    // Look for a spot on foot within reach, on the deck beside the hull.
    let stood=false
    for(let r=.9;r<2.8&&!stood;r+=.2)for(let k=0;k<24&&!stood;k++){
      const x=m.x+r*Math.cos(k*Math.PI/12),z=m.z+r*Math.sin(k*Math.PI/12)
      if(w.wet(x,z)&&!w.pierStep(x,z)||!p.free(x,z,false))continue
      p.x=x;p.z=z;p.y=w.ground(x,z)
      stood=craft.nearby(p)?.index===m.index
    }
    assert.ok(stood,'no access to berth '+m.index)
    const from=[p.x,p.z]
    assert.ok(craft.board(craft.nearby(p),p))
    assert.equal(craft.active,'boat')
    assert.deepEqual([craft.presence!.x,craft.presence!.z],from)
    assert.equal(craft.nearby(p),undefined)
    assert.equal(craft.leave(p),undefined)
    assert.equal(craft.active,undefined)
    assert.ok(p.free(p.x,p.z,false)&&(!w.wet(p.x,p.z)||w.pierStep(p.x,p.z)))
  }
})
test('leaving is refused at speed and in the air',()=>{
  const craft=createCraft(w),p=new Player(w),m=markers[0]
  p.x=m.x;p.z=m.z;p.y=water.level(m.x,m.z)!
  assert.ok(craft.board(craft.nearby(p),p))
  craft.boat.place(1200,2950,1.87)
  for(let i=0;i<200;i++)craft.tick(p,.05,{f:1,s:0,up:0},false)
  assert.equal(craft.leave(p),'speed')
  assert.ok(p.x===craft.boat.x&&p.speed>5)
  craft.abandon()
  p.x=pad.x+2;p.z=pad.z;p.y=w.height(p.x,p.z);p.speed=0
  const offer=craft.nearby(p)
  assert.equal(offer?.kind,'heli')
  assert.ok(craft.board(offer,p))
  for(let i=0;i<200;i++)craft.tick(p,.05,{f:0,s:0,up:1},false)
  assert.equal(craft.leave(p),'air')
  for(let i=0;i<2000&&!craft.heli.landed;i++)craft.tick(p,.05,{f:0,s:0,up:-1},false)
  assert.equal(craft.leave(p),undefined)
  assert.ok(p.free(p.x,p.z,false)&&!craft.solid(p.x,p.z,.3))
})
test('drawing and the chase camera work for both craft without a browser',()=>{
  const fleet=new Boats(water),craft=createCraft(w,{fleet}),p=new Player(w),camera=new PerspectiveCamera()
  for(const m of [markers[0],pad]){
    p.x=m.x+(m.kind==='heli'?2:0);p.z=m.z;p.y=w.height(m.x,m.z)
    assert.ok(craft.board(craft.nearby(p),p))
    for(let i=0;i<40;i++){
      craft.tick(p,.05,{f:.2,s:.1,up:.5},false);craft.frame(p,.05,i*.05,noon);fleet.frame(p,i*.05,noon)
      assert.ok(craft.view(camera,p,.05))
      assert.ok(camera.position.toArray().every(Number.isFinite)&&camera.position.y>w.height(camera.position.x,camera.position.z)+.4)
    }
    craft.abandon()
  }
  assert.equal(craft.view(camera,p,.05),false)
  craft.dispose();fleet.dispose()
})
test('craft of other players draw in a town without a single berth or pad',()=>{
  const craft=createCraft(w,{spots:{boats:[],helis:[],water,air}}),p=new Player(w),at=markers[0]
  p.x=at.x;p.z=at.z
  for(const kind of ['boat','heli','stork'] as const){
    craft.peers=[{kind,x:at.x,y:40,z:at.z,yaw:0,pitch:0,roll:0,speed:5,turn:0,index:0,power:1,places:[0]} as PeerCraft]
    for(let i=0;i<3;i++)craft.frame(p,.05,i*.05,noon)
  }
  craft.dispose()
})
test('VIP players fly a golden stork and a crimson helicopter, seen by everyone, and others get the plain ones back',()=>{
  const craft=createCraft(w),p=new Player(w)
  p.x=pad.x;p.z=pad.z
  const colors=(name:string,parent:string)=>{
    const found:unknown[]=[]
    craft.group.traverse(o=>{if(o instanceof Mesh&&o.parent?.name===parent&&o.parent.visible&&(o.name===name||!name&&o===o.parent.children[0]))found.push(o.geometry.attributes.color)})
    return found[0]
  }
  const at={x:pad.x,y:60,z:pad.z+20,yaw:0,pitch:0,roll:0,speed:5,turn:0,index:0,power:1,places:[],landed:false}
  const show=(vip:boolean)=>{
    craft.peers=[{...at,kind:'stork',vip}]
    craft.frame(p,.05,0,noon)
    return colors('stork','player-stork')
  }
  const plain=show(false),gold=show(true)
  assert.notEqual(plain,gold)
  assert.equal(show(false),plain)
  craft.peers=[]
  // The player's own, and it keeps the livery until somebody else takes it.
  const own=()=>{craft.frame(p,.05,0,noon);return colors('','helicopter')}
  const white=own()
  craft.vip=true
  assert.equal(own(),white)
  p.x=pad.x+2.4;p.y=w.height(p.x,p.z)
  assert.ok(craft.board(craft.nearby(p),p))
  const crimson=own()
  assert.notEqual(crimson,white)
  assert.equal(craft.leave(p),undefined)
  assert.equal(own(),crimson)
  craft.vip=false
  assert.ok(craft.board(craft.nearby(p),p))
  assert.equal(own(),white)
  craft.dispose()
  const heli=helicopterModel(),shell=heli.group.children[0] as Mesh,before=shell.geometry
  heli.vip(true)
  assert.equal(shell.geometry.attributes.position,before.attributes.position)
  assert.equal(shell.material,(heli.group.children[1] as Mesh).material)
  heli.dispose()
  const bird=storkModel(),pale=bird.mesh.geometry.attributes.color
  bird.gild(true)
  const tone=bird.mesh.geometry.attributes.color
  let gilt=0
  for(let i=0;i<tone.count;i++)if(tone.getZ(i)<pale.getZ(i)*.5)gilt++
  // The black flight feathers, the red bill and the legs stay as they are.
  assert.ok(gilt>tone.count*.3&&gilt<tone.count*.9,String(gilt/tone.count))
  bird.dispose()
})
test('the helicopter mesh is finite, stands on its wheels and stays light',()=>{
  const m=helicopterModel()
  let triangles=0
  m.group.traverse(o=>{
    if(!(o instanceof Mesh)||o.name==='navigation-lights')return
    const {position}=o.geometry.attributes
    assert.ok(position.array.every(Number.isFinite))
    triangles+=(o.geometry.index?.count??position.count)/3
  })
  assert.ok(triangles<28000,String(triangles))
  m.dispose()
})
test('every craft face points the way its normal does and carries a finish',()=>{
  // A face wound against its normal is lit from inside and shades itself.
  const heli=helicopterModel(),meshes=[...heli.group.children].filter(o=>o instanceof Mesh&&o.name!=='navigation-lights').map(o=>(o as Mesh).geometry)
  const solid=meshes.filter(g=>g.attributes.finish)
  assert.ok(solid.length>=4)
  for(const kind of ['launch','barge','motorboat'] as const)for(const far of [false,true]){const {paint,trim}=boatShape(kind,far);solid.push(paint,trim)}
  solid.push(outboard())
  const [a,b,c]=[new Vector3(),new Vector3(),new Vector3()]
  for(const [k,g] of solid.entries()){
    const {position,normal,finish}=g.attributes
    assert.equal(finish.count,position.count)
    let wrong=0
    for(let i=0;i<position.count;i+=3){
      a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,i+1).sub(a);c.fromBufferAttribute(position,i+2).sub(a)
      const face=b.cross(c),area=face.length()
      if(area<1e-7)continue
      c.fromBufferAttribute(normal,i).add(a.fromBufferAttribute(normal,i+1)).add(a.fromBufferAttribute(normal,i+2))
      if(face.dot(c)<-1e-9)wrong++
    }
    assert.ok(wrong<Math.max(8,position.count/300),'mesh '+k+': '+wrong+' of '+position.count/3)
  }
  heli.dispose()
})
test('the aerial city keeps every building, inside a fixed budget',()=>{
  const city=new AerialCity(w)
  let slices=0
  while(!city.ready&&slices++<1e5)city.load(2)
  const {buildings,triangles,far,bytes,chunks}=city.stats
  assert.ok(buildings>=w.city.buildings.length)
  // `far` is the share drawn at any distance; surveyed homes join it nearby.
  assert.ok(far<650000&&triangles<980000&&bytes<38e6&&chunks<190,JSON.stringify(city.stats))
  for(const m of city.group.children)if(m instanceof Mesh)
    assert.ok(m.geometry.index!.array.length%3===0)
  city.dispose()
  assert.equal(city.group.children.length,0)
  const tower=w.city.buildings.find(b=>(b.levels??0)>=16)!
  assert.ok(roofTop(w,tower).top-roofTop(w,tower).base>45)
})
test('landmarks without an outline are solid in the air: lock, arch, floodlights, masts and stays',()=>{
  for(const [x,y,z] of [[-1550,50,-1480],[490,40,1635],[-174,85,-301],[-2918,95,-1213],[-2382,100,-414],[-2054,55,-2328]])
    assert.ok(air.probe(x,y,z,3).blocked,[x,y,z].join())
  // Under the middle of an arch of the Preobrazhensky bridge there is room.
  assert.ok(!air.probe(-1836,17,474,3).blocked)
  assert.ok(air.probe(-1836,38,474,3).blocked)
})

test('engine levels rise with power, fall with distance and rest in silence',()=>{
  for(const kind of ['boat','heli','vessel','stork'] as const){
    const mix=(power:number,gain:number)=>{const m=craftMix({kind,power,pace:power,gain});return m.toneGain+m.whineGain+m.chop+m.wash}
    assert.equal(mix(1,0),0)
    assert.ok(mix(1,1)>mix(.3,1)&&mix(1,1)>mix(1,.4)&&mix(1,1)<.6)
  }
})
