import assert from 'node:assert/strict'
import test from 'node:test'
import {gathering,idleSeat,returnCity} from '../src/idleSeat.ts'
import {kyivMidnight} from '../src/newYear/showPlan.ts'

const min=60_000,day=Date.UTC(2026,11,31,15)
function game(start=day){
  const page=Object.assign(new EventTarget(),{hidden:false}) as EventTarget&{hidden:boolean}
  const s={now:start,city:1 as number|undefined,online:190,riding:false,linked:true,x:0,key:'home' as string|undefined,
    cities:{seats:200,online:[190,20,0,0,0,0,0,0,0,30]},moves:[] as unknown[][],toasts:[] as string[]}
  const idle=idleSeat({city:()=>s.city,online:()=>s.online,riding:()=>s.riding,linked:()=>s.linked,key:()=>s.key,
    place:()=>({x:s.x,z:0}),go:(...a)=>{s.moves.push(a)},cities:async()=>s.cities,toast:t=>{s.toasts.push(t)}},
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
  g.wait(20*min)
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
  night.wait(2*min)
  assert.equal(night.s.moves.length,1)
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
