import {fireworkPlace} from '../src/newYear/fireworkPlace.ts'
import {AddressIndex} from '../src/addressSearch.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {City} from '../relay/city.js'
import {clearView,clockLeft,invitation,cooldown,countdown,fireworkFalloff,galaPreview,galas,galaWindow,kyivMidnight,launchChoice,launchReach,launchStand,launcherCooldown,midnightDuration,nextGala,overlapsGala,readFireworks,rehearsalDuration,rehearsalStart,roomCooldown,showDuration} from '../src/newYear/showPlan.ts'

test('only a nearby player on foot can start one shared fireworks countdown',t=>{
  let now=Date.UTC(2026,11,29)
  const clock=t.mock.method(Date,'now',()=>now)
  const city=new City(null,{CHAT:'off'})
  const room=(name:string,x:number,model=-1,fireworks=true,source=name)=>{
    const inbox:unknown[]=[]
    const socket={send:(raw:string)=>inbox.push(JSON.parse(raw))}
    city.peers.set(socket,{name,source,fireworks,frames:[],pose:{x,z:launchStand[1],model}})
    return {socket,inbox}
  }
  const request=JSON.stringify({type:'fireworks-request'})
  const host=room('Гість 1',launchStand[0],-1,true,'10.0.0.1')
  const guest=room('Гість 2',launchStand[0]+500,-1,true,'10.0.0.2')
  const second=room('Гість 5',launchStand[0],-1,true,'10.0.0.5')
  const driver=room('Гість 3',launchStand[0],0,true,'10.0.0.3')
  const older=room('Гість 4',launchStand[0]+500,-1,false,'10.0.0.4')
  city.receive(guest.socket,request)
  city.receive(driver.socket,request)
  assert.deepEqual(host.inbox,[])
  city.receive(host.socket,request)
  const show={type:'fireworks',starts:now+countdown,name:'Гість 1'}
  assert.deepEqual(host.inbox,[show])
  assert.deepEqual(guest.inbox,[show])
  assert.deepEqual(second.inbox,[show])
  assert.deepEqual(driver.inbox,[show])
  assert.deepEqual(older.inbox,[])
  city.receive(host.socket,JSON.stringify({...show,starts:now+1}))
  assert.equal(guest.inbox.length,1)
  // Room cooldown (2 min) blocks another player before it expires and replies with wait time.
  now+=countdown+showDuration+roomCooldown-1
  city.receive(second.socket,request)
  assert.equal(guest.inbox.length,1)
  assert.deepEqual(second.inbox.at(-1),{type:'fireworks-wait',until:show.starts+showDuration+roomCooldown})
  // Same IP reconnecting under a new guest ID is still blocked by the 10 min personal cooldown.
  now+=1
  const reconnect=room('Гість 6',launchStand[0],-1,true,'10.0.0.1')
  city.receive(reconnect.socket,request)
  assert.equal(guest.inbox.length,1)
  assert.deepEqual(reconnect.inbox.at(-1),{type:'fireworks-wait',until:show.starts+showDuration+launcherCooldown})
  // A different IP can launch once the 2 min room cooldown clears.
  city.receive(second.socket,request)
  assert.equal(guest.inbox.length,2)
  // Once the 10 min personal cooldown clears, the first IP can launch again.
  now=show.starts+showDuration+launcherCooldown
  city.receive(reconnect.socket,request)
  assert.equal(guest.inbox.length,3)
  now=rehearsalStart
  city.receive(second.socket,request)
  assert.equal(guest.inbox.length,3,'the rehearsal has the sky to itself')
  now=kyivMidnight-countdown
  city.receive(second.socket,request)
  assert.equal(guest.inbox.length,3,'the automatic show has the sky to itself')
  now=kyivMidnight+midnightDuration-5000
  city.receive(second.socket,request)
  assert.equal(guest.inbox.length,3)
  now=kyivMidnight+midnightDuration
  city.receive(second.socket,request)
  assert.equal(guest.inbox.length,4,'manual requests resume after the celebration')
  clock.mock.restore()
})

test('a lone player keeps the short cooldown and blocked nicks are stripped on the relay',t=>{
  let now=Date.UTC(2026,11,29)
  const clock=t.mock.method(Date,'now',()=>now)
  const city=new City(null,{CHAT:'on'})
  const inbox:unknown[]=[]
  const socket={send:(raw:string)=>inbox.push(JSON.parse(raw))}
  city.peers.set(socket,{name:'Гість 1',source:'10.0.0.9',fireworks:true,frames:[],moves:[],seq:0,pose:{x:launchStand[0],z:launchStand[1],model:-1}})
  city.receive(socket,JSON.stringify({type:'pose',seq:1,x:launchStand[0],y:40,z:launchStand[1],yaw:0,model:-1,jump:false,nick:'хохол'}))
  assert.equal(city.peers.get(socket).pose.nick,undefined)
  city.receive(socket,JSON.stringify({type:'pose',seq:2,x:launchStand[0],y:40,z:launchStand[1],yaw:0,model:-1,jump:false,nick:'Влад'}))
  assert.equal(city.peers.get(socket).pose.nick,'Влад')
  const request=JSON.stringify({type:'fireworks-request'})
  city.receive(socket,request)
  assert.equal(inbox.length,1)
  now+=countdown+showDuration+cooldown
  city.receive(socket,request)
  assert.equal(inbox.length,2,'a solo player in the room is not locked to the shared 10 min limit')
  clock.mock.restore()
})

test('fireworks sound and ambient flash fade with distance from Festyvalna Square',()=>{
  assert.deepEqual(fireworkFalloff(0),{sound:1,flash:1})
  assert.deepEqual(fireworkFalloff(150),{sound:1,flash:1})
  const mid=fireworkFalloff(700)
  assert.ok(mid.sound>.3&&mid.sound<.6)
  assert.ok(mid.flash>.1&&mid.flash<.4)
  assert.equal(fireworkFalloff(1200).flash,0)
  assert.ok(fireworkFalloff(1200).sound>0)
  assert.deepEqual(fireworkFalloff(2000),{sound:0,flash:0})
})

test('fireworks offers expire when the show ends and require a plausible start time',()=>{
  const now=100_000, show={type:'fireworks',starts:now+countdown,name:'Вкладка aaaaaaaa'}
  assert.deepEqual(readFireworks(show,now),show)
  assert.equal(readFireworks(show,show.starts+showDuration),undefined)
  assert.equal(readFireworks({...show,starts:now+countdown+2001},now),undefined)
})


test('the one-time show starts at 00:00 on 1 January in Kyiv',()=>{
  const local=new Intl.DateTimeFormat('en-GB',{
    timeZone:'Europe/Kyiv',dateStyle:'short',timeStyle:'short',hourCycle:'h23'
  })
  assert.equal(local.format(kyivMidnight),'01/01/2027, 00:00')
  assert.equal(galaWindow(kyivMidnight-countdown-1),false)
  assert.equal(galaWindow(kyivMidnight-countdown),true)
  assert.equal(galaWindow(kyivMidnight),true)
  assert.equal(galaWindow(kyivMidnight+midnightDuration-1),true)
  assert.equal(galaWindow(kyivMidnight+midnightDuration),false)
  assert.equal(galaWindow(Date.UTC(2027,11,31,22)),false)
  assert.equal(overlapsGala(kyivMidnight-countdown-showDuration),false)
  assert.equal(overlapsGala(kyivMidnight-countdown-showDuration+1),true)
  assert.equal(overlapsGala(kyivMidnight+midnightDuration),false)
})

test('the invitation names only the shows still ahead and ends at midnight',()=>{
  assert.equal(invitation(rehearsalStart-1),'rehearsal')
  assert.equal(invitation(rehearsalStart),undefined)
  assert.equal(invitation(rehearsalStart+rehearsalDuration),'midnight')
  assert.equal(invitation(kyivMidnight),undefined)
  assert.equal(invitation(kyivMidnight+midnightDuration),undefined)
})

test('the wait at the button reads as minutes and seconds',()=>{
  assert.deepEqual([100_000,60_000,59_001,900,0,-5].map(clockLeft),['1:40','1:00','1:00','0:01','0:00','0:00'])
})

test('the stand offers just the missing part of a winter night',()=>{
  assert.equal(launchChoice(false,1),'both')
  assert.equal(launchChoice(false,0),'winter')
  assert.equal(launchChoice(true,.1),'night')
  assert.equal(launchChoice(true,.09),'ready')
})

test('the searchable map destination faces the button from within walking reach',()=>{
  const index=new AddressIndex({addresses:[],streets:[],crossings:[],landmarks:[]},[fireworkPlace])
  assert.deepEqual(index.search('Салют')[0]?.target,[...launchStand])
  const [x,z]=fireworkPlace.p,d=Math.hypot(x-launchStand[0],z-launchStand[1])
  assert.ok(d>1&&d<launchReach)
})

test('the rehearsal runs at 23:00 in Kyiv, an hour before the midnight show',()=>{
  const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',dateStyle:'short',timeStyle:'short',hourCycle:'h23'})
  assert.equal(local.format(rehearsalStart),'31/12/2026, 23:00')
  assert.equal(nextGala(rehearsalStart-1)?.kind,'rehearsal')
  assert.equal(nextGala(rehearsalStart+rehearsalDuration)?.kind,'midnight')
  assert.equal(nextGala(kyivMidnight+midnightDuration),undefined)
  assert.equal(galaWindow(rehearsalStart-countdown),true)
  assert.equal(galaWindow(rehearsalStart+rehearsalDuration),false)
  assert.equal(overlapsGala(rehearsalStart-countdown-showDuration+1),true)
  // The preview needs ?qa, so an ordinary link cannot move the shows.
  assert.equal(galaPreview(new URLSearchParams('fireworks=midnight')),galas)
  assert.equal(galaPreview(new URLSearchParams('qa&fireworks=1')),galas)
  assert.deepEqual(galaPreview(new URLSearchParams('qa&fireworks=midnight'),5).map(g=>[g.kind,g.starts]),[['midnight',60_005]])
})

test('the year is written ahead of the player and beside the tree, not behind it',()=>{
  const gap=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
  assert.equal(clearView({x:0,z:0},.4),Math.PI-.4)
  // South of the tree and looking north at it.
  const north=Math.PI
  for(const yaw of [-.2,0,.2])assert.ok(gap(clearView({x:2156,z:1337},yaw),north)>.5,'yaw '+yaw)
  assert.ok(gap(clearView({x:2156,z:1337},2),Math.PI-2)<1e-9)
})

test('the midnight show is bigger than the rehearsal but no denser in sound',async()=>{
  const {actLength,scores,fireworkScene}=await import('../src/newYear/fireworkScene.ts')
  const {galaBursts}=fireworkScene()
  assert.equal(scores.midnight.length*actLength*1000,midnightDuration)
  assert.equal(scores.rehearsal.length*actLength*1000,rehearsalDuration)
  const shells=(kind:'rehearsal'|'midnight')=>scores[kind].flat().length
  assert.ok(shells('midnight')>shells('rehearsal')*2)
  assert.ok(galaBursts.midnight.length/midnightDuration<=galaBursts.rehearsal.length/rehearsalDuration)
  const largest=(kind:'rehearsal'|'midnight')=>Math.max(...scores[kind].flat().map(c=>c[6]))
  assert.ok(largest('midnight')>largest('rehearsal')*1.4)
  // Sparks must burn out before the next act replaces them.
  for(const act of Object.values(scores).flat())for(const [at,,,,,shape] of act)
    assert.ok(at+(shape==='year'?5.6:shape==='willow'?4.1:2.7)<=actLength+.2,shape+' at '+at)
  assert.ok(!scores.rehearsal.flat().some(c=>c[5]==='year'),'the year is kept for midnight')
  assert.equal(scores.midnight.flat().filter(c=>c[5]==='year').length,2)
})

test('late arrivals see the same finale, flash scales cleanly and manual launch uses its original score',async()=>{
  const {fireworkScene}=await import('../src/newYear/fireworkScene.ts')
  const {Vector3}=await import('three')
  const host=fireworkScene(),guest=fireworkScene(),eye=new Vector3(2156,2,1311)
  let calls=0
  while(!host.preload('midnight'))calls++
  assert.ok(calls>=11,'one act is built per frame')
  assert.equal(showDuration,17000)
  assert.ok(host.galaBursts.midnight.length>host.bursts.length*4)
  assert.ok(host.galaBursts.midnight.every((at,i,times)=>at<midnightDuration/1000&&(!i||at>=times[i-1])))
  const manual=host.frame(1.15,eye,0).strength
  const attenuated=host.frame(1.15,eye,0,false,false,.25).strength
  assert.ok(Math.abs(attenuated-manual*.25)<1e-6)
  for(const at of [1,16,31,46,61])host.frame(at,eye,0,false,'midnight')
  const finale=host.frame(174.05,eye,0,false,'midnight')
  assert.ok(finale.strength>0)
  assert.deepEqual(guest.frame(174.05,eye,0,false,'midnight'),finale)
  assert.equal(host.frame(1.15,eye,0).strength,manual)
})
