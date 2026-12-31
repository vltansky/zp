// Three friends and a neighbour at the next Dumka table use the real
// BroadcastChannel transport: each sees the other seated with a glass,
// replays a sip, and a toast from one reaches the other with a toast line.
// The renderer and the GLB are left out: a bone stand-in carries the pose.
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'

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
    const player={x:seat.x,y:world.height(seat.x,seat.z),z:seat.z,yaw:seat.yaw,drive:false,model:0,world,seat,cafe:seat}
    drink.sit(seat)
    cam.position.set(seat.x,seat.y+1,seat.z)
    window.ui={player,drink,atlas:{city},traffic:false,paused:false,release(){},toast(t){toasts.push(t)},company:()=>[]}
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
    const {page,errors}=await mount(context,source,{query:'',html:chatShell})
    const seat=await page.evaluate(i=>{const s=join(i);return {x:s.x,y:s.y,z:s.z,yaw:s.yaw}},index)
    return {page,errors,seat}
  }
  const friends=[await open(2),await open(1),await open(3)],next=await open(4)
  const all=[...friends,next]
  assert.ok(Math.hypot(friends[0].seat.x-next.seat.x,friends[0].seat.z-next.seat.z)<3.2)
  for(const tab of all){
    const others=all.filter(t=>t!==tab).map(t=>t.seat)
    await tab.page.waitForFunction(({others,count})=>{
      tick()
      const models=session.group.children.filter(o=>o.visible&&o.name!=='Cafe drink')
      const glasses=session.group.children.filter(o=>o.visible&&o.name==='Cafe drink')
      return ui.company().length===count&&glasses.length===others.length&&others.every(s=>
        models.some(o=>Math.hypot(o.position.x-s.x,o.position.z-s.z)<.01&&Math.abs(o.position.y-s.y+.82)<.01))
    },{others,count:tab===next?0:2},{timeout:10000})
  }
  const [host,...guests]=friends
  const point=[Math.round(host.seat.x),Math.round(host.seat.z)]
  assert.equal(await host.page.evaluate(p=>ui.crew.share(p),point),true)
  for(const {page} of guests){
    await page.waitForFunction(()=>!!ui.crew.offered())
    assert.deepEqual(await page.evaluate(()=>ui.crew.offered(true).point),point)
    assert.equal(await page.evaluate(()=>ui.crew.offered()),undefined)
  }
  assert.equal(await next.page.evaluate(()=>ui.crew.offered()),undefined)
  await host.page.evaluate(()=>{ui.drink.sip();tick()})
  for(const {page} of guests){
    await page.waitForFunction(()=>{
      tick()
      return session.group.children.some(o=>o.name==='Cafe drink'&&o.position.y>ui.drink.seat.cup[1]+.2)
    },null,{timeout:5000})
  }
  for(const {page} of all)await page.evaluate(()=>{for(let i=0;i<12;i++)tick()})
  await host.page.evaluate(()=>{ui.drink.cheer();ui.toastTogether();tick()})
  for(const {page} of guests){
    await page.waitForFunction(()=>{tick();return toasts.some(t=>t.endsWith(': Будьмо!'))},null,{timeout:5000})
  }
  // Answer the existing toast. Only these two receive the refill.
  assert.equal(await guests[0].page.evaluate(()=>{
    if(!ui.drink.cheer())return false
    const matched=ui.toastTogether()
    tick()
    return matched
  }),true)
  await host.page.waitForFunction(()=>{tick();return toasts.some(t=>t.startsWith('Будьмо разом'))})
  assert.equal(await host.page.evaluate(()=>{for(let i=0;i<10;i++)tick();return ui.drink.level}),1)
  await guests[1].page.waitForFunction(()=>toasts.filter(t=>t.endsWith(': Будьмо!')).length===2)
  await host.page.evaluate(()=>{ui.player.seat=undefined;ui.player.x+=1;tick()})
  for(const {page} of [...guests,next]){
    await page.waitForFunction(()=>{
      tick()
      return session.group.children.filter(o=>o.visible&&o.name==='Cafe drink').length===2
    },null,{timeout:5000})
    assert.equal(await page.evaluate(()=>ui.company().length),page===next.page?0:1)
    // The maps mark everyone, wherever they are.
    assert.deepEqual(await page.evaluate(()=>ui.others().map(o=>[typeof o.name,Number.isFinite(o.x+o.y+o.z+o.yaw),o.drive])),Array(3).fill(['string',true,false]))
    assert.equal(await page.evaluate(()=>toasts.filter(t=>t.endsWith(': Будьмо!')).length),page===next.page?0:page===guests[1].page?2:1)
  }
  assert.deepEqual(all.flatMap(t=>t.errors),[])
  console.log('PASS three at Dumka and a neighbouring table: poses, sip, toast, company, stand up')
})
