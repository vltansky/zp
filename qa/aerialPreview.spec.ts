import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {gunzipSync} from 'node:zlib'
import sharp from 'sharp'
import {previewData,previewScript,sheets} from '../aerialPreview.mjs'
import {arrivalFraming} from '../src/arrivalFraming.ts'
import {cityPayload} from '../cityPayload.mjs'
import {openingCity} from '../openingCity.mjs'
import {World} from '../src/geography.ts'
import {shoreline} from '../src/shoreline.ts'
import {Player} from '../src/motion.ts'
import {pickSeason} from '../src/season.ts'

function dimensions(bytes:Buffer){
  const extended=bytes.toString('ascii',12,16)==='VP8X'
  const width=extended?bytes.readUIntLE(24,3)+1:bytes.readUInt16LE(26)
  const height=extended?bytes.readUIntLE(27,3)+1:bytes.readUInt16LE(28)
  return [width,height]
}

const payload=cityPayload()
test('aerial destination matches the starter lane and includes the river, terrain and solid roofs',()=>{
  const d=previewData(payload)
  const w=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const player=new Player(w)
  player.place(w.city.places[0])
  assert.ok(player.toggle('opening'))
  assert.deepEqual(d.pose,[player.x,player.y,player.z,player.yaw])
  // The upper corners of the landscape poster see far beyond the car.
  // Check both crops against the baked terrain, including lower ground.
  const {height,tilt,lens}=arrivalFraming
  const [cx,cy,cz,yaw]=d.pose
  const setback=height*Math.tan(tilt)
  for(const aspect of [2,.75])for(const y of [-1,1])for(const side of [-1,1]){
    const depth=(height+cy-Math.min(...d.hills)/2)/(Math.cos(tilt)-y*Math.sin(tilt)/lens)
    const ahead=depth*(Math.sin(tilt)+y*Math.cos(tilt)/lens)-setback
    const lateral=side*depth*aspect/lens
    const x=cx+Math.sin(yaw)*ahead+Math.cos(yaw)*lateral
    const z=cz-Math.cos(yaw)*ahead+Math.sin(yaw)*lateral
    assert.ok(x>d.x0&&x<d.x0+d.size&&z>d.z0&&z<d.z0+d.size,'terrain covers '+[x,z])
  }
  // Follow the island, the mapped dam crest and both halves of Sobornyi in order.
  const marks=[[-2620,-790],[-1974,-2203],[-1629,-2099],[-1410,-1797],[-1120,-1450],[-692,-1100],[-295,-774]]
  const views=d.route.map(([time,x,z,h,angle,tilt],i)=>{
    assert.ok(!i||time>d.route[i-1][0])
    assert.ok(x>d.x0&&x<d.x0+d.size&&z>d.z0&&z<d.z0+d.size)
    const reach=h*Math.tan(tilt)
    return [x+reach*Math.sin(angle),z-reach*Math.cos(angle)]
  })
  const [sx,sz]=views[0], [ex,ez]=views.at(-1)!
  assert.ok(Math.hypot(sx-marks[0][0],sz-marks[0][1])<30)
  assert.ok(Math.hypot(ex-player.x,ez-player.z)<.01)
  let index=0
  for(const [,x,z] of d.route.slice(0,-1)){
    const [a,b]=marks[index]
    if(Math.hypot(x-a,z-b)<(index===0?350:65))index++
  }
  assert.equal(index,marks.length)
  const [ax,az]=w.city.places[0].p
  assert.ok(Math.hypot(ex-ax,ez-az)<25)
  assert.ok(d.route.at(-1)[0]>=14&&d.route.at(-1)[3]>=150)
  assert.equal(d.areas.filter(([type])=>type==='pier').length,48)
  assert.equal(d.hills.length,(d.n+1)**2)
  assert.ok(d.hills.every(Number.isFinite))
  assert.ok(d.areas.some(([type,p])=>type==='water'&&p.length>100))
  assert.ok(d.crossings.length>0&&d.crossings.every(c=>c.every(Number.isFinite)))
  for(const encoded of [d.survey,d.foliage])assert.equal(Buffer.from(encoded,'base64').toString('ascii',8,12),'WEBP')
  assert.ok(d.buildings.length>1000)
  for(const [height,,outline,roof] of d.buildings){
    assert.ok(height>0)
    assert.ok(roof.length>=3&&roof.length%3===0)
    assert.ok(roof.every(i=>i>=0&&2*i<outline.length))
  }
})

test('the flight covers mapped paths and detail textures along the whole route',()=>{
  const d=previewData(payload)
  const city=JSON.parse(gunzipSync(Buffer.from(payload,'base64')))
  const water=city.areas.filter(a=>a.type==='water').map(shoreline)
  for(const [i,j,code] of d.trees){
    const bytes=Buffer.from(code,'base64')
    assert.equal(bytes.length%3,0)
    for(let k=0;k<bytes.length;k+=3){
      const x=i*128+bytes[k]*.5+.25,z=j*128+bytes[k+1]*.5+.25
      assert.ok(!water.some(hit=>hit(x,z)),'tree in water at '+[x,z])
    }
  }
  const packed=new Set(d.roads.map(([,,p])=>p.join(',')))
  for(const [,x,z,h,angle,tilt] of d.route){
    const u=x+h*Math.tan(tilt)*Math.sin(angle),v=z-h*Math.tan(tilt)*Math.cos(angle)
    assert.ok(sheets.some(([,a,b,size])=>Math.max(Math.abs((u-a)/size-.5),Math.abs((v-b)/size-.5))<.43))
    for(const {p,id} of city.roads){
      if(!p.some(([a,b])=>Math.hypot(x-a,z-b)<400))continue
      assert.ok(packed.has(p.flat().map(t=>Math.round(t*4)/4).join(',')),'missing road '+id)
    }
  }
  assert.equal(d.runway.length,48)
  assert.ok(d.runway.flat().every(Number.isFinite))
  let total=0
  for(const [name,,,,res] of sheets){
    const bytes=readFileSync(new URL('../assets/'+name+'.webp',import.meta.url))
    assert.deepEqual(dimensions(bytes),[res,res])
    total+=bytes.length
  }
  assert.ok(total<2*1024*1024)
})

test('both posters retain the cover aspect ratios and photographic detail',async()=>{
  for(const [file,aspect] of [['arrival',2],['arrival-portrait',.75]]){
    const bytes=readFileSync(new URL('../assets/'+file+'.webp',import.meta.url))
    const [width,height]=dimensions(bytes)
    assert.equal(width/height,aspect)
    const {channels}=await sharp(bytes).stats()
    assert.ok(channels.some(channel=>channel.stdev>12),'empty compositor frame')
  }
})

test('inline script fits the opening page and skips excluded launches without allocating a canvas',()=>{
  const script=previewScript()
  assert.ok(script.length<6000)
  assert.doesNotMatch(script,/js\.arcgis\.com|wayback\.maptiles|SceneView/)
  assert.doesNotMatch(script,/<\/script/i)
  for(const option of ['?menu','?qa','#april','reduced','?qa&season=winter']){
    const {hash,search}=new URL(option,'https://example.org/')
    const window={},dressed=new Set<string>()
    const documentElement={classList:{toggle:(name:string,on:boolean)=>{if(on)dressed.add(name)}}}
    runInNewContext(script,{window,location:{hash,search},URLSearchParams,
      matchMedia:()=>({matches:option==='reduced'}),document:{documentElement,getElementById:()=>({})}})
    assert.ok(!('zpArrival' in window))
    // The loading picture and the game agree on the season.
    assert.equal(dressed.has('winter'),pickSeason(search,undefined)==='winter')
  }
})

test('the opening district supports moving traffic before the full map arrives',async()=>{
  const {Scene,InstancedMesh}=await import('three')
  const {openingTraffic}=await import('../src/openingTraffic.ts')
  const w=new World(JSON.parse(gunzipSync(openingCity(Buffer.from(payload,'base64')))))
  const p=new Player(w)
  p.place(w.city.places[0])
  assert.ok(p.toggle('opening'))
  const scene=new Scene(),step=openingTraffic(scene,w,p)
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
})

test('the opening uses four light building layers per orientation and no second renderer',async()=>{
  assert.doesNotMatch(previewScript(),/canvas|Worker|webgl|arrival-river|arrival-avenue/i)
  const layouts=JSON.parse(readFileSync(new URL('../assets/arrival-layout.json',import.meta.url),'utf8'))
  for(const [orientation,name] of ['arrival','arrival-portrait'].entries()){
    const {width,height,sheets}=layouts[orientation]
    assert.equal(sheets.length,4)
    assert.ok(sheets.flat().length>=50)
    const read=(suffix:string)=>readFileSync(new URL('../assets/'+name+suffix+'.webp',import.meta.url))
    const base=read('')
    assert.deepEqual(dimensions(base),[width,height])
    let total=base.length+readFileSync(new URL('../assets/arrival-clouds.webp',import.meta.url)).length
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
