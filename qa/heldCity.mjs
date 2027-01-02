// A short outage must not empty the street. The real multiplayer client and its
// actors run here on a stopped page clock against sockets this file controls:
// a drop within one room, a restarted relay with other names, players coming
// back one by one, nobody coming back, and a shared ride through each.
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {bundle,chatShell} from './mount.mjs'

const script=await bundle(`
  import * as T from 'three'
  import {multiplayer} from './src/multiplayer.ts'
  import {DamageScene} from './src/damageScene.ts'
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1.6,.1,2000)
  cam.position.set(0,3,20);cam.lookAt(0,1,0);cam.updateMatrixWorld()
  const box=()=>new T.Mesh(new T.BoxGeometry(2,1,4),new T.MeshStandardMaterial())
  const cars=[0,1,2,3,4].map(()=>{const g=new T.Group();g.add(box());return g})
  const player={x:0,y:0,z:0,yaw:0,view:0,speed:0,side:0,vertical:0,steer:0,skid:0,drive:false,model:0,
    damage:new DamageScene(()=>{}),
    board(model){this.drive=true;this.model=model},
    carry(dt,to,speed){Object.assign(this,to);this.speed=speed},
    toggle(){this.drive=!this.drive}}
  window.player=player
  window.ui={player,atlas:{},traffic:false,photo:{active:false},release(){},mode(){},toast(){},pictureLost:()=>false}
  window.guests=0
  window.session=multiplayer(ui,{follow(){},guests(list){guests=list.length},forget(){},receive(){}},
    scene,cam,cars,new T.Group(),[],()=>false)
  window.shown=()=>session.group.children.filter(o=>o.visible)
    .map(o=>({id:o.id,x:o.position.x,z:o.position.z})).sort((a,b)=>a.x-b.x)
  window.tags=()=>[...document.querySelectorAll('.cityTag')].filter(t=>!t.hidden).map(t=>t.lastChild.textContent).sort()
`)

const car=(name,x,more={})=>({name,pose:{type:'pose',x,y:0,z:0,yaw:0,model:1,seq:1,sent:0,jump:false,...more}})
const sign={type:'strike',kind:'sign',x:12,z:6,angle:0,power:10},bin={...sign,kind:'bin',x:15}

async function city(browser){
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="zp-relay" content="wss://relay.invalid/">'+chatShell+'<select id="model"><option>0<option>1</select>'}))
  await page.goto('https://www.vltansky.com/zp/')
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.evaluate(()=>{
    window.Worker=class{constructor(){throw Error('no workers')}}
    window.fetch=async()=>{throw Error('offline')}
    Math.random=()=>.5
    window.sockets=[]
    window.WebSocket=class{
      static OPEN=1
      readyState=1;bufferedAmount=0;sent=[]
      constructor(url){this.url=url;sockets.push(this)}
      send(raw){if(raw!=='ping')this.sent.push(JSON.parse(raw))}
      close(){this.readyState=3}
    }
    window.say=e=>sockets.at(-1).onmessage({data:JSON.stringify(e)})
  })
  await page.addScriptTag({content:script})
  await page.evaluate(()=>document.querySelector('#cityMenu')?.close())
  const seen=()=>page.evaluate(()=>({cars:shown(),tags:tags()}))
  // Every frame is looked at: one empty frame is the flash this check is about.
  const run=async(ms,look)=>{
    for(let t=0;t<ms;t+=50){
      await page.clock.runFor(50)
      await page.evaluate(()=>{player.damage.frame(player);session.frame(.05,performance.now(),true)})
      if(look)look(await seen(),t+50)
    }
  }
  return {page,errors,seen,run,
    say:e=>page.evaluate(e=>say(e),e),
    welcome:(name,roomId,roster,damage=[])=>page.evaluate(e=>say(e),
      {type:'welcome',name,roomId,roster:[{name},...roster],chat:true,stream:true,damage}),
    drop:(code=1006)=>page.evaluate(code=>sockets.at(-1).onclose({code,reason:''}),code),
    sockets:()=>page.evaluate(()=>sockets.length),
    damage:()=>page.evaluate(()=>player.damage.snapshot().map(h=>h.kind).sort()),
    done:async()=>{assert.deepEqual(errors,[]);await page.close()}}
}
const ids=s=>s.cars.map(c=>c.id)

// One phone loses the network for a moment: the same people, the same names.
async function sameRoom(browser){
  const c=await city(browser)
  await c.welcome('Гість 1','a',[car('Гість 2',-4),car('Гість 3',4)],[sign])
  await c.run(300)
  // Гість 2 is driving north at 10 m/s when the line goes.
  for(let i=1;i<=6;i++){
    await c.say({...car('Гість 2',-4,{z:-i*.5,seq:1+i,sent:i*50}).pose,name:'Гість 2'})
    await c.run(50)
  }
  const before=await c.seen()
  assert.equal(before.cars.length,2)
  assert.equal(await c.page.evaluate(()=>guests),2)
  await c.drop()
  // Only a picture is left: nobody to count, hit, write to or board.
  assert.deepEqual(await c.page.evaluate(()=>[ui.room.names,ui.others(),guests,player.peerOverlap(),ui.crew.available()]),[[],[],0,false,false])
  assert.deepEqual(await c.damage(),['sign'],'the street stays broken')
  let far=0
  await c.run(150,s=>{
    assert.deepEqual(ids(s),ids(before),'the same cars in every frame')
    assert.deepEqual(s.tags,['Гість 2','Гість 3'])
    far=Math.max(far,Math.abs(s.cars[0].z-before.cars[0].z))
  })
  assert.equal(await c.sockets(),2,'the first retry keeps its time')
  await c.run(1500,s=>{far=Math.max(far,Math.abs(s.cars[0].z-before.cars[0].z))})
  assert.ok(far>.5&&far<7,`the car rolls to a stop, not on: ${far}`)
  // Гість 3 left meanwhile, Гість 4 is new, and the sign was mended.
  let last=(await c.seen()).cars[0].z
  await c.welcome('Гість 1','a',[car('Гість 2',-4,{z:-14,seq:40,sent:9000}),car('Гість 4',8)],[bin])
  await c.run(400,s=>{
    const mine=s.cars.find(o=>o.id===before.cars[0].id)
    assert.ok(mine,'the returning car is the one already drawn')
    assert.ok(Math.abs(mine.z-last)<2.5,`no leap: ${mine.z-last}`)
    last=mine.z
  })
  assert.deepEqual(await c.page.evaluate(()=>ui.room.names),['Гість 1','Гість 2','Гість 4'])
  await c.run(4000)
  const after=await c.seen()
  assert.deepEqual(after.tags,['Гість 2','Гість 4'],'whoever left is gone')
  assert.equal(after.cars.length,2)
  assert.ok(Math.abs(after.cars[0].z+14)<.3)
  assert.deepEqual(await c.damage(),['bin','sign'],'mended later, out of sight')
  await c.page.evaluate(()=>{player.x=500})
  await c.run(100)
  assert.deepEqual(await c.damage(),['bin'])
  await c.done()
}

// The relay restarted: the room is new, names are dealt again, and players
// return over several seconds.
async function restart(browser){
  const c=await city(browser)
  await c.welcome('Гість 1','a',[car('Гість 2',-8),car('Гість 3',0,{model:2,nick:'Оля'}),car('Гість 4',8,{model:3})],[sign])
  await c.run(300)
  const [a,b,d]=ids(await c.seen())
  assert.equal(new Set([a,b,d]).size,3)
  await c.drop()
  await c.run(500,s=>assert.equal(s.cars.length,3))
  await c.welcome('Гість 3','b',[])
  assert.deepEqual(await c.page.evaluate(()=>ui.room.names),['Гість 3'],'held players are not in the list')
  await c.run(300,s=>assert.equal(s.cars.length,3,'an almost empty roster removes nobody at once'))
  // Now 'Гість 2' is Оля, and 'Гість 4' is the first driver.
  await c.say({type:'join',name:'Гість 2'})
  await c.say({...car('Гість 2',1,{model:2,nick:'Оля'}).pose,name:'Гість 2'})
  await c.run(200,s=>assert.deepEqual(ids(s),[a,b,d],'one car each, the same ones'))
  await c.say({type:'join',name:'Гість 4'})
  await c.say({...car('Гість 4',-7).pose,name:'Гість 4'})
  await c.run(200,s=>assert.deepEqual(ids(s),[a,b,d]))
  // A stranger under an old name, far away, takes nobody's car.
  await c.say({type:'join',name:'Гість 5'})
  await c.say({...car('Гість 5',60,{model:3}).pose,name:'Гість 5'})
  await c.run(100)
  assert.ok(!(await c.seen()).cars.some(o=>o.id===d&&o.x>40))
  assert.ok((await c.seen()).cars.length<=3,'never more bodies than before the outage')
  await c.run(4000)
  const after=await c.seen()
  assert.deepEqual(after.cars.map(o=>Math.round(o.x)),[-7,1,60])
  assert.deepEqual(ids(after).slice(0,2),[a,b])
  await c.done()
}

// Whoever drove on through the outage is a street away by now. Their car closes
// the distance in view, both with exact motion (`go`) and without it.
async function droveOn(browser){
  for(const go of [undefined,[13,0,0,0]]){
    const c=await city(browser),pose=(z,seq)=>car('Гість 2',-4,{z,seq,sent:seq*50,...go&&{go}})
    await c.welcome('Гість 1','a',[pose(0,1)])
    let z=0,seq=1
    const drive=async(ms,look)=>{
      for(let t=0;t<ms;t+=50){
        await c.say({...pose(z-=.65,++seq).pose,name:'Гість 2'})
        await c.run(50,look)
      }
    }
    await drive(500)
    const [{id,z:held}]=(await c.seen()).cars
    let last=held
    const steady=s=>{
      assert.deepEqual(ids(s),[id],'the same car in every frame')
      assert.ok(Math.abs(s.cars[0].z-last)<8,`no leap: ${s.cars[0].z-last}`)
      last=s.cars[0].z
    }
    await c.drop()
    await c.run(2500,steady)
    z-=32.5;seq+=50
    assert.ok(last-z>24,'farther than an ordinary correction')
    await c.welcome('Гість 1','a',[pose(z,seq)])
    await drive(2500,steady)
    assert.ok(Math.abs(last-z)<3,`caught up: ${last-z}`)
    await c.done()
  }
}

async function noReturn(browser){
  const c=await city(browser)
  await c.welcome('Гість 1','a',[car('Гість 2',-4),car('Гість 3',4)],[sign])
  await c.run(300)
  await c.drop()
  const counts=[]
  // The retries fail as well, and must not extend the limit.
  await c.run(4000,(s,t)=>counts.push([t,s.cars.length]))
  assert.ok(counts.every(([t,n])=>t<2950?n===2:t<=3050||n===0),JSON.stringify(counts))
  assert.deepEqual(await c.damage(),[])
  assert.deepEqual((await c.seen()).tags,[])
  await c.done()
  // Nothing is held when there is nothing to come back to.
  for(const code of [4001,4002,4003,4005]){
    const c=await city(browser)
    await c.welcome('Гість 1','a',[car('Гість 2',-4)],[sign])
    await c.run(200)
    await c.drop(code)
    await c.run(50)
    assert.equal((await c.seen()).cars.length,0,`code ${code} clears at once`)
    assert.deepEqual(await c.damage(),[])
    await c.done()
  }
  for(const leave of ["document.querySelector('#connection').click()","window.dispatchEvent(new Event('pagehide'))","session.jump()"]){
    const c=await city(browser)
    await c.welcome('Гість 1','a',[car('Гість 2',-4)],[sign])
    await c.run(200)
    await c.drop()
    await c.run(50)
    assert.equal((await c.seen()).cars.length,1)
    await c.page.evaluate(leave)
    await c.run(50)
    assert.equal((await c.seen()).cars.length,0,leave)
    await c.done()
  }
}

// Another server is another set of people: nobody from the old one is held,
// neither on a live connection nor while a lost one waits for its next try.
async function otherServer(browser){
  for(const lost of [false,true]){
    const c=await city(browser)
    await c.page.evaluate(()=>{window.fetch=async()=>({ok:true,json:async()=>({seats:200,online:[2,1]})})})
    await c.say({type:'welcome',name:'Гість 1',roomId:'a',roster:[{name:'Гість 1'},car('Гість 2',-4)],chat:true,stream:true,cities:true,damage:[sign]})
    await c.run(200)
    await c.page.evaluate(()=>document.querySelector('#cityServer').click())
    await c.run(50)
    if(lost){
      await c.drop()
      await c.run(20)
      assert.equal((await c.seen()).cars.length,1)
    }
    const before=await c.sockets()
    await c.page.evaluate(()=>document.querySelector('#servers [data-city="2"]').click())
    assert.equal(await c.sockets(),before+1,'the move does not wait')
    assert.match(await c.page.evaluate(()=>String(sockets.at(-1).url)),/[?&]city=2\b/)
    await c.run(50)
    assert.equal((await c.seen()).cars.length,0,'the old server is gone at once')
    assert.deepEqual(await c.damage(),[])
    await c.say({type:'welcome',name:'Гість 1',roomId:'b',city:2,roster:[{name:'Гість 1'},car('Гість 2',9)],chat:true,stream:true,cities:true,damage:[]})
    await c.run(200)
    assert.deepEqual((await c.seen()).cars.map(o=>Math.round(o.x)),[9])
    await c.done()
  }
}

// A tab left in the background gives its seat on a nearly full server to
// others, and the player is home again, under the same key, on coming back.
async function idleTab(browser){
  const c=await city(browser)
  const crowd=Array.from({length:189},(_,i)=>({name:'Гість '+(i+2)}))
  const here=(more)=>({type:'welcome',name:'Гість 1',chat:true,stream:true,cities:true,damage:[],...more})
  await c.page.evaluate(()=>{window.fetch=async()=>({ok:true,json:async()=>({seats:200,online:[189,20,0,0,0,0,0,0,0,1]})})})
  await c.say(here({roomId:'a',resume:'home',roster:[{name:'Гість 1'},car('Гість 2',-4),...crowd.slice(1)]}))
  await c.run(200)
  const look=hidden=>c.page.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  const wait=async ms=>{
    for(let t=0;t<ms;t+=10000){
      await c.page.evaluate(()=>sockets.at(-1).onmessage({data:'pong'}))
      await c.page.clock.runFor(10000)
    }
  }
  const url=()=>c.page.evaluate(()=>new URL(sockets.at(-1).url).searchParams.toString())
  await look(true)
  await wait(170000)
  assert.equal(await c.sockets(),1,'a short absence costs nothing')
  await wait(20000)
  assert.equal(await c.sockets(),2)
  assert.match(await url(),/city=10\b/)
  assert.doesNotMatch(await url(),/resume/)
  await c.say(here({roomId:'j',city:10,resume:'10-x',roster:[{name:'Гість 1'}]}))
  await wait(300000)
  assert.equal(await c.sockets(),2,'waiting is quiet')
  await look(false)
  await c.run(100)
  assert.equal(await c.sockets(),3)
  assert.match(await url(),/city=1&resume=home$/)
  await c.say(here({roomId:'a',resume:'home',roster:[{name:'Гість 1'},car('Гість 2',9)]}))
  await c.run(200)
  assert.deepEqual((await c.seen()).cars.map(o=>Math.round(o.x)),[9])
  await c.done()
}

// Nobody touches the game: the others read it by the name, then the seat is
// free, and a press on the note leads home.
async function steppedAway(browser){
  const c=await city(browser)
  const here=(more)=>({type:'welcome',name:'Гість 1',chat:true,stream:true,cities:true,damage:[],...more})
  const sent=()=>c.page.evaluate(()=>sockets.at(-1).sent.filter(m=>m.type==='pose').at(-1))
  const wait=async(ms,frames=true)=>{
    for(let t=0;t<ms;t+=10000){
      await c.page.evaluate(()=>sockets.at(-1).onmessage({data:'pong'}))
      await c.page.clock.runFor(10000)
      if(frames)await c.page.evaluate(()=>session.frame(.05,performance.now(),true))
    }
  }
  const mark=v=>Math.abs((v*1000%1)-.613)<1e-4
  await c.say(here({roomId:'a',city:2,resume:'2-home',roster:[{name:'Гість 1'},car('Гість 2',-4),car('Гість 3',4)]}))
  await c.run(200)
  await c.say({...car('Гість 2',-3.999387,{z:.000613,seq:2,sent:50}).pose,name:'Гість 2'})
  await c.run(100)
  assert.deepEqual((await c.seen()).tags,['Гість 2 · відійшов','Гість 3'])
  assert.deepEqual(await c.page.evaluate(()=>[...ui.room.away]),['Гість 2'])
  await c.say({...car('Гість 2',-4,{seq:3,sent:100}).pose,name:'Гість 2'})
  await c.run(100)
  assert.deepEqual((await c.seen()).tags,['Гість 2','Гість 3'])
  await wait(160000)
  assert.ok(!mark((await sent()).x)&&!await c.page.evaluate(()=>ui.away()))
  await wait(30000)
  assert.ok(mark((await sent()).x)&&mark((await sent()).z)&&await c.page.evaluate(()=>ui.away()))
  await c.page.keyboard.press('KeyW')
  await c.run(100)
  assert.ok(!mark((await sent()).x),'a key brings the player back at once')
  // The same from a hidden tab, which draws no frames.
  const look=hidden=>c.page.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  await look(true)
  const {seq}=await sent()
  await wait(200000,false)
  assert.ok(mark((await sent()).x))
  assert.equal((await sent()).seq,seq+1,'told once')
  await look(false)
  await c.run(100)
  assert.ok(!mark((await sent()).x))
  await wait(890000)
  assert.equal(await c.page.locator('#awayNote').count(),0)
  await wait(20000)
  assert.equal(await c.page.evaluate(()=>sockets.at(-1).readyState),3)
  assert.deepEqual([await c.page.locator('#awayNote[open]').count(),await c.page.evaluate(()=>ui.paused),(await c.seen()).cars.length],[1,true,0])
  await c.page.clock.runFor(60000)
  assert.equal(await c.sockets(),1,'nothing reconnects by itself')
  // Leaving the page under the note and coming back by the browser's arrow.
  await c.page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
  })
  await c.page.clock.runFor(60000)
  assert.deepEqual([await c.sockets(),await c.page.locator('#awayNote[open]').count()],[1,1],'the note alone leads back')
  await c.page.evaluate(()=>{window.leaked=0;window.addEventListener('keydown',()=>leaked++)})
  await c.page.keyboard.press('KeyF')
  await c.page.locator('#awayNote').waitFor({state:'detached'})
  await c.run(100)
  assert.equal(await c.sockets(),2)
  assert.match(await c.page.evaluate(()=>String(sockets.at(-1).url)),/city=2&resume=2-home$/)
  assert.deepEqual(await c.page.evaluate(()=>[leaked,ui.paused,document.querySelectorAll('#awayNote').length]),[0,false,0])
  await c.done()
}

// In somebody's car: the seat is kept for the outage and survives only when the
// same driver is still there under the same name.
async function passenger(browser){
  for(const [room,driver,stays] of [['a',true,true],['a',false,false],['b',true,false]]){
    const c=await city(browser)
    await c.welcome('Гість 1','a',[car('Гість 2',2)])
    await c.run(300)
    await c.page.evaluate(()=>ui.rides.board())
    assert.equal(await c.page.evaluate(()=>player.drive&&!!player.ride),true)
    await c.run(100)
    await c.drop()
    await c.run(500)
    assert.equal(await c.page.evaluate(()=>!!player.ride),true,'nobody is thrown out at the first moment')
    const at=await c.page.evaluate(()=>{player.ride.step(.05);return player.x})
    assert.ok(Math.abs(at-2)<1)
    await c.welcome('Гість 1',room,driver?[car('Гість 2',2,{seq:9})]:[])
    await c.run(300)
    assert.equal(await c.page.evaluate(()=>!!player.ride),stays,`${room} ${driver}`)
    // Whoever is left with the car sees one car there, not two.
    assert.equal((await c.seen()).cars.length,room==='b'?1:0)
    await c.done()
  }
  // Nobody answers: after the limit the car is the passenger's own.
  const alone=await city(browser)
  await alone.welcome('Гість 1','a',[car('Гість 2',2)])
  await alone.run(300)
  await alone.page.evaluate(()=>ui.rides.board())
  await alone.run(100)
  await alone.drop()
  await alone.run(2800)
  assert.equal(await alone.page.evaluate(()=>!!player.ride),true)
  await alone.run(400)
  assert.deepEqual(await alone.page.evaluate(()=>[!!player.ride,player.drive]),[false,true])
  assert.equal((await alone.seen()).cars.length,0)
  await alone.done()
  const c=await city(browser)
  await c.welcome('Гість 1','a',[car('Гість 2',2)])
  await c.run(300)
  await c.drop()
  await c.run(100)
  await c.page.evaluate(()=>ui.rides.board())
  assert.equal(await c.page.evaluate(()=>!!player.ride),false,'a held car takes no passengers')
  await c.done()
}

const failed=[]
await withBrowser(async browser=>{
  for(const scene of [sameRoom,restart,droveOn,noReturn,otherServer,idleTab,steppedAway,passenger])
    try{await scene(browser);console.log(scene.name,'ok')}
    catch(e){failed.push(scene.name);console.error(scene.name,e)}
})
assert.deepEqual(failed,[])
