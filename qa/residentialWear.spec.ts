import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {Facades} from '../src/wallShade.ts'
import {residentialWear} from '../src/residentialWear.ts'
import type {City} from '../src/types.ts'
import {importSource} from './mount.mjs'
import {readings} from '../src/housingReadings.ts'

test('residential weathering stays inside mapped and register-backed housing across the entire city',()=>{
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const counts=new Map<string,number>()
  for(const b of city.buildings){
    const style=buildingStyle(b)
    const kind=residentialWear(b,style)
    const listed=['apartments','dormitory','residential'].includes(b.type)||b.type==='yes'&&(readings.has(b.id)||!!style.block&&style.domesticBalconies)
    // Stone heritage fronts and the photographed pilot have their own finish.
    if(!listed||style.levels<2||style.publicHall||style.heritage?.[4]==='stone'||b.id===138150860){
      assert.equal(kind,undefined,String(b.id))
      continue
    }
    assert.ok(kind,String(b.id))
    if(style.brick)assert.equal(kind,'brick')
    if(style.tiled||style.block==='panel')assert.equal(kind,'panel')
    counts.set(kind,1+(counts.get(kind)??0))
  }
  assert.ok((counts.get('render')??0)>450)
  assert.ok((counts.get('brick')??0)>700)
  assert.ok((counts.get('panel')??0)>250)
})

function chart(lod:number,seed?:number,finish:'render'|'brick'|'panel'='render'){
  const atlas=new Facades(lod)
  const face=atlas.face(16,0,14,1,5,false,false)
  if(seed!==undefined)face.wear={seed,finish}
  face.vertex({positions:[0,0,0]},0,0,0)
  face.box(6,9,2,.12,.24,.25)
  const {weather,data,width}=atlas.pack()!
  const sample=(x:number,y:number)=>weather[(face.y+Math.round(y*face.scale))*width+face.x+Math.round(x*face.scale)]
  return {weather,data,sample}
}

test('residential wear follows sloping ground, varies by wall and respects atlas borders and lighting',()=>{
  const dry=chart(0),near=chart(0,58),middle=chart(1,58)
  assert.deepEqual(near.data,dry.data)
  assert.deepEqual(near.weather,chart(0,58).weather)
  assert.notDeepEqual(near.weather,chart(0,59).weather)
  assert.notDeepEqual(near.weather,chart(0,58,'brick').weather)
  assert.notDeepEqual(near.weather,chart(0,58,'panel').weather)
  for(const {sample,weather} of [near,middle]){
    assert.equal(weather[0],255)
    for(const x of [2,8,14]){
      const grade=1+x/4
      assert.ok(sample(x,grade+.2)<sample(x,grade+3))
    }
    assert.ok(sample(5,8.8)<sample(5,10.5))
  }
})

test('the building generator delivers each finish to the near and middle wall atlases',async t=>{
  const {World,buildBuildings,Facades:Atlas}=await importSource(`
    export {World} from './src/geography.ts'
    export {buildBuildings} from './src/buildings.ts'
    export {Facades} from './src/wallShade.ts'`)
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const world=new World(city)
  const seen=new Set<string>()
  const pack=Atlas.prototype.pack
  t.mock.method(Atlas.prototype,'pack',function(this:Facades){
    const result=pack.call(this)
    for(const wall of this.walls)if(wall.wear&&wall.samples.length)seen.add(wall.wear.finish)
    return result
  })
  for(const lod of [0,1]){
    seen.clear()
    for(const b of city.buildings){
      const finish=residentialWear(b,buildingStyle(b))
      if(!finish||seen.has(finish))continue
      buildBuildings([b],world.height,lod,world.doors)
      if(seen.size===3)break
    }
    assert.deepEqual(seen,new Set(['render','panel','brick']))
  }
})
