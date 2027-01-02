import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {inside,isDrive,kerbless} from '../src/geography.ts'
import {roadsideLights} from '../src/tramSupports.ts'
import {paintWear} from '../src/wear.ts'
import {driftBrake} from '../src/joystick.ts'
import {paint as paintGround} from '../src/groundGrid.ts'
import {Meet,middle,onlookers,other,parked,startPose,warmUp} from '../src/games/rainbowMeet.ts'

const {world}=packedWorld
function seat(model=0){
  const p=new Player(world)
  Object.assign(p,startPose,{drive:true,sport:true,model})
  p.y=world.ground(p.x,p.z,undefined,true)
  return p
}
// What a player does on the keyboard: gas and steering held, short taps of the
// handbrake to break loose and to slow down. `swap` turns the other way after
// that many laps.
function pilot({model=0,wet=false,tap=true,swap=Infinity,limit=400}={}){
  const p=seat(model),g=new Meet(),events:string[]=[],dt=1/60
  let brake=0,side=1,lap=0,out=0
  for(let t=0;t<limit&&!g.over;t+=dt){
    if(t>1.3&&tap&&brake<=-.25&&(p.speed>11||!p.driftingFor&&p.speed>8.3))brake=.2
    brake-=dt
    p.tick(dt,1,t>1.3?side*(tap?1:.5):0,false,brake>0,wet)
    const e=g.frame(dt,p)
    if(e)events.push(e)
    if(e==='lap'&&++lap>=swap){side=-side;lap=0}
    out=Math.max(out,Math.hypot(p.x-middle[0],p.z-middle[1]))
  }
  return {g,events,out}
}

test('every car, onlooker and the other circle stand on free open asphalt',()=>{
  const p=seat()
  const open=(x:number,z:number,yaw:number)=>assert.ok(p.free(x,z,true,yaw)&&world.street(x,z,false,true).cell?.pavedLots?.length,`${x} ${z}`)
  open(startPose.x,startPose.z,startPose.yaw)
  for(const c of [...parked,...onlookers])open(c.x,c.z,c.yaw)
  for(let a=0;a<6.3;a+=.3){
    open(other.centre[0]+Math.cos(a)*(other.radius+2),other.centre[1]+Math.sin(a)*(other.radius+2),a)
    for(const r of [6,14,21])open(middle[0]+Math.cos(a)*r,middle[1]+Math.sin(a)*r,a)
  }
  for(const o of onlookers)for(const c of parked)assert.ok(Math.hypot(o.x-c.x,o.z-c.z)>2,'an onlooker stands inside a car')
})
test('nothing stands on the open sheet: no kerb to trip on and no lamp posts',()=>{
  const rings=[...new Set([...world.cells.values()].flatMap(c=>c.roads))].filter(r=>r.open)
  assert.ok(rings.length)
  let posts=0
  for(const r of rings){
    assert.ok(kerbless(r)&&isDrive(r),'traffic still follows the ring')
    const seen=new Set()
    for(const cell of world.cells.values())for(const e of cell.edges)if(e.r===r&&!seen.has(e)){
      seen.add(e)
      for(const l of roadsideLights(e)){posts++;assert.ok(!inside(l.x,l.z,r.open!),`${l.x} ${l.z}`)}
    }
  }
  assert.ok(posts>0)
  // Straight across at speed, over the mapped ring, on every heading.
  for(let a=0;a<6.28;a+=.52){
    const p=seat(2)
    Object.assign(p,{x:middle[0]-Math.sin(a)*24,z:middle[1]+Math.cos(a)*24,yaw:a,speed:14})
    p.y=world.ground(p.x,p.z,undefined,true)
    const before=p.contacts
    for(let i=0;i<150;i++){p.tick(1/60,1,0,false,false,true);assert.ok(Math.abs(p.y-world.ground(p.x,p.z,undefined,true))<.5,`thrown at ${a}`)}
    assert.equal(p.contacts,before);assert.ok(p.speed>14,`slowed at ${a}: ${p.speed}`)
  }
})
test('no road that ends inside the square leaves its worn edge there',()=>{
  // Green in the wear mask is a dusty rim, and a weak green in the ground mask is
  // a gravel fringe. In winter snow piles up on both.
  const cells=[...world.cells.values()].filter(c=>c.areas.some(a=>a.parking?.circles))
  assert.ok(cells.length)
  const masks=[
    {paint:paintWear,sheet:'#000000',rim:/^#00[1-9a-f]/},
    {paint:paintGround,sheet:'#00d01b',rim:/^#007/}
  ]
  for(const {paint,sheet,rim} of masks){
    let ends=0
    for(const cell of cells){
      const lot=cell.areas.find(a=>a.parking?.circles)!.p,within=(p:number[][])=>p.some(([x,z])=>inside(x,z,lot))
      const marks:{ink:string;p:number[][];fill:boolean}[]=[],state:Record<string,unknown>={}
      let p:number[][]=[]
      const g=new Proxy(state,{get:(o,k:string)=>k in o?o[k]:(...a:number[])=>{
        if(k==='beginPath')p=[]
        else if(k==='lineTo'||k==='moveTo')p.push(a)
        else if(k==='arc')p.push([a[0],a[1]])
        else if(k==='stroke'||k==='fill')marks.push({ink:String(o[k==='fill'?'fillStyle':'strokeStyle']),p,fill:k==='fill'})
        else if(k.startsWith('create'))return {addColorStop(){}}
        else if(k==='getImageData')return {data:new Uint8ClampedArray(4*a[2]*a[3])}
      }})
      paint(world,cell,0,{getContext:()=>g} as unknown as HTMLCanvasElement)
      const cleared=marks.findLastIndex(m=>m.fill&&m.ink===sheet&&lot.every((q,i)=>q[0]===m.p[i]?.[0]&&q[1]===m.p[i][1]))
      const rims=marks.flatMap((m,i)=>!m.fill&&rim.test(m.ink)&&within(m.p)?[i]:[])
      ends+=rims.length
      for(const i of rims)assert.ok(i<cleared,`${cell.i},${cell.j}: ${marks[i].ink} stays`)
      if(paint===paintWear)assert.ok(marks.findIndex(m=>m.ink==='#e00000c8')>cleared,'circles lie on the cleared sheet')
    }
    assert.ok(ends>0)
  }
})
test('circling sideways wins the crowd, in summer and on snow',()=>{
  for(const model of [0,2])for(const wet of [false,true]){
    const {g,events}=pilot({model,wet})
    assert.ok(g.best>=3,`${model} ${wet}: ${g.best}`)
    assert.ok(g.met[2]&&events.includes('lap'))
    assert.equal(g.over,'bored')
    assert.ok(g.elapsed>45&&g.elapsed<240,String(g.elapsed))
  }
})
test('changing direction holds the crowd longer than one endless circle',()=>{
  const same=pilot(),both=pilot({swap:1})
  assert.ok(both.events.includes('turned'))
  assert.ok(both.g.elapsed>same.g.elapsed*1.2,`${both.g.elapsed} ${same.g.elapsed}`)
  assert.ok(both.g.peaked);assert.ok(!same.g.peaked)
})
test('driving round without a slide earns nothing',()=>{
  const {g}=pilot({tap:false})
  assert.equal(g.longest,0)
  assert.ok(g.elapsed>=warmUp&&g.elapsed<warmUp+20,String(g.elapsed))
})
test('a contact breaks the run and, once the show is on, costs the crowd',()=>{
  const g=new Meet(),p={x:middle[0],z:middle[1],yaw:0,speed:8,side:5,driftingFor:1,contacts:4,drive:true}
  for(let i=0;i<300;i++){p.yaw+=.025;g.frame(1/60,p)}
  assert.ok(g.best>=1&&!g.warming&&!g.hits)
  const before=g.mood
  p.contacts++
  assert.equal(g.frame(1/60,p),'hit')
  assert.ok(before-g.mood>.1&&before-g.mood<.15&&g.streak===0&&!g.met[2]&&g.longest>2)
})
test('bumps before the first lap lose nobody',()=>{
  const g=new Meet(),p={x:middle[0],z:middle[1],yaw:0,speed:8,side:0,driftingFor:0,contacts:0,drive:true}
  const before=g.mood
  for(let t=0;t<30;t++){p.contacts++;for(let i=0;i<70;i++)g.frame(1/60,p)}
  assert.ok(!g.over&&g.warming&&g.hits>10&&g.mood===before,`${g.over} ${g.mood}`)
})
test('a slow beginner who follows the brake cue gets the laps',()=>{
  // Sees the cue late and presses for an uneven time. On a phone the brake
  // button also takes the gas away, and only works as a handbrake in a turn.
  for(const phone of [false,true])  for(const model of [0,2])for(const wet of [false,true])for(const react of [.2,.35,.5]){
    const p=seat(model),g=new Meet(),dt=1/60
    let seen=0,brake=0,n=0
    for(let t=0;t<30&&!g.over;t+=dt){
      seen=g.cue==='brake'?seen+dt:0
      if(seen>react&&brake<-.3)brake=.15+.05*(n++%5)
      brake-=dt
      const s=t>1?1:0,down=new Set(brake>0?['FootBrake']:[])
      p.tick(dt,phone&&brake>0?-1:1,s,false,phone?driftBrake(down,p.speed,s):brake>0,wet)
      g.frame(dt,p)
    }
    assert.ok(g.best>=3&&!g.over,`${phone?'phone':'keys'} ${model} ${wet} ${react}: ${g.best} ${g.over}`)
  }
})
test('a car pinned after a bump goes back to the start',()=>{
  const g=new Meet(),p={x:middle[0],z:middle[1],yaw:0,speed:8,side:0,driftingFor:0,contacts:0,drive:true}
  g.frame(1/60,p)
  // Standing still without a bump is the driver's own choice.
  p.speed=0
  for(let i=0;i<300;i++)assert.notEqual(g.frame(1/60,p),'stuck')
  p.contacts++
  const seen:unknown[]=[]
  for(let i=0;i<180;i++){const e=g.frame(1/60,p);if(e)seen.push(e);if(e==='stuck')p.yaw=3}
  assert.deepEqual(seen,['hit','stuck'])
  assert.ok(!g.over&&!g.longest)
})
const still={x:middle[0],z:middle[1],yaw:0,speed:8,side:0,driftingFor:0,contacts:0,drive:true}
test('leaving the square or the car during the warm-up puts the car back at the start',()=>{
  const walk=new Meet()
  walk.frame(1/60,still)
  assert.equal(walk.frame(1/60,{...still,drive:false}),'out')
  assert.ok(!walk.over&&walk.warming)
  // The new pose is not a spin.
  walk.frame(1/60,{...still,yaw:3});assert.equal(walk.longest,0)
  const road=new Meet(),away={...still,x:middle[0]+200}
  for(let i=0;i<480;i++)assert.equal(road.frame(1/60,away),undefined)
  assert.ok(!road.over&&road.cue==='back','there is time to turn round')
  const seen:unknown[]=[]
  for(let i=0;i<180;i++){const e=road.frame(1/60,road.cue||!seen.length?away:still);if(e)seen.push(e)}
  assert.deepEqual(seen,['astray']);assert.ok(!road.over&&!road.cue)
})
test('someone who keeps stepping out is let go after the warm-up',()=>{
  // Even if the car never moved: nobody is held behind the wheel.
  const g=new Meet(),p={...still,speed:0}
  let back=0,t=0
  for(;t<warmUp*2&&!g.over;t+=1/60)if(g.frame(1/60,{...p,drive:Math.round(t*60)%120!==0})==='out')back++
  assert.equal(g.over,'out');assert.ok(back>20&&t>warmUp-1&&t<warmUp+3,`${back} ${t}`)
})
test('once the show is on, leaving the square and leaving the car end the run apart',()=>{
  const shown=()=>{
    const g=new Meet(),p={...still,side:5,driftingFor:1}
    for(let i=0;i<300;i++){p.yaw+=.025;g.frame(1/60,p)}
    assert.ok(!g.warming);return g
  }
  const walk=shown();walk.frame(1/60,{...still,drive:false});assert.equal(walk.over,'out')
  const road=shown()
  for(let i=0;i<660;i++)road.frame(1/60,{...still,x:middle[0]+200})
  assert.equal(road.over,'left')
})
test('nothing counts until the car moves',()=>{
  const g=new Meet(),p={x:middle[0],z:middle[1],yaw:0,speed:0,side:0,driftingFor:0,contacts:0,drive:true}
  for(let i=0;i<600;i++)g.frame(1/60,p)
  assert.equal(g.elapsed,0);assert.ok(!g.over)
})
export {pilot}
