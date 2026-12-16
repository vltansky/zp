import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runoff} from '../src/runoff.ts'

test('runoff descends from projecting ledges, fades with distance, and is deterministic',()=>{
  const width=81,height=100,scale=4,bottom=0,length=20
  const initial=()=>new Uint8Array(width*height).fill(255)
  const ledges=[[10,15,3,.2,.3]] as const
  const a=initial(),b=initial()
  runoff(a,width,0,0,scale,bottom,length,20,ledges)
  runoff(b,width,0,0,scale,bottom,length,20,ledges)
  assert.deepEqual(a,b)
  const at=(x:number,y:number)=>a[y*width+x]
  assert.ok(at(38,55)<255)
  assert.equal(at(39,35),255)
  assert.equal(at(2,55),255)
  assert.ok(at(38,95)>at(38,55))
})

test('an overhanging cornice does not stain the next chart in the atlas',()=>{
  const data=new Uint8Array(32*60).fill(255)
  runoff(data,32,1,2,7,0,4,5,[[2,5.6,4,.5,.35]])
  assert.ok(data.slice(38*32).every(v=>v===255))
})

test('a washed wall receives a separate material mask without baking dirt into the illumination',async()=>{
  const {Facades}=await import('../src/wallShade.ts')
  const {wallMaps}=await import('../src/wallMaps.ts')
  const batch={positions:[0,0,0]},atlas=new Facades(0)
  const wall=atlas.face(12,0,10,.9,.9,false,false)
  wall.vertex(batch,0,0,0)
  wall.box(6,5,2,.12,.24,.25)
  const map=wallMaps(atlas)!.texture.image
  assert.equal(map.data.length,2*map.width*map.height)
  assert.equal(map.data[0],255)
  assert.equal(map.data[1],255)
  const line=(h:number)=>Array.from({length:wall.w},(_,i)=>map.data[2*((wall.y+Math.round(h*7))*map.width+wall.x+i)+1])
  assert.ok(Math.min(...line(9.4))<154)
  assert.ok(Math.min(...line(4.5))<210)
  assert.ok(Math.min(...line(7))>238)
})
