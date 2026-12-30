import {fireworkPlace} from '../src/newYear/fireworkPlace.ts'
import {AddressIndex} from '../src/addressSearch.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {City} from '../relay/city.js'
import {cooldown,countdown,kyivMidnight,launchChoice,launchReach,launchStand,midnightDuration,midnightWindow,overlapsMidnight,readFireworks,showDuration} from '../src/newYear/showPlan.ts'

test('only a nearby player on foot can start one shared fireworks countdown',t=>{
  const now=Date.UTC(2026,11,29)
  const clock=t.mock.method(Date,'now',()=>now)
  const city=new City(null,{CHAT:'off'})
  const room=(name:string,x:number,model=-1,fireworks=true)=>{
    const inbox:unknown[]=[]
    const socket={send:(raw:string)=>inbox.push(JSON.parse(raw))}
    city.peers.set(socket,{name,fireworks,frames:[],pose:{x,z:launchStand[1],model}})
    return {socket,inbox}
  }
  const request=JSON.stringify({type:'fireworks-request'})
  const host=room('Гість 1',launchStand[0])
  const guest=room('Гість 2',launchStand[0]+500)
  const driver=room('Гість 3',launchStand[0],0)
  const older=room('Гість 4',launchStand[0]+500,-1,false)
  city.receive(guest.socket,request)
  city.receive(driver.socket,request)
  assert.deepEqual(host.inbox,[])
  city.receive(host.socket,request)
  const show={type:'fireworks',starts:now+countdown,name:'Гість 1'}
  assert.deepEqual(host.inbox,[show])
  assert.deepEqual(guest.inbox,[show])
  assert.deepEqual(driver.inbox,[show])
  assert.deepEqual(older.inbox,[])
  city.receive(host.socket,JSON.stringify({...show,starts:now+1}))
  assert.equal(guest.inbox.length,1)
  clock.mock.mockImplementation(()=>now+countdown+showDuration+cooldown-1)
  city.receive(host.socket,request)
  assert.equal(guest.inbox.length,1)
  clock.mock.mockImplementation(()=>now+countdown+showDuration+cooldown)
  city.receive(host.socket,request)
  assert.equal(guest.inbox.length,2)
  clock.mock.mockImplementation(()=>kyivMidnight-countdown)
  city.receive(host.socket,request)
  assert.equal(guest.inbox.length,2,'the automatic show has the sky to itself')
  clock.mock.mockImplementation(()=>kyivMidnight+midnightDuration-5000)
  city.receive(host.socket,request)
  assert.equal(guest.inbox.length,2)
  clock.mock.mockImplementation(()=>kyivMidnight+midnightDuration)
  city.receive(host.socket,request)
  assert.equal(guest.inbox.length,3,'manual requests resume after the celebration')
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
  assert.equal(midnightWindow(kyivMidnight-countdown-1),false)
  assert.equal(midnightWindow(kyivMidnight-countdown),true)
  assert.equal(midnightWindow(kyivMidnight),true)
  assert.equal(midnightWindow(kyivMidnight+midnightDuration-1),true)
  assert.equal(midnightWindow(kyivMidnight+midnightDuration),false)
  assert.equal(midnightWindow(Date.UTC(2027,11,31,22)),false)
  assert.equal(overlapsMidnight(kyivMidnight-countdown-showDuration),false)
  assert.equal(overlapsMidnight(kyivMidnight-countdown-showDuration+1),true)
  assert.equal(overlapsMidnight(kyivMidnight+midnightDuration),false)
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

test('late arrivals see the same finale and the next manual launch uses its original score',async()=>{
  const {fireworkScene}=await import('../src/newYear/fireworkScene.ts')
  const {Vector3}=await import('three')
  const host=fireworkScene(),guest=fireworkScene(),eye=new Vector3(2156,2,1311)
  host.preload()
  assert.equal(midnightDuration,75000)
  assert.equal(showDuration,17000)
  assert.ok(host.midnightBursts.length>host.bursts.length*4)
  assert.ok(host.midnightBursts.every((at,i,times)=>at<midnightDuration/1000&&(!i||at>=times[i-1])))
  const manual=host.frame(1.15,eye,0).strength
  for(const at of [1,16,31,46,61])host.frame(at,eye,0,false,true)
  const finale=host.frame(71.05,eye,0,false,true)
  assert.ok(finale.strength>0)
  assert.deepEqual(guest.frame(71.05,eye,0,false,true),finale)
  assert.equal(host.frame(1.15,eye,0).strength,manual)
})
