import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {gunzipSync} from 'node:zlib'
import sharp from 'sharp'
import {previewScript} from '../aerialPreview.mjs'
import {arrivalScene} from './arrivalScene.mjs'
import {arrivalFraming} from '../src/arrivalFraming.ts'
import {cityPayload} from './sharedPayload.ts'
import {openingCity} from '../openingCity.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {asked} from '../src/cityDay/mode.ts'
import {pickSeason} from '../src/season.ts'

function dimensions(bytes:Buffer){
  const extended=bytes.toString('ascii',12,16)==='VP8X'
  const width=extended?bytes.readUIntLE(24,3)+1:bytes.readUInt16LE(26)
  const height=extended?bytes.readUIntLE(27,3)+1:bytes.readUInt16LE(28)
  return [width,height]
}

const payload=cityPayload()
test('the pictures look along the starter lane from the car the player gets',()=>{
  const scene=arrivalScene(payload)
  const w=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const player=new Player(w)
  player.place(w.city.places[0])
  assert.ok(player.toggle('opening'))
  assert.deepEqual(scene.pose,[player.x,player.z,player.yaw])
  assert.equal(scene.towers.length,2)
  assert.ok(scene.buildings.length>1000)
  assert.ok(scene.areas.some(([type,[p]])=>type==='water'&&p.length>100))
  // The horizon stays in the upper part of the frame.
  const {height,tilt,shift,lens}=arrivalFraming
  const horizon=lens/Math.tan(tilt)-shift
  assert.ok(horizon>.4&&horizon<.9,'horizon at '+horizon)
})

test('both posters retain the cover aspect ratios and photographic detail',async()=>{
  for(const [file,aspect] of [['arrival',2],['arrival-portrait',.75],['arrival-winter',2],['arrival-winter-portrait',.75]] as const){
    const bytes=readFileSync(new URL('../assets/'+file+'.webp',import.meta.url))
    const [width,height]=dimensions(bytes)
    assert.equal(width/height,aspect)
    const {channels}=await sharp(bytes).stats()
    assert.ok(channels.some(channel=>channel.stdev>12),'empty compositor frame')
  }
})

test('inline script fits the opening page and skips excluded launches without allocating a canvas',()=>{
  const script=previewScript()
  assert.ok(script.length<7000)
  assert.doesNotMatch(script,/js\.arcgis\.com|wayback\.maptiles|SceneView/)
  assert.doesNotMatch(script,/<\/script/i)
  for(const option of ['?menu','?qa','#april','reduced','?qa&season=winter','?menu&season=summer','?menu&season=other','?menu&fair=1']){
    const {hash,search}=new URL(option,'https://example.org/')
    const window={},dressed=new Set<string>()
    const documentElement={classList:{toggle:(name:string,on:boolean)=>{if(on)dressed.add(name)}}}
    runInNewContext(script,{window,location:{hash,search},URLSearchParams,
      navigator:{webdriver:true},matchMedia:()=>({matches:option==='reduced'}),document:{documentElement,getElementById:()=>({})}})
    assert.ok(!('zpArrival' in window))
    // The loading picture and the game agree on the season.
    assert.deepEqual([...dressed],[pickSeason(search,undefined)],option)
  }
})

test('the loading picture turns to summer with the October fair',()=>{
  const script=previewScript()
  for(const [now,search] of [['2027-10-03T12:00','?menu'],['2027-10-03T12:00','?menu&season=winter'],['2027-10-15T12:00','?menu'],['2027-09-30T12:00','?menu']]){
    const dressed=new Set<string>(),day=new Date(now)
    const documentElement={classList:{toggle:(name:string,on:boolean)=>{if(on)dressed.add(name)}}}
    runInNewContext(script,{window:{},location:{hash:'',search},URLSearchParams,Date:class{constructor(){return day}},
      navigator:{webdriver:false,userAgent:''},matchMedia:()=>({matches:true}),document:{documentElement,getElementById:()=>({}),querySelector:()=>null}})
    assert.deepEqual([...dressed],[pickSeason(search,undefined,undefined,asked(search,day))],now+search)
  }
})

test('the opening district supports moving traffic before the full map arrives',async()=>{
  const {Scene,InstancedMesh}=await import('three')
  const {openingTraffic}=await import('../src/openingTraffic.ts')
  const w=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const p=new Player(w)
  p.place(w.city.places[0])
  assert.ok(p.toggle('opening'))
  const scene=new Scene(),{frame:step,traffic}=openingTraffic(scene,w,p)
  const pools=scene.children.filter(o=>o instanceof InstancedMesh)
  function positions(){
    return pools.flatMap(m=>Array.from(m.instanceMatrix.array.slice(0,m.count*16)))
  }
  step(0)
  const start=positions()
  assert.ok(start.length>0)
  assert.ok(start.every(Number.isFinite))
  assert.equal(p.obstacle(p.x,p.z,.93),false)
  for(let i=0;i<30;i++)step(1/30)
  assert.notDeepEqual(positions(),start)
  assert.ok(positions().every(Number.isFinite))
  const next=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const expanded=openingTraffic(new Scene(),next,p,traffic)
  const visible=traffic.cars.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<135)
  assert.ok(visible.length)
  for(const c of visible){
    const copy=expanded.traffic.cars.find(o=>o.seed===c.seed)
    assert.ok(copy)
    assert.deepEqual([copy.x,copy.z,copy.speed,copy.metres],[c.x,c.z,c.speed,c.metres])
    assert.ok(expanded.traffic.lanes.includes(copy.lane)&&copy.lane.next.includes(copy.exit))
  }
  expanded.frame(1/30)
})

test('the opening uses four light building layers per orientation and no second renderer',async()=>{
  assert.doesNotMatch(previewScript(),/canvas|Worker|webgl/i)
  const layouts=JSON.parse(readFileSync(new URL('../assets/arrival-layout.json',import.meta.url),'utf8'))
  for(const [index,name] of ['arrival','arrival-portrait','arrival-winter','arrival-winter-portrait'].entries()){
    const {width,height,sheets}=layouts[index%2]
    assert.equal(sheets.length,4)
    assert.ok(sheets.flat().length>=50)
    const read=(suffix:string)=>readFileSync(new URL('../assets/'+name+suffix+'.webp',import.meta.url))
    const base=read('')
    assert.deepEqual(dimensions(base),[width,height])
    let total=base.length
    for(let i=1;i<=4;i++){
      const layer=read('-'+i)
      total+=layer.length
      assert.deepEqual(dimensions(layer),dimensions(base))
      // An animated crop must never pick up a neighbour, and switching to
      // the completed sheet must not reveal any missing walls.
      const alpha=await sharp(layer).extractChannel(3).raw().toBuffer()
      const used=new Uint8Array(width*height)
      for(const [left,top,w,h] of sheets[i-1]){
        assert.ok(left>=0&&top>=0&&left+w<=width&&top+h<=height)
        let visible=false
        for(let y=top;y<top+h;y++)for(let x=left;x<left+w;x++){
          const k=y*width+x
          assert.equal(used[k],0)
          used[k]=1
          visible||=alpha[k]>0
        }
        assert.ok(visible,'empty building '+[name,i,left,top])
      }
      assert.ok(alpha.every((a,k)=>!a||used[k]),'all pixels covered')
    }
    assert.ok(total<250*1024)
  }
})
