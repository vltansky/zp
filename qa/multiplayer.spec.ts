import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,endpoint} from '../src/cityWire.ts'
import {surveyCity as city} from './surveyCity.ts'
import {surveyWorld} from './surveyWorld.ts'

test('every destination and driving mode can be relayed without copying client identity',()=>{
  for(const {p:[x,z]} of city.places)for(const model of [-1,0,1,2,3,4]){
    const pose={type:'pose',x,z,y:80,yaw:0,model,seq:1,jump:false}
    assert.deepEqual(decode(JSON.stringify({...pose,name:'spoof'})),pose)
  }
})
test('reject malformed movement and control characters, preserve Ukrainian and plain markup',()=>{
  const message=(text:string)=>JSON.stringify({type:'chat',id:1,text})
  for(const bad of ['{','null','{}',message(' '),message('x'.repeat(141)),message('a\nb'),message('\u202e'),JSON.stringify({type:'pose',model:55})])assert.equal(decode(bad),null)
  assert.deepEqual(decode(message(' Привіт <b> ')),{type:'chat',id:1,text:'Привіт <b>'})
})
test('isolated routes never dial the public relay',()=>{
  for(const url of ['file:///game.html','https://site/zp/?qa','https://site/zp/?reference','https://site/zp/?qa&multiplayer=local'])
    assert.equal(endpoint(new URL(url),'wss://relay.test/'),undefined)
  assert.equal(endpoint(new URL('http://localhost:5193/zp/?qa&multiplayer=local'),''),'ws://127.0.0.1:8787/')
})

test('a configured city connects from Play without a room and ignores benchmark and viewpoint links',()=>{
  const host='wss://relay.test/'
  for(const path of ['/zp','/zp/','/zp/index.html']){
    const game=new URL(path,'https://site.test')
    assert.equal(endpoint(game,host),host)
    for(const suffix of ['?benchmark=qa','?benchmark=qa&mobile=1','#arch-afina']){
      assert.equal(endpoint(new URL(path+suffix,game),host),undefined,suffix)
    }
  }
})

test('the automatic city preview permits plain sockets only on loopback',()=>{
  const local='ws://127.0.0.1:8787/'
  assert.equal(endpoint(new URL('http://127.0.0.1:5193/zp/'),local),local)
  assert.equal(endpoint(new URL('https://site.test/zp/'),local),undefined)
  assert.equal(endpoint(new URL('http://localhost:5193/zp/?qa'),local),undefined)
})

test('the shipped game joins one relay only from its production origins',async()=>{
  const {readFile}=await import('node:fs/promises')
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8')
  const host=html.match(/<meta name="zp-relay" content="([^"]+)"/)?.[1]
  assert.equal(host,'wss://zp-multiplayer.vl-tansky.workers.dev/')
  const {configuredCity}=await import('../src/cityWire.ts')
  for(const path of ['/zp','/zp/','/zp/index.html']){
    for(const origin of ['https://vltansky.com','https://www.vltansky.com','https://mistoua.com']){
      const url=new URL(path,origin)
      assert.equal(endpoint(url,configuredCity(url,host)),host)
    }
    for(const origin of ['http://localhost:5193','https://elsewhere.test','https://vltansky.com:4000']){
      assert.equal(configuredCity(new URL(path,origin),host),'')
    }
  }
})

test('the player count follows Ukrainian plural rules',async()=>{
  const {players}=await import('../src/cityHud.ts')
  const cases:[number,string][]=[[0,'гравців'],[1,'гравець'],[2,'гравці'],[3,'гравці'],[4,'гравці'],[5,'гравців'],[11,'гравців'],
    [12,'гравців'],[14,'гравців'],[21,'гравець'],[22,'гравці'],[25,'гравців'],[101,'гравець'],[111,'гравців'],[112,'гравців'],[122,'гравці']]
  for(const [n,word] of cases)assert.equal(players(n),n+' '+word)
})

test('the HUD names the shared city and a separate action to leave it',async()=>{
  const {hud}=await import('../src/cityHud.ts')
  const online=hud('online',2,'Гість 3')
  assert.equal(online.status,'Онлайн · 2 гравці')
  assert.equal(online.name,'Гість 3')
  assert.equal(online.action,'У соло')
  assert.ok(online.online&&online.tone==='online')
  // Only the button may mention solo while the city is live or still dialling.
  for(const link of ['online','connecting','reconnecting','tabs'] as const){
    const view=hud(link,1,'Гість 1')
    assert.doesNotMatch(view.status,/[Сс]оло/,link)
    assert.equal(view.action,'У соло',link)
  }
  const solo=hud('solo')
  assert.equal(solo.status,'Соло')
  assert.equal(solo.action,'У місто')
  assert.ok(!solo.online&&solo.tone==='offline'&&!solo.name)
  assert.equal(hud('outdated').action,'Оновити')
  for(const link of ['full','noTabs'] as const)assert.equal(hud(link).action,'Повторити')
  assert.equal(hud('tabs',1).online,false,'a lone tab has nobody to chat with')
})

test('the online count follows welcome, join and leave',async()=>{
  const {hud,roster}=await import('../src/cityHud.ts')
  const peers=new Map<string,number>()
  const label=()=>hud('online',peers.size,'Гість 4').status
  roster(peers,{type:'welcome',name:'Гість 4',roster:[{name:'Гість 1'},{name:'Гість 2'}]},'Гість 4')
  assert.equal(label(),'Онлайн · 3 гравці')
  for(const name of ['Гість 5','Гість 6'])roster(peers,{type:'join',name},'Гість 4')
  assert.equal(label(),'Онлайн · 5 гравців')
  peers.set('Гість 5',7)
  roster(peers,{type:'join',name:'Гість 5'},'Гість 4')
  assert.equal(peers.get('Гість 5'),7,'a repeated join keeps the chat order')
  for(const name of ['Гість 1','Гість 2','Гість 6','Гість 9'])roster(peers,{type:'leave',name},'Гість 4')
  assert.equal(label(),'Онлайн · 2 гравці')
  roster(peers,{type:'leave',name:'Гість 5'},'Гість 4')
  assert.equal(label(),'Онлайн · 1 гравець')
  assert.equal(roster(peers,{type:'pose',name:'Гість 8'},'Гість 4'),false)
  assert.equal(peers.size,1)
})

test('players parked at the shared opening take separate bays on the road',async()=>{
  const {World}=await import('../src/geography.ts')
  const {Player}=await import('../src/motion.ts')
  const {spawnSlot,spawnSlots,occupied}=await import('../src/spawnSlots.ts')
  const {readFileSync}=await import('node:fs')
  const world=surveyWorld.world
  const p=new Player(world)
  p.place(world.city.places.find(place=>place.id==='april')!)
  assert.ok(p.toggle('opening'))
  // Solo and QA keep this surveyed pose. Only multiplayer guests move off it.
  assert.deepEqual([p.x,p.z].map(v=>+v.toFixed(2)),[69.03,-478.04])
  const origin={x:p.x,z:p.z,yaw:p.yaw}
  const slots=spawnSlots(p,origin)
  assert.equal(slots.length,12,'one bay for each of the relay seats')
  assert.deepEqual(slots[0],origin)
  assert.equal(spawnSlot(slots,[]),slots[0],'the first player keeps the usual spawn')
  const y=world.ground(p.x,p.z,p.y,true)
  for(const [i,s] of slots.entries()){
    assert.equal(s.yaw,origin.yaw,'every car faces down the carriageway')
    const {edge,d}=world.street(s.x,s.z,false,true)
    assert.equal(edge?.r.name,'Соборний проспект')
    assert.ok(d<=edge!.r.w/2-1.05,'the body stays inside the kerbs at '+i)
    assert.ok(p.free(s.x,s.z,true,s.yaw),'blocked at '+i)
    assert.ok(Math.abs(world.ground(s.x,s.z,y,true)-y)<.5,'level with the origin at '+i)
    for(const t of slots.slice(i+1)){
      const gap=Math.hypot(s.x-t.x,s.z-t.z)
      assert.ok(gap>=3.3,'bays overlap '+gap)
      assert.ok(!occupied(s,[t]),'neighbouring bays never count as taken')
    }
  }
  // Each later guest takes the nearest free bay, ending at a full room.
  const taken:typeof slots=[]
  for(let i=0;i<slots.length;i++){
    const slot=spawnSlot(slots,taken)
    assert.equal(slot,slots[i])
    taken.push(slot)
  }
  assert.equal(spawnSlot(slots,taken),slots[0],'a full room falls back to the road spawn')
  assert.equal(spawnSlot(slots,[],slots[1]),slots[1],'a parked observer stays put when a driver pulls away')
  assert.equal(spawnSlot(slots,[slots[1]],slots[1]),slots[0],'yield a contested bay to the earlier guest')
  // A player who drove off frees the origin for the next arrival.
  assert.equal(spawnSlot(slots,[{x:p.x+40,z:p.z}]),slots[0])
  // A wall beside the lane removes that bay, never leaving a car inside it.
  p.obstacle=(x,z)=>Math.hypot(x-slots[1].x,z-slots[1].z)<1
  assert.ok(!spawnSlots(p,origin).some(s=>Math.hypot(s.x-slots[1].x,s.z-slots[1].z)<1))
})

test('every spawn street has the bays of the usual one',async()=>{
  const {Player}=await import('../src/motion.ts')
  const {spawnSlots}=await import('../src/spawnSlots.ts')
  const {facing,spawnStreets}=await import('../src/spawnStreets.ts')
  const world=surveyWorld.world,april=world.city.places.find(p=>p.id==='april')!
  assert.equal(spawnStreets[0].id,'april')
  for(const [i,s] of spawnStreets.entries()){
    const p=new Player(world)
    p.place(i?{...april,...facing(s)}:april)
    assert.ok(p.toggle('opening'),s.id)
    assert.ok(Math.hypot(p.x-s.x,p.z-s.z)<3,s.id+' starts where the relay counts')
    const {edge}=world.street(p.x,p.z,false,true)
    assert.equal(edge?.r.name,'Соборний проспект',s.id)
    assert.ok(edge!.r.oneway&&!edge!.r.bridge,s.id)
    assert.ok(Math.cos(p.yaw-s.yaw)>.99,s.id+' faces along the traffic')
    assert.equal(spawnSlots(p,{x:p.x,z:p.z,yaw:p.yaw}).length,12,s.id)
    // Two streets stay out of each other's network range.
    for(const t of spawnStreets.slice(i+1))assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>300,s.id+' and '+t.id)
  }
})

test('the game asks the relay for a street and never waits for a broken one',async()=>{
  const {askSpawn}=await import('../src/spawnStreets.ts')
  const url=new URL('https://vltansky.com/zp/'),host='wss://relay.test/'
  let asked=''
  const answer=(body:unknown,status=200)=>(async(at:URL)=>{asked=at.href;return Response.json(body,{status})}) as unknown as typeof fetch
  assert.equal((await askSpawn(url,host,answer({spot:'hlinka'})))?.id,'hlinka')
  assert.equal(asked,'https://relay.test/spawn')
  await askSpawn(new URL('https://vltansky.com/zp/?city=3'),host,answer({spot:'april'}))
  assert.equal(asked,'https://relay.test/spawn?city=3','the street is chosen on the server of the invitation')
  for(const reply of [answer({spot:'april'}),answer({spot:'unknown'}),answer(null),answer({},404),(async()=>{throw Error('offline')}) as typeof fetch])
    assert.equal(await askSpawn(url,host,reply),undefined)
  asked=''
  for(const at of ['https://vltansky.com/zp/?qa','https://vltansky.com/zp/#april','https://elsewhere.test/zp/'])
    assert.equal(await askSpawn(new URL(at),host,answer({spot:'hlinka'})),undefined)
  assert.equal(asked,'','fixed views never reach the relay')
})

test('solo, tabs, viewpoints and plain QA keep the deterministic spawn',async()=>{
  const {sharedSpawn}=await import('../src/spawnSlots.ts')
  const host='wss://relay.test/',local='ws://127.0.0.1:8787/'
  const at=(url:string,h=host)=>{const u=new URL(url);return sharedSpawn(u,endpoint(u,h))}
  assert.equal(at('https://site.test/zp/'),true)
  assert.equal(at('http://localhost:5193/zp/?multiplayer=local',''),true)
  for(const url of ['https://site.test/zp/?qa','https://site.test/zp/#arch-afina','https://site.test/zp/?benchmark=qa','file:///zp/index.html'])
    assert.equal(at(url),false,url)
  assert.equal(at('http://localhost:5193/zp/?qa&multiplayer=local',local),false)
  assert.equal(at('http://localhost:5193/zp/?qa&multiplayer=local&spawn=slots',local),true)
  // Tabs and private invitations have no relay address.
  assert.equal(sharedSpawn(new URL('https://site.test/zp/'),undefined),false)
})

test('remote players are extrapolated between samples and stop when the repeat arrives',async()=>{
  const {track,predict}=await import('../src/sampleMotion.ts')
  const pose=(x:number,seq:number)=>({type:'pose' as const,seq,x,y:0,z:0,yaw:0,model:0,jump:false})
  const m={at:0,gap:0,vx:0,vy:0,vz:0,spin:0}
  track(m,pose(0,1),pose(2,2),100)
  assert.equal(m.vx,20)
  // Halfway to the next sample the car is shown 1 m ahead of the last report.
  assert.ok(Math.abs(predict(m,pose(2,2),150).x-3)<1e-9)
  // A lost sample never pushes the car further than one gap ahead.
  assert.ok(Math.abs(predict(m,pose(2,2),900).x-4)<1e-9)
  track(m,pose(2,2),pose(2,3),200)
  assert.equal(predict(m,pose(2,3),250).x,2)
  // Far aircraft arrive every two seconds and still keep moving.
  track(m,pose(2,3),pose(42,4),2200,3.5)
  assert.equal(m.vx,20)
})

test('relay disconnects preserve 4004 and report only known reasons',async()=>{
  const {City}=await import('../relay/city.js')
  const {closeReason,dropReason}=await import('../src/cityWire.ts')
  const labels=Object.values(dropReason)
  assert.equal(new Set(labels).size,labels.length)
  for(const label of labels){
    // A WebSocket close control frame leaves 123 bytes after the status code.
    assert.ok(Buffer.byteLength(label)<=123)
    assert.equal(closeReason(4004,label),label)
  }
  for(const reason of ['idle_timeout','peer_rate','room_rate','invalid_frame','send_error']){
    const room=new City(null,{CHAT:'on'})
    const closed:unknown[]=[]
    const socket={close:(...args:unknown[])=>closed.push(args),send(){throw Error('send failed')}}
    const now=Date.now()
    room.peers.set(socket,{last:now-30001,frames:reason==='peer_rate'?Array(240).fill(now):[]})
    if(reason==='room_rate'){room.room={start:now,count:300*32};Object.assign(room.peers.get(socket),{second:now,sent:64})}
    if(reason==='idle_timeout')room.flush()
    else room.receive(socket,reason==='invalid_frame'?'{}':'ping')
    assert.deepEqual(closed,[[4004,reason]])
    assert.equal(closeReason(4004,reason),reason)
  }
  assert.equal(closeReason(4004,'left'),'unknown')
  assert.equal(closeReason(4004,'private-text'),'unknown')
  assert.equal(closeReason(1006,'private-text'),'transport')
  assert.equal(closeReason(4001,'version'),'version')
})

// Replays the client's sending rules over a link that stalls, against a relay
// that closes the socket on the 25th frame within a second.
test('a stalled connection never delivers more frames than the relay accepts',async()=>{
  const {sendBudget}=await import('../src/sendBudget.ts')
  for(const rtt of [20,100,300,800])for(const stall of [0,1500,2500,5000,12000]){
    const budget=sendBudget(),arrivals:number[]=[],pongs:number[]=[]
    const held=(t:number)=>stall&&t>=5000&&t<5000+stall?5000+stall:t
    let pose=-Infinity,npc=-Infinity,poses=0
    const deliver=(now:number,ping:boolean)=>{
      const at=held(now+rtt/2)
      arrivals.push(at)
      if(ping)pongs.push(at+rtt/2)
    }
    const post=(now:number,ping=false)=>{
      deliver(now,ping)
      if(budget.sent(ping)){deliver(now,true);budget.sent(true)}
    }
    for(let now=0;now<30000;now+=10){
      while(pongs.length&&pongs[0]<=now){pongs.shift();budget.pong(now)}
      if(now%10000===0)post(now,true)
      if(now-pose>=100&&budget.free(now)){pose=now;poses++;post(now)}
      if(now-npc>=200&&budget.free(now)){npc=now;post(now)}
    }
    const most=Math.max(...arrivals.map((t,i)=>arrivals.filter((u,j)=>j<=i&&u>t-1000).length))
    assert.ok(most<=24,`rtt ${rtt}, stall ${stall}: ${most} frames in a second`)
    const rate=poses/(30-stall/1000)
    if(rtt<=300)assert.ok(rate>=6,`rtt ${rtt}, stall ${stall}: only ${rate.toFixed(1)} poses/s`)
  }
})

test('a nickname is bounded display text, never a guest ID, and respects disabled chat',async()=>{
  const {City}=await import('../relay/city.js')
  for(const CHAT of ['on','off']){
    const room=new City(null,{CHAT})
    const socket={}
    room.peers.set(socket,{name:'Гість 7',seq:0,fresh:false,frames:[],moves:[]})
    room.receive(socket,JSON.stringify({type:'pose',seq:1,x:1,y:2,z:3,yaw:0,model:2,jump:false,
      name:'Гість 1',nick:'  Мрія\u202e<>  7  '}))
    const pose=JSON.parse(room.peers.get(socket).raw)
    assert.equal(pose.name,'Гість 7')
    assert.equal(pose.nick,CHAT==='on'?'Мрія 7':undefined)
    room.receive(socket,JSON.stringify({...pose,seq:2,nick:'Я'.repeat(99)}))
    assert.equal(room.peers.get(socket).pose.nick,CHAT==='on'?'Я'.repeat(20):undefined)
  }
})

test('a nickname replaces the guest number, which stays for everyone else',async()=>{
  const {shownName}=await import('../src/cityHud.ts')
  assert.equal(shownName('Гість 7','Мрія'),'Мрія')
  assert.equal(shownName('Гість 7','Мрія',true),'Мрія · Гість 7')
  // No nickname, a blocked one, or one posing as another guest.
  for(const nick of [undefined,'','хохол','Гість 1','guest 1'])assert.equal(shownName('Гість 7',nick),'Гість 7')
})

test('ordered pongs measure the right ping even across a backlog',async()=>{
  const {sendBudget}=await import('../src/sendBudget.ts')
  const b=sendBudget()
  b.sent(true,100)
  b.sent(false)
  b.sent(true,300)
  assert.equal(b.pong(500),400)
  assert.equal(b.pong(520),220)
  assert.equal(b.pong(530),undefined)
})

test('only drivers relay brake and steering inputs, including pedal release',()=>{
  const pose={type:'pose',seq:1,x:0,y:0,z:0,yaw:0,model:2,jump:false}
  for(const braking of [true,false]){
    const state={...pose,braking,steer:-.22}
    assert.deepEqual(decode(JSON.stringify(state)),state)
  }
  assert.deepEqual(decode(JSON.stringify({...pose,braking:1,steer:4})),pose)
  assert.deepEqual(decode(JSON.stringify({...pose,model:-1,braking:true,steer:.1})),{...pose,model:-1})
})

test('all seven cars roll both axles, steer only the front, stop and reverse',async()=>{
  const {Group}=await import('three')
  const {peerWheels}=await import('../src/peerCars.ts')
  for(let model=0;model<7;model++){
    const car=new Group()
    for(const axle of ['Front','Rear'])for(const side of ['Left','Right']){
      const wheel=new Group()
      wheel.name='Wheel'+axle+side
      wheel.position.y=.3
      car.add(wheel)
    }
    const roll=peerWheels(car,model)
    const pose={type:'pose' as const,model,x:0,y:0,z:0,yaw:0,seq:1,jump:false,steer:.25}
    const m={at:0,gap:.05,vx:0,vy:0,vz:-3,spin:0}
    roll(.05,1/60,pose,m)
    for(const wheel of car.children){
      const {x,y,z}=wheel.rotation
      assert.equal(Math.sign(x),model===0?1:-1)
      assert.equal((model===0?z:y)<0,wheel.name.startsWith('WheelFront'))
    }
    const angle=car.children[0].rotation.x
    roll(0,1/60,pose,m)
    assert.equal(car.children[0].rotation.x,angle)
    roll(-.05,1/60,pose,m)
    assert.ok(car.children.every(w=>Math.abs(w.rotation.x)<1e-8))
  }
})

test('remote cars follow both road slopes without snapping to a different deck',async()=>{
  const {Group,Vector3}=await import('three')
  const {WheelSupport}=await import('../src/vehiclePose.ts')
  const {groundPeer}=await import('../src/peerCars.ts')
  const floor=new WheelSupport(),body=new Group(),point=new Vector3(0,5,0)
  for(let model=0;model<7;model++){
    groundPeer(floor,body,point,0,model,(x,z)=>5+.03*x-.1*z)
    assert.ok(Math.abs(body.rotation.x-Math.atan(.1))<1e-6)
    assert.ok(Math.abs(body.rotation.z-.03)<.001)
    assert.equal(point.y,5)
    groundPeer(floor,body,point,1,model,()=>20)
    assert.equal(body.position.y,5)
    assert.equal(body.rotation.y,-1)
  }
})
