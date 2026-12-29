import test from 'node:test'
import assert from 'node:assert/strict'
import {damp,pools,rainfall,raining,settleWetness,soak,wetRoads} from '../src/wetness.ts'
import {Lightning,farthest,flashShape,nearest,storm,type Strike} from '../src/storm.ts'
import {lightingProfile} from '../src/lightingProfile.ts'
import {fillAtmosphereLut} from '../src/atmosphereLut.ts'
import {forecasts} from '../src/pauseMenu.ts'

const run=(seconds:number,weather:string,dt=.1)=>{for(let t=0;t<seconds;t+=dt)soak(dt,weather)}
const seeded=(seed:number)=>()=>(seed=seed*16807%2147483647)/2147483647

test('a storm counts as rain and no other dry forecast does',()=>{
  assert.deepEqual(forecasts.map(f=>f[0]).filter(raining),['Rain','Storm'])
})

test('streets soak before puddles gather and dry gradually, puddles last',()=>{
  settleWetness('Clear')
  assert.deepEqual([damp.value,pools.value,rainfall.value],[0,0,0])
  run(3,'Rain')
  assert.ok(damp.value>.2&&damp.value<.6&&pools.value===0)
  run(60,'Rain')
  assert.deepEqual([damp.value,pools.value,rainfall.value],[1,1,1])
  run(6,'Clear')
  assert.equal(rainfall.value,0)
  assert.ok(damp.value>.9&&pools.value>.9)
  run(110,'Clear')
  assert.equal(damp.value,0)
  assert.ok(pools.value>.2)
  assert.equal(wetRoads(),true,'the street still reflects in standing water')
  run(120,'Clear')
  assert.equal(pools.value,0)
  assert.equal(wetRoads(),false)
})

test('no wetness step pops, at any frame rate',()=>{
  for(const dt of [1/60,1/12]){
    settleWetness('Clear')
    for(const weather of ['Storm','Clear','Rain','Mist'])for(let t=0;t<40;t+=dt){
      const before=[damp.value,pools.value,rainfall.value]
      soak(dt,weather)
      for(const [i,v] of [damp.value,pools.value,rainfall.value].entries()){
        assert.ok(Math.abs(v-before[i])<=dt*.35)
        assert.ok(v>=0&&v<=(i===2?1.7:1))
      }
    }
  }
})

test('captures settle at once and a storm rains harder',()=>{
  settleWetness('Rain')
  const steady=rainfall.value
  settleWetness('Storm')
  assert.ok(rainfall.value>steady&&damp.value===1&&pools.value===1)
  settleWetness('Clear')
})

test('strikes reach the sound contract at the moment of the flash',()=>{
  const heard:Strike[]=[],sky=new Lightning(seeded(7))
  storm.onStrike=s=>heard.push(s)
  try{
    let gap=0,longest=0
    for(let t=0;t<600;t+=1/30){
      const count=heard.length
      sky.frame(1/30,true)
      gap+=1/30
      if(heard.length>count){assert.ok(sky.flash>0);longest=Math.max(longest,gap);gap=0}
    }
    assert.ok(heard.length>30&&heard.length<90,String(heard.length))
    assert.ok(longest<21)
    for(const s of heard){
      assert.ok(s.distance>=nearest&&s.distance<=farthest)
      assert.ok(s.bearing>=0&&s.bearing<=Math.PI*2&&s.power>0&&s.power<=1)
    }
    const count=heard.length
    for(let t=0;t<60;t+=1/30)sky.frame(1/30,false)
    assert.equal(heard.length,count)
    assert.equal(sky.flash,0)
  }finally{storm.onStrike=undefined}
})

test('a flash has at most three rises a second, reduced motion only one slow one',()=>{
  const rises=(calm:boolean)=>{
    let count=0,up=false,last=0,step=0
    for(let t=0;t<2;t+=.002){
      const v=flashShape(t,calm)
      if(v>last&&!up){count++;up=true}
      if(v<last)up=false
      step=Math.max(step,v-last);last=v
    }
    assert.equal(last,0)
    return {count,step}
  }
  assert.ok(rises(false).count<=3)
  const calm=rises(true)
  assert.equal(calm.count,1)
  assert.ok(calm.step<.002)
})

test('a storm is darker than rain by day and equal on a dark night',()=>{
  const day=lightingProfile(14,'Storm'),rain=lightingProfile(14,'Rain')
  for(const k of ['ambient','environment','background'] as const)assert.ok(day[k]<rain[k]*.8)
  let last=lightingProfile(0,'Storm')
  for(let m=1;m<=1440;m++){
    const p=lightingProfile(m/60,'Storm')
    for(const k of ['ambient','environment','background'] as const)assert.ok(p[k]>0&&Math.abs(p[k]-last[k])<.05)
    last=p
  }
})

test('steady rain falls from a grey sky and dry cloud keeps its folds',()=>{
  const {r,g,b}=lightingProfile(14,'Rain').fogColor
  assert.ok(Math.max(r,g,b)/Math.min(r,g,b)<1.1)
  const alpha=(weather:string)=>fillAtmosphereLut(new Uint8Array(256*64*4),14,weather).at(-1)!
  assert.ok(alpha('Rain')>140&&alpha('Mist')>140)
  assert.ok(alpha('Storm')<60&&alpha('Overcast')<60)
})
