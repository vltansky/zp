import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'

test('a wall near a page boundary occludes both terrain masks without extending collisions',()=>{
  const b={id:1,type:'apartments',levels:5,p:[[110,16],[110,26],[123,26],[123,16]]}
  // World samples the elevation grid during construction, even on an empty tile.
  const terrain={x:0,z:0,nx:2,nz:2,step:128,h:[43,43,43,43]}
  const w=new World({buildings:[b],roads:[],places:[],areas:[],items:[],terrain} as unknown as City)
  assert.deepEqual(w.at(1,0).walls,[])
  assert.deepEqual(w.at(1,0).casters,[b])
  assert.deepEqual(w.at(0,0).casters,[b])
  assert.deepEqual(w.at(2,0).casters,[])
})
test('contact stamps track the terrain even under a rotated car',async()=>{
  const {slope}=await import('../src/groundShade.ts')
  const ground=(x:number,z:number)=>.18*x-.07*z+10
  for(const theta of [0,.27,-1.8,Math.PI]){
    const [sx,sz]=slope(ground,3,8,theta,6,3)
    for(const [u,v] of [[1,1],[-1,-1],[-1,1],[.2,.6]]){
      const x=3+u*6*Math.cos(theta)-v*3*Math.sin(theta)
      const z=8-u*6*Math.sin(theta)-v*3*Math.cos(theta)
      assert.ok(Math.abs(ground(3,8)+u*sx+v*sz-ground(x,z))<1e-7)
    }
  }
})
test('every building influences its own ground tile and supported adjacent tiles',()=>{
  const city=JSON.parse(readFileSync('data/city.json','utf8'))
  const world=new World(city)
  for(const b of world.city.buildings){
    for(const [x,z] of b.p)for(const off of [-7,7])assert.ok(world.near(x+off,z-off).casters.includes(b))
  }
})

test('a canopy occludes the wall below, preserving clear walls and the untouched UV fallback',async()=>{
  const {Facades}=await import('../src/wallShade.ts')
  const atlas=new Facades(0)
  const wall=atlas.face(16,0,11,1,1,false,false)
  const batch={positions:new Array(12)}
  for(const [i,[x,y]] of [[0,0],[16,0],[16,11],[0,11]].entries())wall.vertex(batch,x,y,i*3)
  wall.box(8,5,3,.16,1.1,1.1)
  const baked=atlas.pack()!
  assert.ok(baked.coordinates.get(batch)!.every(value=>value>0))
  const at=(x:number,y:number)=>baked.data[(wall.y+Math.round(y*wall.scale))*baked.width+wall.x+Math.round(x*wall.scale)]
  assert.ok(at(8,4.75)<at(8,3.35))
  assert.ok(at(8,4.75)<at(3,4.75))
  assert.ok(at(8,4.75)<at(8,5.7))
  assert.ok(at(3,1)<at(3,3))
  assert.equal(baked.data[0],255)
})
test('an inside return shades only the corner it meets and follows a rising pavement',async()=>{
  const {Facades}=await import('../src/wallShade.ts')
  const atlas=new Facades(0),batch={positions:[0,0,0]}
  const wall=atlas.face(22,0,10,1,4,true,false)
  wall.vertex(batch,0,0,0)
  const baked=atlas.pack()!
  const at=(x:number,y:number)=>baked.data[(wall.y+Math.round(y*wall.scale))*baked.width+wall.x+Math.round(x*wall.scale)]
  assert.ok(at(.1,7)<at(19,7))
  assert.ok(at(20,4)<at(4,4))
})
test('dense pages keep wall maps in bounds and leave a neutral texel for unused vertices',async()=>{
  const {Facades}=await import('../src/wallShade.ts')
  const atlas=new Facades(0)
  const batch={positions:Array(302*3).fill(0)}
  for(let n=0;n<150;n++){
    const wall=atlas.face(50+n%6,0,22,0,0,false,false)
    wall.vertex(batch,0,0,n*6)
    wall.vertex(batch,50+n%6,22,n*6+3)
  }
  const result=atlas.pack()!
  assert.ok(result.width<=1024&&result.height<=1024)
  const uv=result.coordinates.get(batch)!
  assert.equal(uv.length,604)
  assert.ok(uv.every(x=>x>=0&&x<1))
  assert.ok(uv[0]>0&&uv[1]>0&&uv[2]>uv[0]&&uv[3]>uv[1])
  assert.equal(uv.at(-1),0)
})

test('root flares taper into the stem without detached lower branches or open UV seams',async()=>{
  const {flaredTrunk}=await import('../src/rootFlare.ts')
  const p=flaredTrunk.getAttribute('position')
  const ring=new Map<number,number[]>()
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(!ring.has(y))ring.set(y,[])
    ring.get(y)!.push(Math.hypot(p.getX(i),p.getZ(i)))
  }
  const levels=[...ring.keys()].sort((a,b)=>a-b)
  assert.ok(levels.length>=4)
  const foot=ring.get(levels[0])!,neck=ring.get(levels.at(-1)!)!
  assert.ok(Math.min(...foot)>Math.max(...neck))
  assert.ok(Math.max(...foot)-Math.min(...foot)>.29)
  for(const radii of ring.values())assert.ok(Math.abs(radii[0]-radii.at(-1)!)<1e-5)
  assert.ok(flaredTrunk.index!.count/3<=100)
})
