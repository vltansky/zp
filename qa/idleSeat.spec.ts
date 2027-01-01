import assert from 'node:assert/strict'
import test from 'node:test'
import {fireworkNight,gathering,idleSeat,returnCity} from '../src/idleSeat.ts'
import {decode} from '../src/cityWire.ts'
import {awayPlace,carFields,readRide} from '../src/sharedRide.ts'
import {kyivMidnight,rehearsalStart} from '../src/newYear/showPlan.ts'

const min=60_000,day=Date.UTC(2026,11,31,15)
function game(start=day){
  const page=Object.assign(new EventTarget(),{hidden:false}) as EventTarget&{hidden:boolean}
  const s={now:start,city:1 as number|undefined,online:190,riding:false,carried:false,left:0,linked:true,x:0,key:'home' as string|undefined,
    cities:{seats:200,online:[190,20,0,0,0,0,0,0,0,30]},moves:[] as unknown[][],toasts:[] as string[],steps:[] as string[]}
  const idle=idleSeat({city:()=>s.city,online:()=>s.online,riding:()=>s.riding,carried:()=>s.carried,leave(){s.left++},linked:()=>s.linked,key:()=>s.key,
    place:()=>({x:s.x,z:0}),go:(...a)=>{s.moves.push(a)},cities:async()=>s.cities,toast:t=>{s.toasts.push(t)},report:a=>{s.steps.push(a)}},
    page as unknown as Document,()=>s.now)
  return {s,idle,
    wait(ms:number){for(let t=0;t<ms;t+=10_000){s.now+=10_000;idle.tick()}},
    async show(visible:boolean){page.hidden=!visible;page.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setTimeout(r))},
    async key(){page.dispatchEvent(new Event('keydown'));await new Promise(r=>setTimeout(r))},
    land(city:number,key:string){s.city=city;s.key=idle.landed(city,key)}}
}

test('a hidden tab gives up its seat after three minutes and comes home under the same key',async()=>{
  const g=game()
  await g.show(false)
  g.wait(3*min-10_000)
  assert.deepEqual(g.s.moves,[])
  g.wait(10_000)
  assert.deepEqual(g.s.moves,[[10,undefined,true]])
  g.land(10,'10-new')
  assert.equal(g.s.key,'home','a reload while away leads home')
  g.wait(11*min)
  assert.equal(g.s.moves.length,1)
  await g.show(true)
  assert.deepEqual(g.s.moves[1],[1,'home'])
  g.land(1,'home2')
  assert.equal(g.s.key,'home2')
  assert.equal(g.idle.away,false)
  assert.deepEqual(g.s.toasts,[])
})

test('an open tab is asked first, and any key keeps the seat',async()=>{
  const g=game()
  g.wait(10*min)
  assert.equal(g.s.toasts.length,1)
  g.wait(50_000)
  await g.key()
  g.wait(9*min)
  assert.deepEqual(g.s.moves,[])
  assert.equal(g.s.toasts.length,2)
  g.wait(min)
  assert.equal(g.s.toasts.length,3)
  g.wait(min)
  assert.deepEqual(g.s.moves,[[10,undefined,true]])
  g.land(10,'10-new')
  await g.key()
  assert.deepEqual(g.s.moves[1],[1,'home'])
})

test('nobody is moved with room left, in a shared ride, after a message, at the fireworks or while playing',async()=>{
  for(const [name,set] of Object.entries<(g:ReturnType<typeof game>)=>void>({
    room:g=>{g.s.online=179},ride:g=>{g.s.riding=true},old:g=>{g.s.city=undefined},waiting:g=>{g.s.city=10}
  })){
    const g=game();set(g);await g.show(false);g.wait(30*min)
    assert.deepEqual(g.s.moves,[],name)
  }
  const talk=game()
  talk.idle.talked()
  await talk.show(false)
  talk.wait(4.5*min)
  assert.deepEqual(talk.s.moves,[])
  talk.wait(min)
  assert.equal(talk.s.moves.length,1)
  const night=game(kyivMidnight-15*min)
  await night.show(false)
  night.wait(44*min)
  assert.deepEqual(night.s.moves,[])
  assert.equal(night.s.left,0)
  night.wait(2*min)
  assert.equal(night.s.left,1)
  // A gamepad only shows through the player's movement.
  const pad=game()
  for(let i=0;i<120;i++){pad.s.x+=5;pad.wait(10_000)}
  assert.deepEqual([pad.s.moves,pad.s.toasts],[[],[]])
  assert.ok(gathering(kyivMidnight-60*min)&&!gathering(kyivMidnight-30*min))
})

test('with the old server full, players return to the busiest one with a seat',async()=>{
  assert.equal(returnCity({seats:200,online:[200,20,90,0,0,0,0,0,0,150]},1),3)
  assert.equal(returnCity({seats:200,online:[200,200,0,0,0,0,0,0,0,150]},2),3)
  assert.equal(returnCity({seats:200,online:Array(10).fill(200)},1),undefined)
  const g=game()
  await g.show(false)
  g.wait(3*min)
  g.land(10,'10-new')
  g.s.cities.online[0]=200
  await g.show(true)
  assert.deepEqual(g.s.moves[1],[2,undefined])
})

test('a move that lands at home again is not repeated, and a choice of the player wins',async()=>{
  const g=game()
  await g.show(false)
  g.wait(3*min)
  g.land(1,'again')
  g.wait(30*min)
  assert.equal(g.s.moves.length,1)
  assert.equal(g.s.key,'again')
  const solo=game()
  await solo.show(false)
  solo.wait(3*min)
  solo.idle.forget()
  await solo.show(true)
  assert.equal(solo.s.moves.length,1)
})

test('after three minutes a player counts as away, after fifteen they leave and come back by a press',async()=>{
  const g=game()
  g.s.online=5
  g.wait(3*min-10_000)
  assert.equal(g.idle.still,false)
  g.wait(10_000)
  assert.equal(g.idle.still,true)
  await g.key()
  assert.equal(g.idle.still,false)
  g.wait(15*min-10_000)
  assert.equal(g.s.left,0)
  g.wait(10_000)
  assert.equal(g.s.left,1)
  g.s.linked=false
  // The mouse may be nudged: only the press on the note counts.
  await g.key()
  g.wait(30*min)
  assert.deepEqual([g.s.left,g.s.moves,g.idle.still],[1,[],true])
  g.idle.enter()
  g.idle.enter()
  assert.deepEqual(g.s.moves,[[1,'home']])
  assert.equal(g.idle.still,false)
  g.wait(14*min)
  assert.equal(g.s.left,1)
  // The clock also runs without a seat, and nobody is taken out twice.
  g.s.x+=5;g.idle.tick(false)
  assert.equal(g.idle.still,false)
})

test('from the waiting server a player leaves too and returns to the first one',async()=>{
  const g=game()
  await g.show(false)
  g.wait(3*min)
  g.land(10,'10-new')
  g.wait(12*min)
  assert.equal(g.s.left,1)
  g.idle.enter()
  assert.deepEqual(g.s.moves[1],[1,'home'])
})

test('a passenger may be away, but a ride on the move and the firework night keep everybody',async()=>{
  const g=game()
  g.s.riding=g.s.carried=true
  for(let i=0;i<180;i++){g.s.x+=50;g.wait(10_000)}
  assert.deepEqual([g.idle.still,g.s.left],[true,0])
  g.wait(10_000)
  assert.equal(g.s.left,1,'a parked car is no ride')
  const night=game(rehearsalStart-15*min)
  night.s.online=5
  night.wait(105*min-10_000)
  assert.equal(night.s.left,0)
  assert.equal(night.idle.still,false,'whoever watches the midnight show is here')
  night.wait(15*min)
  assert.equal(night.s.left,1)
  assert.ok(!fireworkNight(rehearsalStart-16*min)&&fireworkNight(kyivMidnight-30*min)&&!fireworkNight(kyivMidnight+31*min))
})

test('on a nearly full server an open game also stays from before the first show until after the last',async()=>{
  const g=game(rehearsalStart-15*min)
  g.wait(105*min-10_000)
  assert.deepEqual([g.s.moves,g.s.toasts,g.s.left],[[],[],0])
  // A hidden tab watches nothing and may give its seat between the shows.
  const tab=game(rehearsalStart+5*min)
  await tab.show(false)
  tab.wait(4*min)
  assert.equal(tab.s.moves.length,1)
})

test('the statistics learn how long a seat is held by nobody',async()=>{
  const g=game()
  g.s.online=5
  g.wait(4*min)
  await g.key()
  g.wait(15*min)
  assert.deepEqual(g.s.steps,['still-3','still-3','still-8','still-13','leave'])
  const ride=game()
  ride.s.riding=ride.s.carried=true
  for(let i=0;i<120;i++){ride.s.x+=50;ride.wait(10_000)}
  assert.deepEqual(ride.s.steps,['ride-3','ride-8','ride-13','ride-18'])
})

test('the mark of an absent player travels in the place and moves nobody',()=>{
  const pose={type:'pose' as const,seq:1,y:3.25,yaw:0,model:-1,jump:false}
  for(const v of [-49999.98765,-.0004,0,12.5,4321.0987,49999.9]){
    const x=awayPlace(v),sent=decode(JSON.stringify({...pose,x,z:awayPlace(-v)}))
    assert.ok(Math.abs(x-v)<.0012)
    assert.ok(sent?.type==='pose'&&readRide(sent).away)
    assert.equal(readRide({...pose,x:v,z:-v}).away,undefined)
    assert.equal(readRide({...pose,x,z:-v}).away,undefined)
  }
  const car=readRide({...pose,x:awayPlace(5),z:awayPlace(6),...carFields(5,3.25,7)})
  assert.deepEqual([car.model,car.coat,car.away],[5,7,true])
})
