import test from 'node:test'
import assert from 'node:assert/strict'
import {engineBands,bandGain,engineMix,idleRpm,redline,type EngineInput} from '../src/engineSound.ts'

const base:EngineInput={speed:0,gear:1,throttle:0,shifting:false,skid:0,drive:true,audible:true}
const mix=(o:Partial<EngineInput>)=>engineMix({...base,...o})

test('the engine is silent on foot, paused or muted, and idles in the car',()=>{
  for(const o of [{drive:false},{audible:false}]){
    const m=mix({...o,speed:12,gear:2,throttle:1,skid:1})
    assert.equal(m.level,0);assert.equal(m.intake,0);assert.equal(m.squeal,0)
  }
  const idle=mix({})
  assert.equal(idle.rpm,idleRpm)
  assert.ok(idle.level>0)
})

test('handbrake friction follows speed on any surface and stops on release',()=>{
  const braking={handbrake:true,speed:10,surface:'grass'}
  const loud=mix(braking).brake
  const slow=mix({...braking,speed:2}).brake
  assert.ok(loud>slow&&slow>0)
  assert.equal(mix({...braking,speed:-10}).brake,loud)
  for(const o of [{speed:0},{handbrake:false},{drive:false},{audible:false}])
    assert.equal(mix({...braking,...o}).brake,0)
})

test('revs climb through each gear to near 4500 rpm at the handling.ts upshifts and fall after it',()=>{
  for(const [gear,at] of [[1,9],[2,17],[3,26]] as const){
    const before=mix({speed:at-.01,gear,throttle:1}),after=mix({speed:at,gear:gear+1,throttle:1})
    assert.ok(Math.abs(before.rpm-4500)<120,`gear ${gear}: ${before.rpm}`)
    assert.ok(after.rpm<before.rpm*.75,`upshift from ${gear}`)
    assert.ok(mix({speed:at/2,gear,throttle:1}).rpm<before.rpm)
  }
  assert.ok(mix({speed:60,gear:4,throttle:1}).rpm<=redline)
  // A gear change drops revs and load briefly.
  const pulling=mix({speed:12,gear:2,throttle:1}),shifting=mix({speed:12,gear:2,throttle:1,shifting:true})
  assert.ok(shifting.rpm<pulling.rpm&&shifting.level<pulling.level)
})

test('throttle opens the filter and lifts the level more than the pitch; squeal follows the skid',()=>{
  const coast=mix({speed:12,gear:2}),pull=mix({speed:12,gear:2,throttle:1})
  assert.equal(coast.rpm,pull.rpm)
  assert.ok(pull.cutoff>coast.cutoff*1.5&&pull.level>coast.level)
  assert.ok(mix({throttle:1}).rpm>idleRpm,'a blip at standstill raises the revs')
  assert.equal(mix({speed:12,gear:2}).squeal,0)
  const light=mix({speed:12,gear:2,skid:.3}),hard=mix({speed:12,gear:2,skid:1})
  assert.ok(light.squeal>0&&hard.squeal>light.squeal*3&&hard.squealBand>light.squealBand)
})

test('tyre timbre follows the surface and wet pavement adds spray in either direction',()=>{
  const moving={speed:12,gear:2}
  const dry=mix({...moving,surface:'asphalt'}),wet=mix({...moving,surface:'asphalt',wet:true})
  assert.ok(dry.roll>0&&dry.spray===0&&wet.spray>0)
  assert.equal(wet.roll,dry.roll)
  assert.deepEqual(wet,mix({...moving,surface:'asphalt',wet:true,speed:-12}))
  assert.deepEqual(dry,mix({...moving,surface:'unknown'}))
  for(const surface of ['concrete','plates','bridge','metal','pavers','grass','earth','sand','compacted','gravel']){
    const other=mix({...moving,surface,wet:true})
    assert.notEqual(other.rollBand,dry.rollBand,surface)
    assert.ok(other.roll>0&&other.spray>0&&other.spray<=wet.spray)
    assert.equal(other.rpm,dry.rpm)
  }
  assert.ok(mix({...moving,surface:'gravel'}).roll>dry.roll)
  assert.ok(mix({speed:5}).roll<dry.roll)
})

test('joints trigger once per counter advance and no tyre layer sounds when stationary or muted',()=>{
  const plates={...base,speed:9,surface:'plates',wet:true,joints:4}
  assert.ok(engineMix(plates,3).knock>0)
  assert.equal(engineMix(plates,0).knock,engineMix(plates,3).knock)
  assert.equal(engineMix(plates).knock,0)
  assert.equal(engineMix(plates,4).knock,0)
  assert.equal(engineMix(plates,5).knock,0)
  for(const state of [{speed:0},{audible:false},{drive:false}]){
    const m=engineMix({...plates,...state},3)
    assert.equal(m.knock,0)
    assert.equal(m.roll,0)
    assert.equal(m.spray,0)
  }
})

test('garage cars have distinct resonances and launch without a sudden rpm dip',()=>{
  const cars=Array.from({length:5},(_,model)=>mix({model}))
  for(const key of ['pipe','air','roughness'] as const)
    assert.equal(new Set(cars.map(m=>m[key])).size,cars.length)
  for(let speed=0;speed<4;speed+=.1)
    assert.ok(mix({speed,throttle:1}).rpm<=mix({speed:speed+.1,throttle:1}).rpm)
})

test('recorded bands cover the entire rev range with continuous equal-power fades',async()=>{
  const {samples}=await import('../src/recordings.ts')
  const {default:clips}=await import('../assets/engine-loops.json',{with:{type:'json'}})
  assert.equal(engineBands.length,4)
  for(const {pcm,frames} of clips){
    const data=samples(pcm)
    assert.equal(data.length,frames)
    const rms=Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/frames)
    assert.ok(rms>.12&&rms<.2)
    assert.ok(Math.abs(data[0]-data[frames-1])<rms)
  }
  for(let rpm=idleRpm;rpm<=redline;rpm+=5){
    const gains=engineBands.map((_,i)=>bandGain(i,rpm))
    assert.ok(Math.abs(gains.reduce((sum,g)=>sum+g*g,0)-1)<1e-6)
    assert.ok(gains.filter(g=>g>.001).length<=2)
  }
})

test('load follows grade and acceleration without detuning a locked gear',()=>{
  for(let model=0;model<5;model++)for(const sign of [1,-1]){
    const run={model,speed:sign*7,gear:1,throttle:.75}
    const climb=mix({...run,grade:sign*.09}),down=mix({...run,grade:-sign*.09})
    assert.equal(climb.rpm,down.rpm)
    assert.ok(climb.level>down.level&&climb.intake>down.intake)
    assert.ok(mix({...run,acceleration:sign*5}).level>mix(run).level)
    assert.ok(mix({...run,throttle:0}).coast>.95)
    assert.ok(mix({model}).rattle>mix(run).rattle)
    assert.equal(mix({...run,audible:false}).wind,0)
  }
})

test('overrun is seamless and wet tyres dry gradually',async()=>{
  const {roadWetness}=await import('../src/engineSound.ts')
  const {samples}=await import('../src/recordings.ts')
  const {default:clip}=await import('../assets/overrun.json',{with:{type:'json'}})
  const pcm=samples(clip.pcm)
  assert.equal(pcm.length,clip.frames)
  assert.ok(Math.abs(pcm[0]-pcm.at(-1)!)<.01)
  const wetness=roadWetness(1,0,25)
  assert.ok(wetness>.3&&wetness<.7)
  assert.ok(mix({speed:12,wetness}).spray>0)
  assert.equal(roadWetness(wetness,1,.1),1)
  assert.ok(roadWetness(1,0,240)<.002)
})

test('wheelbase times suspension, gravel follows distance and pause clears impacts',async()=>{
  const {cabinEvents}=await import('../src/cabinSound.ts')
  const heard:string[]=[]
  const frame=cabinEvents(part=>heard.push(part),()=>.5)
  const run={...base,speed:9,distance:10,wheelbase:2.5}
  frame({...run,iron:true},.1,0)
  assert.deepEqual(heard,['suspension','metal'])
  heard.length=0
  frame({...run,distance:12.4},.1,0)
  assert.equal(heard.length,0)
  frame({...run,distance:12.5},.1,0)
  assert.deepEqual(heard,['suspension'])
  frame({...run,distance:13},.1,.2)
  heard.length=0
  frame({...run,audible:false},.1,0)
  frame({...run,distance:23},.1,0)
  assert.equal(heard.length,0)
  for(let i=0;i<5;i++)frame({...run,surface:'gravel',distance:23},.1,0)
  assert.deepEqual(heard,['stone','suspension'])
  heard.length=0
  frame({...run,handbrake:true,gear:2},.1,0)
  assert.deepEqual(heard,['dash','relay'])
})

test('the starter fires once on entry, never on unmute or tab resume',async()=>{
  const {ignition}=await import('../src/engineSound.ts')
  const start=ignition()
  assert.equal(start(false,true),false)
  assert.equal(start(true,true),true)
  assert.equal(start(true,true),false)
  assert.equal(start(true,false),false)
  assert.equal(start(true,true),false)
  assert.equal(start(false,true),false)
  assert.equal(start(true,false),false)
  assert.equal(start(true,true),false)
  assert.equal(start(false,true),false)
  assert.equal(start(true,true),true)
})

test('physical axle impacts do not schedule a third suspension knock',async()=>{
  const {cabinEvents}=await import('../src/cabinSound.ts')
  const heard:string[]=[]
  const frame=cabinEvents(part=>heard.push(part),()=>.5)
  const run={...base,speed:9,wheelImpact:2,wheelbase:2.5}
  frame({...run,distance:10},.1,.2)
  frame({...run,distance:12.5},.1,.2)
  frame({...run,distance:15},.1,0)
  assert.deepEqual(heard,['suspension','dash','suspension','dash'])
})

test('the deeper wheel strike sounds stronger without replay on the next frame',()=>{
  const run={...base,speed:10,joints:1}
  const deep={...run,wheelImpact:3}
  assert.ok(engineMix(deep,0).knock>engineMix({...run,wheelImpact:1},0).knock)
  assert.equal(engineMix(deep,1).knock,0)
})

test('fifth gear settles at cruise and automatic downshifts blip before engagement',()=>{
  const fifth=mix({gear:5,speed:38})
  assert.equal(fifth.rpm,38*91)
  const fourth={gear:4,speed:35}
  const blip=mix({...fourth,shifting:true,downshift:true})
  assert.ok(blip.rpm>mix(fourth).rpm&&blip.intake>mix(fourth).intake)
  assert.equal(mix({...fourth,downshift:true}).rpm,mix(fourth).rpm)
})

test('lateral slip raises tyre pitch at equal skid, high revs open the intake',()=>{
  const turn={gear:3,speed:22,skid:.7}
  assert.ok(mix({...turn,side:-5}).squealBand>mix(turn).squealBand)
  assert.ok(mix({...turn,throttle:1}).intake>mix({...turn,speed:17,throttle:1}).intake)
})

test('desktop motor emphasises throttle, shift cuts and high speed air without lifting idle',()=>{
  const run={speed:30,gear:4,throttle:1}
  const desktop=mix({...run,desktop:true}),normal=mix(run)
  assert.equal(mix({desktop:true}).level,mix({}).level)
  assert.equal(desktop.rpm,normal.rpm)
  assert.ok(desktop.level>normal.level&&desktop.intake>normal.intake)
  assert.ok(desktop.wind>normal.wind&&mix({desktop:true,speed:45}).wind>desktop.wind)
  assert.equal(mix({...run,desktop:true,shifting:true}).level,mix({...run,shifting:true}).level)
  const muted=mix({...run,desktop:true,audible:false})
  assert.equal(muted.wind+muted.level+muted.intake,0)
})

test('straight-line wind stays soft and low even beyond motorway speed',()=>{
  for(const desktop of [false,true]){
    const at=(speed:number)=>mix({desktop,speed,gear:5,throttle:1})
    assert.equal(at(0).wind,0)
    assert.ok(at(20).wind>0&&at(20).wind<at(40).wind)
    assert.equal(at(60).wind,at(46).wind)
    for(const speed of [20,30,40,46,60]){
      const m=at(speed)
      assert.ok(m.wind<m.roll*.15&&m.windBand<=560)
      assert.equal(m.squeal,0)
    }
    assert.equal(mix({desktop,speed:46,drive:false}).wind,0)
    assert.equal(mix({desktop,speed:46,audible:false}).wind,0)
  }
})

test('behind the car the wind grows with speed up to the tyre noise, and the cabin stays quiet',()=>{
  const at=(speed:number,outside=true)=>mix({outside,desktop:true,speed,gear:5,throttle:1})
  assert.equal(at(0).wind,0)
  assert.ok(at(10).wind<at(10).roll*.15,'yards stay calm')
  assert.ok(at(40).wind>at(20).wind*3.5)
  assert.ok(at(46).wind<at(46).roll*1.3)
  assert.ok(at(40,false).wind<at(40).wind*.25)
  assert.equal(mix({outside:true,speed:46,audible:false}).wind,0)
})

test('engine growl follows the pedal and eases at cruise, on shifts and on lift',()=>{
  const run={gear:3,speed:20,throttle:1}
  const full=mix(run),partial=mix({...run,throttle:.45})
  assert.ok(full.growl>partial.growl&&partial.growl>0)
  assert.equal(full.rpm,partial.rpm)
  assert.ok(mix({...run,gear:5,speed:40}).growl<full.growl)
  for(const state of [{speed:0},{throttle:0},{shifting:true},{drive:false},{audible:false}])
    assert.equal(mix({...run,...state}).growl,0)
})

test('locked tyres rustle on dirt and hiss on wet pavement',()=>{
  const lock={speed:16,handbrake:true}
  const dry=mix(lock),dirt=mix({...lock,surface:'earth'}),wet=mix({...lock,wet:true})
  assert.ok(dirt.brakeBand<dry.brakeBand)
  assert.ok(wet.brakeBand>dry.brakeBand)
  assert.ok(wet.spray>mix({speed:16,wet:true}).spray)
})

test('a brief lock can chirp on release, never while held or after mute',async()=>{
  const {gripReturn}=await import('../src/engineMix.ts')
  const frame=gripReturn(),lock={...base,speed:16,handbrake:true,skid:1},roll={...lock,handbrake:false,skid:0}
  assert.equal(frame(lock),false)
  assert.equal(frame({...lock,skid:0}),false)
  assert.equal(frame(roll),true)
  assert.equal(frame(roll),false)
  frame(lock);frame({...lock,audible:false})
  assert.equal(frame(roll),false)
})

test('the foot brake squeaks as the car slows even without tyre slip',()=>{
  const pedal={braking:true,speed:3}
  assert.ok(mix(pedal).pads>mix({...pedal,speed:18}).pads)
  assert.equal(mix(pedal).squeal,0)
  for(const off of [{drive:false},{audible:false},{braking:false},{handbrake:true},{speed:0}])
    assert.equal(mix({...pedal,...off}).pads,0)
})

test('a hard skid cuts through the engine, with a softer wet and low-speed tail',()=>{
  const lock={speed:16,skid:1,handbrake:true}
  const peak=mix(lock).squeal
  assert.ok(peak>.075&&peak<.12)
  assert.ok(mix({...lock,wet:true}).squeal<peak)
  assert.ok(mix({...lock,skid:.25}).squeal<peak*.3)
})
