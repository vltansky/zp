import {random as seeded,type World} from '../src/geography.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {firstSparrow,birdHabitat,sparrowCalls,birdDurations,birdRate} from '../src/localBirds.ts'
import {birdSchedule,birdInterval,recordedBird,ambientMix,birdCall,brakeHiss,footfall,streetClip,seatPool,soundVoices,type Scene} from '../src/soundScene.ts'
import {colour,mode,processor,seat,seatStride,seats,shot,shotStride,shots} from '../src/soundField.ts'

import {vehicleClips,cityClips,carHorns,busHorns,chatter,dogVoices} from '../src/streetClips.ts'
import {horn,streetSchedule} from '../src/streetSounds.ts'
import {packedWorld} from './packedWorld.ts'

const clips=cityClips()
const listener={x:0,z:0,yaw:0}
const city=[{type:'fountain',p:[-7,4]},{type:'tree',p:[2,-6]},{type:'bus_stop',p:[3,4]}] as const
const bus={x:5,z:0,speed:11}
test('turning the listener reverses water and tyre direction without changing their gain',()=>{
  const scene=ambientMix(listener,city,[bus],14,false)
  const turned=ambientMix({...listener,yaw:Math.PI},city,[bus],14,false)
  assert.ok(scene.water.pan<0&&scene.road.pan>0&&scene.road.gain>0)
  assert.ok(turned.water.pan>0&&turned.road.pan<0)
  assert.equal(scene.water.gain,turned.water.gain)
  assert.equal(scene.road.gain,turned.road.gain)
  assert.equal(ambientMix(listener,city,[],14,false).road.gain,0)
  assert.equal(ambientMix(listener,city,[{...bus,speed:0}],14,false).road.gain,0)
})

test('daylight bird calls follow trees, quiet in rain, at night and after leaving the source',()=>{
  for(const hour of [5,14,20.5])assert.ok(Number.isFinite(birdInterval(hour)))
  assert.ok(ambientMix(listener,city,[],14,false).birds.gain>0)
  assert.equal(ambientMix(listener,city,[],1,false).birds.gain,0)
  assert.equal(ambientMix(listener,city,[],14,true).birds.gain,0)
  const far=ambientMix({...listener,z:140},city,[bus],14,false)
  assert.ok(Object.values(far).every(s=>s.gain===0))
})

test('all roads and destinations resolve to a footfall, benches and stops carry voices, and water crosses a tile seam',async()=>{
  const {soundSources}=await import('../src/soundScene.ts')
  const {World}=await import('../src/geography.ts')
  const {packedCity}=await import('./packedCity.ts')
  const w=packedWorld.world
  const sources=soundSources(w,[])
  const chirp=sparrowCalls(w)
  for(const {id,p:[x,z]} of w.city.places){
    const items=sources({x,z,yaw:0})
    const first=chirp(x,z,items,14,false,()=>.5)
    const second=chirp(x,z,items,14,false,()=>.5)
    assert.ok(first&&second,id)
    assert.ok(Math.hypot(x-first.p[0],z-first.p[1])<=70,id)
    assert.notEqual(first.clip,second.clip,id)
    assert.equal(chirp(x,z,items,14,true,Math.random),undefined)
    assert.equal(chirp(x,z,items,2,false,Math.random),undefined)
  }
  const habitat=birdHabitat(w.city.areas)
  const rivers=w.city.areas.filter(a=>a.type==='water'&&a.p.length>=700)
  // The wider crop joins the arms around Khortytsia below the island.
  assert.equal(rivers.length,2)
  for(const river of rivers){
    const [x,z]=river.p[Math.floor(river.p.length/2)]
    assert.equal(habitat(x,z,[],12,false,()=>0)?.clip,0)
  }
  const {roadStep,scuff,stepSurface}=await import('../src/stepSound.ts')
  const {finishFor}=await import('../src/roadFinish.ts')
  for(const road of w.city.roads){
    const material=roadStep(road)
    assert.ok(scuff[material],String(road.id))
    if(road.type==='steps')assert.equal(material,'stair')
    else if(road.surface==='metal')assert.equal(material,'metal')
    else if(finishFor(road)==='gravel')assert.equal(material,'gravel')
    else if(finishFor(road)==='asphalt')assert.equal(material,'asphalt')
  }
  for(const place of w.city.places)assert.ok(scuff[stepSurface(w,...place.p)],place.id)
  for(const item of w.city.items){
    if(item.type!=='bus_stop'&&item.type!=='bench')continue
    const ear={x:item.p[0],z:item.p[1],yaw:0}
    assert.equal(ambientMix(ear,sources(ear),[],15,false).voices.gain,1)
  }
  for(const x of [383,385,390,403,426]){
    const ear={x,z:5-(x-383)*1.2,yaw:0}
    const mix=ambientMix(ear,sources(ear),[],14,false)
    assert.ok(mix.water.gain>.48&&mix.water.gain<=1,x.toString())
  }
})

test('stops, courtyard benches, private yards and buses have bounded local sound',()=>{
  const items=[...city,{type:'yard',p:[-3,4]},{type:'bench',p:[1,-1]}] as const
  const coach={...bus,speed:0,service:{coach:true}}
  const mix=ambientMix(listener,items,[coach,coach],14,false)
  assert.ok(mix.voices.gain>0&&mix.voices.pan>0&&mix.dog.pan<0)
  assert.ok(mix.transit.gain>0&&mix.transit.gain<=1)
  assert.equal(mix.transit.gain,ambientMix(listener,items,[coach],14,false).transit.gain)
  assert.equal(ambientMix(listener,items,[bus],14,false).transit.gain,0)
  for(const quiet of [ambientMix(listener,items,[],2,false),ambientMix(listener,items,[],14,true)]){
    assert.equal(quiet.voices.gain,0)
    assert.equal(quiet.dog.gain,0)
  }
})

test('cadence follows real distance, including stair treads, and resets on interruption',async()=>{
  const {cadence}=await import('../src/stepSound.ts')
  for(const fps of [20,60,120]){
    const step=cadence()
    let hits=0
    for(let i=0;i<fps*10;i++)if(step(1.53/fps,1/fps))hits++
    assert.equal(hits,20)
    step(.4,.2)
    step(0,.1)
    assert.equal(step(.1,.1),false)
    assert.ok(step(.3,.1,.3))
  }
})

const city0={hour:14,rain:false,open:.5,traffic:.5,height:0,inside:false,roof:false,gust:.5} satisfies Scene

test('every continuous source class maps to a bounded voice, and beds follow weather, openness, height and traffic',()=>{
  const items=[...city,{type:'yard',p:[-3,4]},{type:'tree',p:[1,1]}] as const
  const cars=[{x:5,z:0,speed:11,u:1,v:0},{x:-9,z:3,speed:4,u:0,v:1,service:{coach:true}}]
  const layers=(scene:Scene)=>new Set(soundVoices(listener,items,cars as never,scene).map(v=>v.layer))
  assert.deepEqual([...layers(city0)].sort(),['leaves','rumble','transit','tyres','water','wind'])
  assert.ok(layers({...city0,hour:23}).has('crickets'))
  assert.ok(!layers({...city0,hour:23,rain:true}).has('crickets'))
  assert.ok(layers({...city0,rain:true}).has('rain'))
  assert.ok(!layers({...city0,rain:true}).has('roof'))
  assert.ok(layers({...city0,rain:true,inside:true,roof:true}).has('roof'))
  const level=(scene:Scene,layer:string)=>soundVoices(listener,items,[],scene).find(v=>v.layer===layer)!.row.level!
  assert.ok(level({...city0,open:1},'wind')>level({...city0,open:0},'wind'))
  assert.ok(level({...city0,height:1},'wind')>level(city0,'wind'))
  assert.ok(level({...city0,traffic:1},'rumble')>level({...city0,traffic:.1},'rumble'))
  // Parked private cars are silent; a waiting bus idles.
  const parked=soundVoices(listener,items,[{x:5,z:0,speed:0},{x:6,z:0,speed:0,service:{coach:true}}] as never,city0)
  assert.deepEqual(parked.filter(v=>v.layer==='tyres'||v.layer==='transit').map(v=>v.layer),['transit'])
  const moving=soundVoices(listener,[],[cars[0]] as never,city0).find(v=>v.layer==='tyres')!
  assert.equal(moving.row.vx,11)
  for(const v of soundVoices(listener,items,cars as never,{...city0,rain:true,hour:23,inside:true,roof:true,open:1,height:1,traffic:1,gust:1}))
    for(const [name,value] of Object.entries(v.row))assert.ok(Number.isFinite(value)&&(name==='x'||name==='z'||name==='vx'||name==='vz'||value>=0),v.layer+' '+name)
})

test('the seat pool keeps a source on its seat and silences a dropped seat for one post before reuse',()=>{
  const pool=seatPool(2,seatStride)
  const voice=(key:string,priority:number)=>({key,layer:key,priority,row:{level:priority,mode:mode.world,colour:colour.pink}})
  const id=(rows:Float32Array,i:number)=>rows[i*seatStride+seat.id]
  let rows=pool([voice('a',1),voice('b',.5)])
  const [a,b]=[id(rows,0),id(rows,1)]
  assert.ok(a&&b&&a!==b)
  rows=pool([voice('c',2),voice('a',1),voice('b',.1)])
  assert.equal(id(rows,0),a)
  assert.equal(id(rows,1),b,'b keeps its id while fading')
  assert.equal(rows[seatStride+seat.level],0)
  rows=pool([voice('c',2),voice('a',1)])
  assert.ok(id(rows,1)!==b&&id(rows,1)>0,'c takes the released seat')
  assert.equal(rows[seatStride+seat.level],2)
  assert.equal(seatPool(seats,seatStride)(Array.from({length:80},(_,i)=>voice('v'+i,i))).filter((_,i)=>i%seatStride===seat.id&&_>0).length,seats)
})

test('every shot class is finite, audible and short',()=>{
  let n=1
  const random=()=>(n=n*16807%2147483647)/2147483647
  const bus={x:3,z:4,speed:8,service:{coach:true}}
  const all=[...Array.from({length:30},()=>birdCall(2,3,random)),
    brakeHiss(bus as never),footfall('gravel',1.7,1,0,random)]
  for(const rows of all){
    assert.ok(rows.length&&rows.length%shotStride===0)
    for(let o=0;o<rows.length;o+=shotStride){
      assert.ok(rows.subarray(o,o+shotStride).every(Number.isFinite))
      assert.ok(rows[o+shot.kind]===1||rows[o+shot.kind]===2)
      assert.ok(rows[o+shot.level]>0&&rows[o+shot.level]<=.6)
      assert.ok(rows[o+shot.length]>0&&rows[o+shot.length]<2&&rows[o+shot.delay]>=0&&rows[o+shot.delay]<2)
      for(const f of [shot.f0,shot.f1,shot.f2])assert.ok(rows[o+f]>30&&rows[o+f]<12000)
    }
  }
  const steps=footfall('stair',1.7,-1,0,random)
  for(let o=0;o<steps.length;o+=shotStride){
    assert.equal(steps[o+shot.mode],mode.head)
    assert.equal(steps[o+shot.street],0,'footfalls stay audible underground')
  }
})

// Runs the worklet processor in Node with the AudioWorkletGlobalScope names
// stubbed, so the two-ear model is checked on real rendered samples.
function render(setup:(field:{port:{onmessage:(e:{data:unknown})=>void}})=>void,blocks=60,update?:(t:number)=>void,bank=clips){
  const scope=globalThis as Record<string,unknown>
  let Field:new(o:unknown)=>{port:{onmessage:(e:{data:unknown})=>void};process(i:unknown,o:Float32Array[][]):boolean}=undefined!
  scope.sampleRate=48000;scope.currentTime=0
  scope.AudioWorkletProcessor=class{port={onmessage:()=>{}}}
  scope.registerProcessor=(_:string,c:typeof Field)=>{Field=c}
  processor()
  const field=new Field({processorOptions:{firstSparrow,clips:bank,clipRate:birdRate,seats,shots,seat,seatStride,shot,shotStride}})
  setup(field)
  const left:number[]=[],right:number[]=[]
  for(let b=0;b<blocks;b++){
    if(b%40===0)update?.(b*128/48000)
    const out=[new Float32Array(128),new Float32Array(128)]
    field.process([],[out])
    left.push(...out[0]);right.push(...out[1])
    scope.currentTime=(b+1)*128/48000
  }
  return {left,right}
}
const energy=(a:number[])=>Math.sqrt(a.slice(a.length/2).reduce((s,x)=>s+x*x,0)/(a.length/2))
function heard(x:number,z:number,yaw=0){
  return render(field=>{
    const rows=new Float32Array(seats*seatStride)
    Object.assign(rows,{[seat.id]:1,[seat.x]:x,[seat.z]:z,[seat.level]:.5,[seat.colour]:colour.pink,[seat.freq]:900,[seat.q]:.7,[seat.noise]:1})
    field.port.onmessage({data:{pose:[0,0,yaw,1,0],seats:rows}})
  })
}

test('the ears place a source by level, delay and brightness, and turn with the head',()=>{
  const right=heard(10,0),left=heard(-10,0),front=heard(0,-10),back=heard(0,10)
  assert.ok(energy(right.right)>energy(right.left)*1.3)
  assert.ok(energy(left.left)>energy(left.right)*1.3)
  assert.ok(Math.abs(energy(front.left)-energy(front.right))<energy(front.left)*.05)
  assert.ok(energy(back.left)<energy(front.left)*.9,'a source behind is quieter')
  const turned=heard(10,0,Math.PI)
  assert.ok(energy(turned.left)>energy(turned.right)*1.3,'turning around swaps the ears')
  assert.ok(energy(heard(40,0).right)<energy(right.right)*.5,'distance attenuates')
  for(const out of [right,left,front,back])assert.ok([...out.left,...out.right].every(x=>Number.isFinite(x)&&Math.abs(x)<1))
})

test('underground mutes street seats and shots but not footfalls',()=>{
  const steps=footfall('stone',1.7,1,0,Math.random)
  const out=render(field=>{
    const rows=new Float32Array(seats*seatStride)
    Object.assign(rows,{[seat.id]:1,[seat.x]:3,[seat.z]:0,[seat.level]:.5,[seat.colour]:colour.white,[seat.freq]:900,[seat.q]:.7,[seat.noise]:1})
    field.port.onmessage({data:{pose:[0,0,0,0,0],seats:rows,shots:horn({x:3,z:0,speed:5} as never,Math.random)}})
  },20)
  assert.ok(energy([...out.left,...out.right])<1e-6)
  const walk=render(field=>field.port.onmessage({data:{pose:[0,0,0,0,0],shots:steps}}),10)
  assert.ok(Math.max(...walk.left.map(Math.abs))>1e-3)
})

test('city sound unlocks on an activation gesture and resumes before its first await',async()=>{
  const {citySound,audioGestures}=await import('../src/citySound.ts')
  // WebKit grants audio only to these events; pointerdown is not one of them on iOS.
  assert.ok(audioGestures.includes('touchend')&&audioGestures.includes('pointerup')&&audioGestures.includes('keydown'))
  assert.ok(!audioGestures.includes('pointerdown' as never))
  const {World}=await import('../src/geography.ts')
  const {packedCity}=await import('./packedCity.ts')
  const world=packedWorld.world
  const calls:string[]=[]
  const g=globalThis as {AudioContext?:unknown}
  const saved=g.AudioContext
  g.AudioContext=class{
    constructor(){calls.push('new')}
    resume(){calls.push('resume');return Promise.resolve()}
    close(){calls.push('close');return Promise.resolve()}
    audioWorklet={addModule:()=>Promise.reject(Error('no worklet in node'))}
  }
  try{
    const started=citySound(world,[])
    // Still inside the gesture: the context exists and was asked to resume.
    assert.deepEqual(calls,['new','resume'])
    await assert.rejects(started)
  }finally{g.AudioContext=saved}
})

test('street sounds carry through the cabin and crickets keep their rhythm across updates',()=>{
  const pool=seatPool(seats,seatStride)
  const voices=soundVoices(listener,city,[],{...city0,hour:23})
  const ids=()=>Array.from(pool(soundVoices(listener,city,[],{...city0,hour:23}))).filter((_,i)=>i%seatStride===seat.id)
  assert.ok(voices.some(v=>v.layer==='crickets'))
  const first=ids()
  for(let i=0;i<5;i++)assert.deepEqual(ids(),first)
  for(const shots of [birdCall(0,-10,()=>.3),brakeHiss({x:0,z:-10,speed:0}),streetClip([0,-8],chatter[0],1,.14)]){
    const rms=(cabin:number)=>energy(render(field=>{
      field.port.onmessage({data:{pose:[0,0,0,1,cabin],shots}})
    },32).left)
    const street=rms(0),inside=rms(1)
    assert.ok(inside>street*.25&&inside<street,JSON.stringify({inside,street}))
  }
})

test('the minified processor runs without helpers from the game bundle',async()=>{
  const {transform}=await import('esbuild')
  const {browserTarget}=await import('../browserTarget.mjs')
  const {runInNewContext}=await import('node:vm')
  const {code}=await transform('globalThis.worklet='+processor.toString(),{target:browserTarget,minify:true})
  const source=runInNewContext(code).toString()
  let registered=false
  runInNewContext('('+source+')()',{
    AudioWorkletProcessor:class{port={}},
    sampleRate:48000,currentTime:0,
    registerProcessor(name:string,Field:new(options:unknown)=>{process(i:unknown,o:Float32Array[][]):boolean}){
      assert.equal(name,'zp-sound-field')
      const field=new Field({processorOptions:{firstSparrow,clips,clipRate:birdRate,seats,shots,seat,seatStride,shot,shotStride}})
      assert.ok(field.process([],[[new Float32Array(128),new Float32Array(128)]]))
      registered=true
    }
  })
  assert.ok(registered)
})

test('gulls stay by the river, swifts by flats, and all recordings respect the street mute',()=>{
  const habitat=birdHabitat([{type:'water',p:[[0,0],[2000,0],[2000,2000],[0,2000]],
    holes:[[[500,500],[1500,500],[1500,1500],[500,1500]]]}])
  const flats=[{type:'flat',p:[1004,1000]}]
  assert.equal(habitat(-20,500,[],12,false,()=>0)?.clip,0)
  assert.equal(habitat(1000,1000,[],12,false,()=>0),undefined)
  assert.equal(habitat(1000,1000,flats,19,false,()=>0)?.clip,2)
  for(const [x,z] of [[1000,1000],[-20,500]]){
    assert.equal(habitat(x,z,flats,19,true,()=>0),undefined)
    assert.equal(habitat(x,z,flats,23,false,()=>0),undefined)
  }
  for(let clip=0;clip<birdDurations.length;clip++){
    const shots=recordedBird([clip>=firstSparrow?65:12,0],clip,()=>.5)
    const heard=(street:number)=>render(field=>{
      field.port.onmessage({data:{pose:[0,0,0,street,1],shots}})
    },300).right
    assert.ok(energy(heard(1))>.0001)
    assert.equal(energy(heard(0)),0)
  }
})

test('a day of birds includes replies on different trees, quiet spells and a busier dawn',()=>{
  const world={city:{areas:[]},cells:new Map()} as unknown as World
  const birds=birdSchedule(world,seeded(173))
  const trees=[{type:'tree',p:[25,0]},{type:'tree',p:[-25,0]}] as const
  let end=-Infinity,previous=0,run=0,replies=0,rests=0,morning=0,noon=0
  const gaps=new Set<number>()
  for(let frame=0;frame<24*3600*9;frame++){
    const t=frame/9,hour=t/3600,rain=hour>=15&&hour<16
    const call=birds.tick(t,listener,trees,hour,rain)
    if(!call)continue
    assert.ok(hour>=5&&hour<21&&!rain)
    const gap=t-end
    assert.ok(gap>=.17)
    if(gap<1.5){
      assert.notEqual(call[shot.x],previous)
      assert.ok(++run<=2)
      replies++
    }else{
      run=0
      if(gap>18&&gap<60)rests++
    }
    if(hour<9)morning++
    if(hour>=10&&hour<14)noon++
    gaps.add(Math.round(gap*10))
    previous=call[shot.x]
    const length=clips[call[shot.clip]].length/birdRate/call[shot.speed]
    assert.ok(Math.abs(length-call[shot.length])<.001)
    end=t+length
  }
  assert.ok(replies>100&&rests>100&&gaps.size>100)
  assert.ok(morning>noon*1.3)
})

test('a pause or sudden change of weather drops pending replies without replaying missed calls',()=>{
  const world={city:{areas:[]},cells:new Map()} as unknown as World
  const birds=birdSchedule(world,()=>.1)
  const trees=[{type:'tree',p:[25,0]},{type:'tree',p:[-25,0]}] as const
  const tick=(t:number,rain=false)=>birds.tick(t,listener,trees,10,rain)
  assert.equal(tick(0),undefined)
  assert.ok(tick(1))
  birds.reset()
  assert.equal(tick(120),undefined)
  assert.ok(tick(121))
  assert.equal(tick(123,true),undefined)
  assert.equal(tick(140),undefined)
  assert.ok(tick(141))
  assert.equal(tick(141.1),undefined)
})

test('all street clips play spatially, stay bounded and respect the underground mute',()=>{
  for(const clip of [...dogVoices.flat(),...chatter,...carHorns,...busHorns]){
    const shots=streetClip([5,0],clip,1,.35)
    assert.equal(shots[shot.kind],4)
    assert.ok(Math.abs(shots[shot.length]-clips[clip].length/birdRate)<1e-5)
    const hear=(street:number)=>render(field=>{
      field.port.onmessage({data:{pose:[0,0,0,street,0],shots}})
    },140)
    const {left,right}=hear(1)
    assert.ok(energy(right)>energy(left)&&energy(right)>.0001,String(clip))
    assert.ok(right.every(x=>Math.abs(x)<.5))
    assert.equal(energy(hear(0).right),0)
  }
})

test('yards, benches and stops have irregular exchanges, rests and no stale calls',()=>{
  for(const type of ['yard','bench','bus_stop']){
    const schedule=streetSchedule(seeded(77))
    const items=[{type,p:[5,0]}] as const
    const clipsUsed=new Set<number>()
    let end=0,previous=-1,short=0,long=0
    for(let frame=0;frame<9*3600;frame++){
      const t=frame/9
      const call=schedule.tick(t,listener,items,[],14,false)
      if(!call)continue
      const clip=call[shot.clip]
      assert.equal(call[shot.x],5)
      assert.notEqual(clip,previous)
      assert.ok(t>=end)
      if(t-end<2.5)short++
      if(t-end>20)long++
      previous=clip;clipsUsed.add(clip)
      end=t+call[shot.length]
    }
    assert.ok(short>10&&long>10)
    assert.ok((type==='yard'?dogVoices:[chatter]).some(group=>group.length===clipsUsed.size&&group.every(i=>clipsUsed.has(i))))
    for(let t=3600;t<3700;t++)assert.equal(schedule.tick(t,listener,items,[],14,true),undefined)
    for(let t=3700;t<3800;t++)assert.equal(schedule.tick(t,listener,items,[],1,false),undefined)
    for(let t=3800;t<3900;t++)assert.equal(schedule.tick(t,listener,[],[],14,false),undefined)
    schedule.reset()
    assert.equal(schedule.tick(4000,listener,items,[],12,false),undefined)
  }
})

test('traffic horns respond once to an incident, with separate driver and street cooldowns',()=>{
  const schedule=streetSchedule(()=>.1)
  const car={x:8,z:3,speed:12,braking:false,bumped:false}
  const other={...car,x:15}
  const tick=(t:number)=>schedule.tick(t,listener,[],[car,other],14,false)
  for(let i=0;i<100;i++)assert.equal(tick(i/10),undefined)
  car.braking=true;car.speed=0
  const honk=tick(10)!
  assert.ok(carHorns.includes(honk[shot.clip]))
  assert.ok(honk[shotStride+shot.delay]>honk[shot.length])
  other.bumped=true
  assert.equal(tick(10.1),undefined)
  assert.equal(tick(10.2),undefined)
  other.bumped=false
  for(let i=103;i<300;i++)assert.equal(tick(i/10),undefined)
  car.bumped=true
  assert.equal(tick(30),undefined)
  other.bumped=true
  assert.equal(tick(30.1)![shot.x],15)
  for(let i=302;i<1000;i++)assert.equal(tick(i/10),undefined)
  const bus=horn({...car,service:{coach:true}} as never,()=>.1)
  assert.ok(busHorns.includes(bus[shot.clip]))
  assert.equal(bus.length,shotStride)
})

test('a driver stuck behind the player sounds the horn until the road is free',()=>{
  const schedule=streetSchedule(()=>.5)
  const car={x:8,z:3,speed:0,stalled:true,seed:3}
  const at:number[]=[]
  for(let t=0;t<40;t+=.125)if(schedule.tick(t,listener,[],[car],14,false))at.push(t)
  assert.ok(at[0]>4&&at[0]<14&&at.length>=3&&at.length<8,at.join())
  car.stalled=false
  for(let t=40;t<80;t+=.125)assert.equal(schedule.tick(t,listener,[],[car],14,false),undefined)
})

test('a queue gets one delayed horn, with no horns from yielding cars or trams',()=>{
  const queue=Array.from({length:40},(_,seed)=>({x:seed,z:3,speed:0,seed,waiting:{} as never}))
  const run=(cars:typeof queue,hour:number)=>{
    const schedule=streetSchedule(()=>.1)
    const times:number[]=[]
    for(let t=0;t<120;t+=.125)if(schedule.tick(t,listener,[],cars,hour,false))times.push(t)
    return times
  }
  assert.deepEqual(run(queue,14),[4.125])
  assert.deepEqual(run(queue.map(c=>({...c,courtesy:true})),14),[])
  assert.deepEqual(run(queue.map(c=>({...c,tram:true})),14),[])
  assert.deepEqual(run(queue,1),[])
})

test('recorded traffic crosses the stereo field and fades on both sides of the listener',()=>{
  const {car,bus,trolley,tram}=vehicleClips
  for(const [kind,expected] of [[{},car],[{service:{coach:true}},[bus]],[{service:{trolley:true}},[trolley]],
    [{service:{trolleybus:true}},[trolley]],[{tram:true},[tram]]] as const){
    const source={...kind,x:-48,z:-4,speed:12,u:1,v:0}
    const pool=seatPool(seats,seatStride)
    let post:(t:number)=>void
    const {left,right}=render(field=>{
      post=t=>{
        source.x=t*12-48
        const voice=soundVoices(listener,[],[source] as never,city0).find(v=>v.key===source)!
        assert.ok(expected.includes(voice.row.clip!))
        field.port.onmessage({data:{seats:pool([voice])}})
      }
    },3000,t=>post(t))
    const at=(a:number[],t:number)=>energy(a.slice(t*48000,(t+.5)*48000))
    assert.ok(at(left,3)>1.35*at(right,3))
    assert.ok(at(right,5)>1.35*at(left,5))
    for(const a of [left,right]){
      assert.ok(a.every(Number.isFinite))
      assert.ok(at(a,3.5)>4*Math.max(at(a,0),at(a,7)))
    }
    source.speed=0;source.x=0
    assert.equal(soundVoices(listener,[],[source] as never,city0).some(v=>v.key===source),expected[0]===bus)
  }
})

test('Doppler raises approaching pitch, lowers departing pitch and cancels aboard',()=>{
  const bank=clips.slice()
  bank[vehicleClips.bus]=Float32Array.from({length:birdRate*5},(_,i)=>Math.sin(2*Math.PI*500*i/birdRate))
  const frequency=(vx:number,listenerSpeed:number)=>{
    const {left}=render(field=>{
      const rows=new Float32Array(seats*seatStride)
      Object.assign(rows,{[seat.id]:1,[seat.x]:20,[seat.vx]:vx,[seat.level]:1,[seat.motor]:1,
        [seat.clip]:vehicleClips.bus,[seat.playback]:1})
      field.port.onmessage({data:{pose:[0,0,0,1,0,listenerSpeed,0],seats:rows}})
    },150,undefined,bank)
    return left.slice(4800).filter((x,i,a)=>x>0&&a[i-1]<=0).length/.3
  }
  assert.ok(frequency(-20,0)>525)
  assert.ok(frequency(20,0)<480)
  assert.ok(Math.abs(frequency(20,20)-500)<5)
})

test('walls attenuate both continuous sounds and short recordings without muting them',()=>{
  for(const continuous of [true,false]){
    const hear=(shadow:number)=>energy(render(field=>{
      const rows=new Float32Array(seats*seatStride)
      Object.assign(rows,{[seat.id]:1,[seat.z]:-3,[seat.level]:1,[seat.freq]:4200,[seat.noise]:1,[seat.q]:1,[seat.shadow]:shadow})
      field.port.onmessage({data:continuous?{seats:rows}:{shots:streetClip([0,-3],carHorns[0],1,1),shadows:[shadow]}})
    }).left)
    assert.ok(hear(1)>0&&hear(1)<hear(0)*.45)
  }
})

test('rain follows the visible shower through onset, storm and fade even after the forecast clears',()=>{
  const mix=(amount:number,rain:boolean)=>soundVoices(listener,[],[],{...city0,rain,rainfall:amount,roof:true,inside:true})
  for(const layer of ['rain','roof']){
    const row=(amount:number,rain=true)=>mix(amount,rain).find(v=>v.layer===layer)?.row
    assert.equal(row(0),undefined)
    assert.ok(row(.2,false)!.level!<row(1)!.level!)
    assert.ok(row(1)!.level!<row(1.7)!.level!)
    assert.ok(row(1)!.crackle!<row(1.7)!.crackle!)
  }
})

test('footfalls alternate subtly, compress on a run and add wet contact on hard ground',()=>{
  const step=(side:number,speed=1.7,wet=0)=>footfall('stone',speed,side,wet,()=>.5)
  const walk=step(-1),run=step(-1,4.5)
  assert.ok(run[2*shotStride+shot.delay]<walk[2*shotStride+shot.delay])
  assert.ok(run[shot.level]>walk[shot.level])
  assert.ok(step(-1,1.7,1).length>walk.length)
  for(const side of [-1,1]){
    const out=render(field=>field.port.onmessage({data:{shots:step(side)}}),75)
    const balance=energy(out.right)/energy(out.left)
    assert.ok(side<0?balance<1:balance>1)
    assert.ok(balance>.7&&balance<1.43)
  }
})

test('even running on wet stairs keeps a soft onset and subdued contacts',()=>{
  for(const kind of ['stair','metal','stone','asphalt','snow','gravel','packed','grass','soil','slush'] as const){
    const steps=footfall(kind,4.5,1,1,()=>1)
    for(let i=0;i<steps.length;i+=shotStride)assert.ok(steps[i+shot.level]<.16,kind)
    assert.ok(steps[shot.attack]>=.01&&steps[shotStride+shot.attack]>=.01,kind)
  }
})

test('calm streets lose the traffic floor and strong gusts retain their range',()=>{
  const level=(gust:number,traffic:number,layer:string)=>soundVoices(listener,[],[],{...city0,gust,traffic})
    .find(v=>v.layer===layer)?.row.level??0
  assert.equal(level(.2,0,'rumble'),0)
  assert.ok(level(.2,.1,'rumble')<.1*level(.2,1,'rumble'))
  assert.ok(level(.2,0,'wind')<.3*level(1,0,'wind'))
  assert.ok(level(1,0,'wind')>.14)
})

test('a passing vehicle masks road wash and quieter engines without losing its own direction',()=>{
  const near={x:3,z:0,speed:11}
  const queue=Array.from({length:10},(_,i)=>({x:8+i,z:0,speed:11}))
  const mix=(cars:typeof queue)=>soundVoices(listener,[],cars,city0)
  const wash=(cars:typeof queue)=>mix(cars).find(v=>v.layer==='rumble')!.row.level!
  assert.ok(wash([near])<wash([]))
  assert.equal(wash([{...near,speed:0}]),wash([]))
  const group=mix([near,...queue])
  const level=(voices:typeof group,car:typeof near)=>voices.find(v=>v.key===car)!.row.level!
  assert.equal(level(group,near),level(mix([near]),near))
  assert.ok(level(group,queue[0])<level(mix([queue[0]]),queue[0]))
  const jam=mix(Array.from({length:12},()=>({...near}))).filter(v=>v.layer==='tyres')
  assert.ok(Math.hypot(...jam.map(v=>v.priority))<=.451)
  assert.deepEqual(mix([...queue,near]).find(v=>v.key===near),group.find(v=>v.key===near))
})

test('dry pavement softens heel impact without hiding the surface texture',()=>{
  for(const kind of ['asphalt','stone'] as const){
    const step=footfall(kind,1.7,1,0,()=>.5)
    assert.ok(step[shot.level]<1.3*step[shotStride+shot.level])
  }
})

test('oncoming traffic produces a stronger spatial rush than matching speed',()=>{
  const pass=(v:number,x:number)=>soundVoices({...listener,speed:20},[],[{x,z:0,v,speed:20}],city0)
    .find(voice=>voice.layer==='tyres')!.row
  assert.ok(pass(1,3).noise!>pass(-1,3).noise!)
  assert.equal(pass(1,20).noise,pass(-1,20).noise)
  assert.equal(pass(1,-3).x,-3)
})
