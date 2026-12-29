import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compile,sample} from '../skills/zp-reel/plan.mjs'
import {readFileSync} from 'node:fs'
import winter from '../skills/zp-reel/winter.json' with {type:'json'}

const {bounds,places}=JSON.parse(readFileSync('data/city.json','utf8'))
const city={bounds,places}
const stop={id:'one',seconds:2,place:'april'}
test('winter edit preserves seven shots, the driving opener and both dissolves',()=>{
  const plan=compile(winter,city)
  assert.equal(plan.total,688)
  assert.equal(plan.timeline.length,7)
  assert.equal(plan.timeline[0].drive,true)
  assert.equal(plan.timeline.at(-1).start,580)
})
test('an unnamed street can have any number of keys and cross the yaw seam',()=>{
  const keys=[3,-3,0].map((yaw,i)=>({eye:[i,2,3],aim:[4,3,5],car:[i,0,yaw]}))
  const [shot]=compile({shots:[{id:'a',seconds:1,keys,linear:true}]},city).timeline
  assert.deepEqual(shot.anchor,[0,3])
  assert.equal(sample(shot,.25).car[2],Math.PI)
  assert.deepEqual(sample(shot,.5).eye,keys[1].eye)
  assert.deepEqual(sample(shot,1).eye,keys[2].eye)
})
test('resolve a stop and hold its lens for stills',()=>{
  const [shot]=compile({shots:[stop]},city).timeline
  assert.deepEqual(sample(shot,0).eye,[shot.anchor[0],1.7,shot.anchor[1]])
  assert.deepEqual(sample(shot,0),sample(shot,1))
})
test('reject unusable edits before launching Chrome',()=>{
  for(const bad of [{seconds:0},{hour:24},{weather:'snow'},{place:'missing'},{anchor:[1e8,0]},{fade:1},{keys:[{eye:[0,1,2]}]},{typo:1}])
    assert.throws(()=>compile({shots:[{...stop,...bad}]},city))
  assert.throws(()=>compile({shots:[stop,stop]},city))
  assert.throws(()=>compile({shots:[stop],maxSeconds:1.99},city))
  assert.throws(()=>compile({shots:[stop,{...stop,id:'two',fade:1},{...stop,id:'three',fade:1}]},city))
})

test('every game destination can be filmed without a custom shot',()=>{
  for(const place of places){
    const plan=compile({shots:[{...stop,place:place.id}]},city)
    assert.deepEqual(plan.timeline[0].anchor,place.p)
  }
})

test('radio is optional and spans the edited duration including dissolves',()=>{
  assert.equal(compile(winter,city).radio,undefined)
  const plan=compile({...winter,radio:{station:'naberezhna',track:2,offset:8,volume:.5}},city)
  assert.equal(plan.total,688)
  assert.equal(plan.radio.track,2)
  assert.equal(plan.radio.volume,.5)
})
test('every original station and track is selectable, invalid audio settings fail early',async()=>{
  const {stations}=await import('../src/radioStations.ts')
  const select=radio=>compile({shots:[stop],radio},city).radio
  for(const {id,tracks} of stations)for(const i of tracks.keys()){
    assert.equal(select({station:id,track:i+1}).track,i+1)
  }
  for(const bad of [{station:'https://example.com'},{track:0},{track:1.5},{track:99},{offset:-1},{offset:500},{volume:0},{volume:2},{typo:true}])
    assert.throws(()=>select({station:'naberezhna',...bad}))
})
test('loop at the last bar instead of playing the end-of-broadcast silence',()=>{
  const story={shots:[stop],radio:{station:'naberezhna',track:1,offset:160}}
  assert.throws(()=>compile(story,city),/Offset/)
  assert.equal(compile({...story,radio:{...story.radio,offset:159}},city).radio.offset,159)
})
