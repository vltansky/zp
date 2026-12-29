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

test('crash previews preserve duration, initial conditions and native camera',async()=>{
  const {storyboard,verifyEvents}=await import('../skills/zp-reel/scenarios.mjs')
  const list='collision,pileup,rollover'
  const full=compile(storyboard(list,false),city),preview=compile(storyboard(list,true),city)
  assert.equal(preview.total/preview.fps,full.total/full.fps)
  assert.ok(preview.width<full.width)
  assert.deepEqual(preview.timeline.map(s=>s.data),full.timeline.map(s=>s.data))
  assert.ok(full.timeline.every(s=>s.native&&!s.path.length))
  assert.throws(()=>storyboard('bad',true))
  assert.throws(()=>verifyEvents('collision',{}))
  assert.throws(()=>verifyEvents('pileup',{impact:0}))
  assert.throws(()=>verifyEvents('rollover',{impact:15}))
})

test('flat-road game physics repeat the staged impacts without a renderer',async()=>{
  const {fixture}=await import('../skills/zp-reel/physics.mjs')
  const {verifyEvents}=await import('../skills/zp-reel/scenarios.mjs')
  for(const name of ['collision','pileup','rollover']){
    const setup=await fixture(process.cwd(),name)
    const events=setup()()
    verifyEvents(name,events)
    assert.deepEqual(setup()(),events)
    if(name==='pileup')assert.ok(events.secondary>events.impact)
    if(name==='rollover')assert.ok(events.inverted>events.impact)
  }
})

test('capture percentiles use observed samples including one-frame shots',async()=>{
  const {summary}=await import('../skills/zp-reel/capture.mjs')
  assert.deepEqual(summary([{ms:3}],'ms'),{p50:3,p95:3,max:3})
  assert.deepEqual(summary(Array.from({length:20},(_,i)=>({ms:20-i})),'ms'),{p50:10,p95:19,max:20})
})

test('preview board accepts reduced drawing buffers but final video rejects them',async()=>{
  const {mkdtemp,rm}=await import('node:fs/promises')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {default:sharp}=await import('sharp')
  const {board}=await import('../skills/zp-reel/board.mjs')
  const dir=await mkdtemp(join(tmpdir(),'zp-board-'))
  try{
    const plan={width:384,height:216,timeline:[{id:'test',count:1}]}
    await sharp({create:{width:299,height:168,channels:3,background:'black'}}).jpeg().toFile(join(dir,'test-0.jpg'))
    await board(dir,plan,true)
    assert.equal((await sharp(join(dir,'board.jpg')).metadata()).width,1080)
    await assert.rejects(board(dir,plan,false),/Unexpected canvas size/)
  }finally{await rm(dir,{recursive:true,force:true})}
})

test('streaming encodes JPEG buffers in order without a sequence directory',async t=>{
  const {spawnSync}=await import('node:child_process')
  if(['ffmpeg','ffprobe'].some(tool=>spawnSync(tool,['-version']).error))return t.skip('Requires FFmpeg and ffprobe')
  const {mkdtemp,rm,readdir}=await import('node:fs/promises')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {default:sharp}=await import('sharp')
  const {createEncoder}=await import('../skills/zp-reel/encoder.mjs')
  const {inspect}=await import('../skills/zp-reel/radio.mjs')
  const dir=await mkdtemp(join(tmpdir(),'zp-encode-')),encoder=createEncoder({fps:24},dir)
  try{
    for(const background of ['black','white','red'])
      await encoder.write(await sharp({create:{width:128,height:72,channels:3,background}}).jpeg().toBuffer())
    await encoder.finish()
    assert.deepEqual(await readdir(dir),['partial.mp4'])
    const [video]=inspect(join(dir,'partial.mp4'))
    assert.equal(+video.nb_read_frames,3)
    assert.equal(+video.duration,.125)
  }finally{encoder.abort();await rm(dir,{recursive:true,force:true})}
})

test('preview retains intermediate buffer updates, restores draws and releases hooks on error',async()=>{
  const {batch}=await import('../skills/zp-reel/capture.mjs')
  const {runInNewContext}=await import('node:vm')
  let uploads=0,draws=0
  const render=()=>{draws++}
  const renderer={renderBufferDirect:render,info:{render:{calls:1,triangles:1}}}
  const replay={step:100,applyPose:()=>{},pose:undefined as undefined|(()=>void),
    capture:undefined as undefined|((canvas:object)=>void),hold:true}
  const sim={replay,renderer,stats:{dt:.1},player:{}}
  const execute=runInNewContext('('+batch.toString()+')',{sim,performance,clearTimeout,setTimeout})
  const frames=[{index:0,save:true},{index:1,save:false},{index:2,save:true}]
  const canvas={toDataURL:()=>'data:image/jpeg;base64,AAAA'}
  for(const preview of [true,false]){
    uploads=draws=0
    const done=execute({scenario:true,preview,frames})
    for(const _ of frames){
      replay.pose!()
      uploads++
      renderer.renderBufferDirect()
      replay.capture!(canvas)
    }
    const result=await done
    assert.equal(uploads,3)
    assert.equal(draws,preview?2:3)
    assert.equal(result.filter((row:{image?:string})=>row.image).length,draws)
    assert.equal(renderer.renderBufferDirect,render)
    assert.equal(replay.hold,true)
  }
  replay.applyPose=()=>{throw Error('bad pose')}
  const failed=execute({scenario:true,preview:true,frames:[frames[1]]})
  replay.pose!()
  await assert.rejects(failed,/bad pose/)
  assert.equal(renderer.renderBufferDirect,render)
  assert.equal(replay.capture,undefined)
})
