import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player,jumpSpeed} from '../src/motion.ts'
import {bindings} from '../src/pauseMenu.ts'
import type {World} from '../src/geography.ts'

// Flat open ground at y=0 away from the subway mouths, so only the jump
// logic in Player.tick decides the height.
const flat={ground:()=>0,crossingAt:()=>undefined,wall:()=>false,wet:()=>false,pierStep:()=>false,
  street:()=>({d:99}),near:()=>({}),height:()=>0} as unknown as World
const dt=.01

function walker(){
  const p=new Player(flat)
  p.place({id:'test',name:'test',p:[0,0],target:[0,-1]} as never)
  return p
}
// Runs `seconds` of ticks with the jump input held or released and returns the peak height.
function run(p:Player,seconds:number,held:boolean){
  let peak=p.y
  for(let t=0;t<seconds;t+=dt){p.tick(dt,0,0,false,held,false);peak=Math.max(peak,p.y)}
  return peak
}

test('a second press in the air jumps once more, a third does not',()=>{
  const single=walker()
  run(single,.05,true)
  const once=run(single,1.5,false)
  assert.ok(Math.abs(once-jumpSpeed**2/2/9.81)<.03,'single jump height '+once)
  assert.equal(single.y,0)

  const p=walker()
  run(p,.05,true);run(p,.3,false)
  run(p,.05,true);run(p,.1,false)
  run(p,.05,true)
  const peak=run(p,2,false)
  assert.ok(peak>once*1.8&&peak<once*2.05,'double jump height '+peak)
  assert.equal(p.y,0,'lands back on the ground')
})

test('holding the key hops on the ground but never spends the air jump',()=>{
  const p=walker()
  run(p,.3,true)
  assert.ok(p.y>0&&p.airJump,'held key leaves the air jump unused')
  run(p,.05,false);run(p,.05,true)
  assert.equal(p.airJump,false)
})

test('the air jump resets on landing',()=>{
  const p=walker()
  run(p,.05,true);run(p,.2,false);run(p,.05,true);run(p,2,false)
  assert.equal(p.y,0)
  assert.equal(p.airJump,true)
  run(p,.05,true);run(p,.2,false);run(p,.05,true)
  assert.equal(p.airJump,false,'second airtime gets its own air jump')
})

test('the jump key in the car stays a handbrake',()=>{
  const p=walker()
  p.drive=true
  run(p,.05,true);run(p,.05,false);run(p,.05,true)
  assert.equal(p.y,0)
  assert.equal(p.vertical,0)
})

test('the controls reference mentions the air jump for keyboard and pad',()=>{
  const rows=Object.fromEntries(bindings.map(([name,list])=>[name,Object.fromEntries(list)]))
  assert.match(rows['Рух']['Пробіл'],/у повітрі ще раз/)
  assert.match(rows['Геймпад']['A · L3'],/у повітрі ще раз/)
})
