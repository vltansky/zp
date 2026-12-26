import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {cloudDeck} from '../src/cloudDeck.ts'
import {fillAtmosphereLut,AtmosphereLut} from '../src/atmosphereLut.ts'
import {lightingProfile} from '../src/lightingProfile.ts'
import {mixLevels,turnShape,type SkyLevels} from '../src/weatherTurn.ts'

const data=cloudDeck().image.data as Uint8Array,{width,height}=cloudDeck().image
const texel=(x:number,y:number)=>[...data.subarray((y*width+x)*4,(y*width+x)*4+3)]

test('the cloud layer has the size of the clear image lighting, so no material recompiles',()=>{
  const head=readFileSync(new URL('../assets/sky-light.hdr',import.meta.url)).subarray(0,200).toString('latin1')
  assert.ok(head.includes(`-Y ${height} +X ${width}`))
})

test('the cloud layer is grey, uneven overhead, seamless and never clipped',()=>{
  const row=Math.round(height*.7),tones:number[]=[]
  for(let y=0;y<height;y+=3)for(let x=0;x<width;x+=5){
    const [r,g,b]=texel(x,y)
    assert.ok(Math.max(r,g,b)-Math.min(r,g,b)<9)
    assert.ok(Math.max(r,g,b)<250)
  }
  for(let x=0;x<width;x++)tones.push(texel(x,row)[1])
  assert.ok(Math.max(...tones)-Math.min(...tones)>12)
  for(let y=0;y<height;y++)assert.ok(Math.abs(texel(0,y)[1]-texel(width-1,y)[1])<8)
})

test('no cloudy forecast lights the street warm, blue or from the side',()=>{
  for(const weather of ['Overcast','Rain','Storm','Mist'])for(const hour of [8,14]){
    const {skyColor,groundColor,sunColor,sunIntensity,ambient}=lightingProfile(hour,weather)
    const shade=(c:{getHSL:T.Color['getHSL']})=>c.getHSL({h:0,s:0,l:0},T.SRGBColorSpace).s
    assert.ok(shade(skyColor)<.14&&shade(groundColor)<.09&&shade(sunColor)<.15,weather)
    assert.ok(sunIntensity<ambient*.12,weather)
  }
})

const levels=(v:number):SkyLevels=>({sky:new T.Color(v,v,v),ground:new T.Color(v,v,v),sun:new T.Color(v,v,v),fog:new T.Color(v,v,v),
  ambient:v,sunlight:v,environment:v,background:v,density:v,disc:v,rays:v,glow:v,stops:v,clearAir:v,flecks:v,cloud:v})

test('a forecast crossfade starts at the old light, ends at the new one and never steps',()=>{
  const from=levels(1),goal=levels(3)
  assert.deepEqual(mixLevels(from,goal,0),from)
  assert.deepEqual(mixLevels(from,goal,1),goal)
  let last=turnShape(0)
  assert.equal(last.share,0);assert.ok(last.veil<1e-6&&!last.swapped)
  while(!last.done){
    const next=turnShape(((last as {at?:number}).at??0)+1/60)
    Object.assign(next,{at:((last as {at?:number}).at??0)+1/60})
    assert.ok(next.share>=last.share&&next.share-last.share<.012)
    // The two skies change places only behind a closed veil.
    if(next.swapped!==last.swapped)assert.ok(next.veil>.99)
    last=next
  }
  assert.equal(last.share,1)
})

test('the haze table crossfades and ends on exactly the table of the new forecast',()=>{
  const lut=new AtmosphereLut(14,'Clear'),clear=lut.data.slice()
  lut.hold();lut.update(14,'Rain')
  assert.deepEqual(lut.data,clear)
  lut.blend(.5,1)
  assert.ok(lut.data.at(-1)===255)
  lut.blend(1,0)
  assert.deepEqual(lut.data,fillAtmosphereLut(new Uint8Array(clear.length),14,'Rain'))
  // Back to clear, turned around halfway: still the untouched clear table.
  lut.hold();lut.update(14,'Overcast');lut.blend(.4,.8)
  lut.hold();lut.update(14,'Clear');lut.blend(.7,.8);lut.blend(1,0)
  assert.deepEqual(lut.data,clear)
})
