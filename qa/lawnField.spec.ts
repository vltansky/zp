import assert from 'node:assert/strict'
import {test} from 'node:test'
import {lawnPoints,sodReach,sodCapacity,terrainY,plantable} from '../src/lawnField.ts'

test('asphalt, paths, water, white markings and the rim of a paved area suppress grass',()=>{
  for(const rgba of [[0,208,27,255],[0,0,228,255],[255,0,255,255],[220,220,220,255],[234,0,0,110],[186,0,35,255],[30,0,0,255]]){
    assert.equal(plantable(new Uint8ClampedArray(rgba),0),false)
  }
  assert.ok(plantable(new Uint8ClampedArray([191,0,0,249]),0))
})

test('roots follow the actual two triangles on both sides of a non-planar terrain quad',()=>{
  const y=(i:number)=>[0,2,4,10][i]
  assert.equal(terrainY(1,1,1,y),1.5)
  assert.equal(terrainY(3,3,1,y),6.5)
  assert.equal(terrainY(3,1,1,y),2.5)
})

test('walking across a zero or negative tile seam preserves all plants in the overlapping square',()=>{
  function points(x:number){
    const out=new Set<string>()
    lawnPoints(x,-2,(a,b,s)=>{
      if(a>=-8&&a<8&&b>=-8&&b<8)out.add([a,b,s].join(','))
    })
    return out
  }
  assert.ok(points(-2).size>1000)
  assert.deepEqual(points(-2),points(2))
})

test('a single strip of hard surface vetoes the grass cell even when its average looks green',async()=>{
  const {plantingMask}=await import('../src/lawnField.ts')
  const pixels=new Uint8ClampedArray(4*4*4)
  for(let i=0;i<16;i++)pixels.set([219,0,0,255],i*4)
  pixels.set([0,79,118,255],4*7)
  pixels.set([190,0,0,255],4*12)
  assert.deepEqual([...plantingMask(pixels,4)],[219,0,190,219])
})

test('near turf and distant sods have distinct roots and keep full coverage during the fade',()=>{
  for(const [cx,cz] of [[6,-146],[22,54],[-2,-2],[17000,7800]]){
    const roots=new Set<string>()
    const add=(x:number,z:number)=>roots.add([Math.fround(x),Math.fround(z)].join(','))
    lawnPoints(cx,cz,add)
    lawnPoints(cx,cz,add,sodReach,2)
    assert.equal(roots.size,sodCapacity)
  }
})

test('a sod shifts half a planting cell away from the entrance root without crossing the edge',()=>{
  const xs:number[]=[]
  const collect=(x:number,z:number)=>{
    if(Math.floor(x*4)===-18&&Math.floor(z*4)===-552)xs.push(x)
  }
  lawnPoints(6,-146,collect)
  lawnPoints(6,-146,collect,sodReach,2)
  assert.equal(xs.length,2)
  assert.equal(Math.abs(xs[0]-xs[1]),.125)
})
