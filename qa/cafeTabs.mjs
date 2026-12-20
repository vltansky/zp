// Two tabs of one browser sit at the same Dumka table over the real
// BroadcastChannel transport: each sees the other seated with a glass,
// replays a sip, and a toast from one reaches the other with a toast line.
// The renderer and the GLB are left out: a bone stand-in carries the pose.
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import * as T from 'three'
  import city from './data/city.json'
  import {World} from './src/geography.ts'
  import {multiplayer} from './src/multiplayer.ts'
  import {cafeSeats} from './src/cafeSeats.ts'
  import {cafeDrink} from './src/cafeDrink.ts'
  const world=new World(city)
  const dumka=cafeSeats(world).filter(s=>s.venue==='Думка')
  // A stand-in armature with every bone the seated pose aims.
  const body=new T.Group(),bone=(name,parent,x,y,z)=>{const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b}
  const pelvis=bone('pelvis',body,0,.92,0),neck=bone('neck_01',bone('spine_01',pelvis,0,.3,0),0,.25,0)
  bone('head',neck,0,.12,0)
  for(const [side,s] of [['_l',1],['_r',-1]]){
    bone('foot'+side,bone('calf'+side,bone('thigh'+side,pelvis,.1*s,-.05,0),0,-.42,0),0,-.43,0)
    bone('middle_01'+side,bone('hand'+side,bone('lowerarm'+side,bone('upperarm'+side,neck,.18*s,-.02,0),0,-.28,0),0,-.25,0),0,-.08,0)
  }
  const clips=['Idle','Walk','Run'].map(n=>new T.AnimationClip(n,1,[]))
  const cam=new T.PerspectiveCamera(65,2,.1,100)
  const crowd={guests(){},follow(){},forget(){},receive(){},snapshot(){},host:undefined}
  window.toasts=[]
  window.join=index=>{
    const seat=dumka[index],drink=cafeDrink()
    const player={x:seat.x,y:world.height(seat.x,seat.z),z:seat.z,yaw:seat.yaw,drive:false,model:0,world,seat}
    drink.sit(seat)
    cam.position.set(seat.x,seat.y+1,seat.z)
    window.ui={player,drink,traffic:false,paused:false,release(){},toast(t){toasts.push(t)},company:()=>[]}
    window.scene=new T.Scene()
    window.session=multiplayer(ui,crowd,scene,cam,[new T.Group()],body,clips,()=>false)
    let now=0
    window.tick=()=>{drink.frame(.25,seat.yaw,0);session.frame(.25,now+=300,true)}
    tick()
    return seat
  }
`
await withBrowser(async browser=>{
  const context=await browser.newContext({viewport:{width:640,height:360}})
  const open=async index=>{
    const {page,errors}=await mount(context,source,{query:''})
    const seat=await page.evaluate(i=>{const s=join(i);return {x:s.x,z:s.z,yaw:s.yaw}},index)
    return {page,errors,seat}
  }
  const a=await open(0),b=await open(1)
  // The two chairs of one table face each other across 1.36 m.
  assert.ok(Math.abs(Math.hypot(a.seat.x-b.seat.x,a.seat.z-b.seat.z)-1.36)<.01)
  const remote=(page,seat)=>page.waitForFunction(seat=>{
    tick()
    const people=session.group.children.filter(o=>o.type!=='Group'||o.name!=='Cafe drink')
    const glass=session.group.children.find(o=>o.name==='Cafe drink')
    return people.some(o=>Math.hypot(o.position.x-seat.x,o.position.z-seat.z)<.01)&&glass?.visible
  },seat,{timeout:5000})
  await remote(a.page,b.seat)
  await remote(b.page,a.seat)
  // A sip in one tab lifts the copy of that glass in the other.
  await a.page.evaluate(()=>{ui.drink.sip();tick()})
  await b.page.waitForFunction(()=>{tick();return session.group.children.find(o=>o.name==='Cafe drink').position.y>ui.drink.seat.cup[1]+.2},null,{timeout:5000})
  // A toast from across the table reaches the other player.
  await a.page.evaluate(()=>{for(let i=0;i<12;i++)tick();ui.drink.cheer();tick()})
  await b.page.waitForFunction(()=>{tick();return toasts.some(t=>t.endsWith(': Будьмо!'))},null,{timeout:5000})
  const names=await b.page.evaluate(()=>ui.company())
  assert.equal(names.length,1)
  // Standing up clears the seat for the other tab.
  await a.page.evaluate(()=>{ui.player.seat=undefined;ui.player.x+=1;tick()})
  await b.page.waitForFunction(()=>{tick();return ui.company().length===0&&!session.group.children.find(o=>o.name==='Cafe drink')?.visible},null,{timeout:5000})
  assert.deepEqual([...a.errors,...b.errors],[])
  console.log('PASS two tabs seated at Dumka: glass, sip, toast, company, stand up')
})
