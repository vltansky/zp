import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BufferGeometry,Float32BufferAttribute} from 'three'
import {World} from '../src/geography.ts'
import {size,key} from '../src/grid.ts'
import {terrainStep} from '../src/lawnField.ts'
import {tyreSurface,WheelSupport,tracks} from '../src/vehiclePose.ts'

test('way 539949004 uses the visible road at each tyre and releases the old page',()=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const x=-2730.718681,z=3423.359996,y=world.ground(x,z)
  const i=Math.floor(x/size),j=Math.floor(z/size),n=size/terrainStep+1
  const position=new Float32BufferAttribute(new Float32Array(n*n*3),3)
  for(let k=0;k<n*n;k++)position.setY(k,world.height(i*size+k%n*terrainStep,j*size+Math.floor(k/n)*terrainStep))
  const geometry=new BufferGeometry().setAttribute('position',position)
  const pages=new Map([[key(i,j),{ground:{geometry}}]])
  const road=tyreSurface({world,pages})
  // The C1 approach curve further reduced the diagonal mesh error from 68 to 61 mm.
  // A raw DEM sample still misses the surface by more than wheel travel.
  assert.ok(Math.abs(road(x,z,y)-y-.06080)<.001)
  const support=new WheelSupport()
  for(const model of tracks.keys()){
    support.fit(road,x,y,z,-.999997585,-.002197797,model)
    assert.ok(support.twist>.014&&support.twist<=.04)
    assert.ok(support.height>y+.05&&support.height<y+.066)
  }
  const floor=world.ground
  world.ground=()=>y+6
  assert.equal(road(x,z,y+6),y+6)
  world.ground=floor
  pages.clear()
  assert.equal(road(x,z,y),y)
})

test('all traffic tyre shadows use the four road samples, even beyond suspension travel',()=>{
  const support=new WheelSupport()
  let calls=0
  const road=(x:number,z:number)=>{calls++;return 32+.09*Math.abs(x+z)+.08*z}
  for(const [model,[front,rear,half]] of tracks.entries()){
    calls=0
    support.fit(road,0,32,0,1,0,model,.012)
    for(const axle of [front,-rear])for(const side of [-1,1]){
      const gap=support.contact(axle,side)-road(axle,side*half)
      assert.ok(gap>0&&gap<.012)
    }
    assert.equal(calls,8)
  }
})
