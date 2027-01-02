import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {
  ATMOSPHERE_LUT_HEIGHT,
  ATMOSPHERE_LUT_MAX,
  ATMOSPHERE_LUT_WIDTH,
  AtmosphereLut,
  fillAtmosphereLut
} from '../src/atmosphereLut.ts'
import {lightingProfile} from '../src/lightingProfile.ts'

function sampleLinear(data:Uint8Array,x:number,y:number){
  const i=(y*ATMOSPHERE_LUT_WIDTH+x)*4
  return {
    r:data[i]/255*ATMOSPHERE_LUT_MAX,
    g:data[i+1]/255*ATMOSPHERE_LUT_MAX,
    b:data[i+2]/255*ATMOSPHERE_LUT_MAX,
    a:data[i+3]/255
  }
}

test('atmospheric LUT is 256x64 RGBA8 (64 KB), WebGL2-safe, and updates only on hour/weather changes',()=>{
  const lut=new AtmosphereLut(14,'Clear')
  assert.equal(lut.width,256)
  assert.equal(lut.height,64)
  assert.equal(lut.data.byteLength,256*64*4)
  assert.equal(lut.texture.format,T.RGBAFormat)
  assert.equal(lut.texture.type,T.UnsignedByteType)
  assert.equal(lut.texture.minFilter,T.LinearFilter)
  assert.equal(lut.texture.magFilter,T.LinearFilter)
  assert.equal(lut.texture.wrapS,T.ClampToEdgeWrapping)
  assert.equal(lut.texture.wrapT,T.ClampToEdgeWrapping)
  assert.equal(lut.texture.colorSpace,T.NoColorSpace)
  assert.equal(lut.texture.generateMipmaps,false)
  assert.equal(lut.texture.flipY,false)
  assert.equal(lut.updateCount,1)

  // Repeated calls with unchanged hour/weather perform zero CPU work.
  assert.equal(lut.update(14,'Clear'),false)
  assert.equal(lut.update(14,'Clear'),false)
  assert.equal(lut.updateCount,1)

  // Hour or weather change triggers recomputation.
  assert.equal(lut.update(19.4,'Clear'),true)
  assert.equal(lut.updateCount,2)
  assert.equal(lut.update(19.4,'Clear'),false)
  assert.equal(lut.update(19.4,'Overcast'),true)
  assert.equal(lut.updateCount,3)
  lut.dispose()
})

test('clear sky produces warmer golden haze toward sun and cooler blue-slate haze away from sun',()=>{
  const data=new Uint8Array(ATMOSPHERE_LUT_WIDTH*ATMOSPHERE_LUT_HEIGHT*4)

  // Low sun / sunset / sunrise show strong directional warm-vs-cool asymmetry.
  for(const hour of [6.0,18.8,19.4]){
    fillAtmosphereLut(data,hour,'Clear')
    const away=sampleLinear(data,0,0)
    const cross=sampleLinear(data,128,0)
    const toward=sampleLinear(data,255,0)
    // Toward sun is warmer (R - B higher) and brighter golden/amber.
    assert.ok(toward.r>toward.b,`hour ${hour}: toward-sun horizon should be warm`)
    assert.ok((toward.r-toward.b)>(cross.r-cross.b),`hour ${hour}: toward-sun should be warmer than cross-sun`)
    assert.ok((cross.r-cross.b)>(away.r-away.b),`hour ${hour}: away-from-sun should be cooler than cross-sun`)
    // Away from sun has higher blue-to-red ratio (cooler blue-slate separation).
    assert.ok(away.b/Math.max(away.r,1e-4)>toward.b/Math.max(toward.r,1e-4),`hour ${hour}: away-from-sun should be bluer`)
  }

  // Clear noon preserves overall exposure while maintaining subtle warm-toward / cool-away separation.
  fillAtmosphereLut(data,14,'Clear')
  const noonAway=sampleLinear(data,0,0)
  const noonToward=sampleLinear(data,255,0)
  assert.ok(noonToward.r-noonToward.b>noonAway.r-noonAway.b)
  assert.ok(noonAway.b/noonAway.r>noonToward.b/noonToward.r)

  // Azimuth-averaged noon horizon luminance stays closely calibrated to the base profile.
  const noon=lightingProfile(14,'Clear')
  const baseHaze=noon.fogColor.clone().multiply(noon.airTint)
  const baseLum=.2126*baseHaze.r+.7152*baseHaze.g+.0722*baseHaze.b
  let sumLum=0
  for(let x=0;x<ATMOSPHERE_LUT_WIDTH;x++){
    const s=sampleLinear(data,x,0)
    sumLum+=.2126*s.r+.7152*s.g+.0722*s.b
  }
  const avgLum=sumLum/ATMOSPHERE_LUT_WIDTH
  assert.ok(Math.abs(avgLum/baseLum-1.08)<.12,`noon average horizon luminance ratio ${avgLum/baseLum} drifted too far`)

  // Sunset warm/cool asymmetry is stronger than noon.
  const noonSpread=(noonToward.r-noonToward.b)-(noonAway.r-noonAway.b)
  fillAtmosphereLut(data,19.4,'Clear')
  const sunsetSpread=(sampleLinear(data,255,0).r-sampleLinear(data,255,0).b)-(sampleLinear(data,0,0).r-sampleLinear(data,0,0).b)
  assert.ok(sunsetSpread>noonSpread*1.5,'sunset should have stronger directional asymmetry than noon')
})

test('sunset and dusk elevation gradients are smooth, unclipped, and fade toward zenith',()=>{
  const data=new Uint8Array(ATMOSPHERE_LUT_WIDTH*ATMOSPHERE_LUT_HEIGHT*4)
  for(const hour of [19.4,19.7]){
    fillAtmosphereLut(data,hour,'Clear')
    const horizon=sampleLinear(data,255,0)
    const zenith=sampleLinear(data,255,ATMOSPHERE_LUT_HEIGHT-1)
    assert.ok(horizon.a>zenith.a&&zenith.a<.15)
    assert.ok(horizon.r>zenith.r)
    // Verify monotonic alpha falloff from horizon to zenith and smooth adjacent texels.
    let prevA=horizon.a
    for(let y=1;y<ATMOSPHERE_LUT_HEIGHT;y++){
      const cur=sampleLinear(data,255,y)
      assert.ok(cur.a<=prevA+1/255+1e-6)
      prevA=cur.a
    }
    // No channel hard-clips at 255 across the sunset LUT.
    for(let i=0;i<data.length;i+=4){
      assert.ok(data[i]<255&&data[i+1]<255&&data[i+2]<255)
    }
  }
})

test('night and heavy weather suppress directional sun asymmetry cleanly',()=>{
  const data=new Uint8Array(ATMOSPHERE_LUT_WIDTH*ATMOSPHERE_LUT_HEIGHT*4)
  for(const [hour,weather] of [[0,'Clear'],[14,'Rain'],[14,'Mist'],[14,'Storm']] as const){
    fillAtmosphereLut(data,hour,weather)
    for(let y=0;y<ATMOSPHERE_LUT_HEIGHT;y++){
      const a=sampleLinear(data,0,y)
      const b=sampleLinear(data,255,y)
      assert.ok(Math.abs(a.r-b.r)<1e-6&&Math.abs(a.g-b.g)<1e-6&&Math.abs(a.b-b.b)<1e-6,
        `${weather} at ${hour}h row ${y} should be azimuthally uniform`)
    }
  }
})

test('horizon fragment shaders wire atmosphereLut cleanly without polluting vertex shaders',()=>{
  const source=readFileSync(new URL('../src/horizonShader.ts',import.meta.url),'utf8')
  assert.ok(source.includes('uniform sampler2D atmosphereLut;'))
  assert.ok(source.includes('export const directionalHaze='))
  assert.ok(source.includes('distantFragment=sampling+directionalHaze+'))
  assert.ok(source.includes('blocksFragment=sampling+directionalHaze+'))
  assert.ok(source.includes('distantVertex=sampling+project+'))
  assert.ok(source.includes('blocksVertex=sampling+project+'))
  assert.equal(source.match(/uniform vec3 sunVector;/g)?.length,1)
})

test('the lamps of the city warm the night horizon, not the zenith or the day',()=>{
  const data=new Uint8Array(ATMOSPHERE_LUT_WIDTH*ATMOSPHERE_LUT_HEIGHT*4)
  for(const weather of ['Clear','Overcast','Rain']){
    fillAtmosphereLut(data,23,weather)
    const low=sampleLinear(data,128,2),high=sampleLinear(data,128,ATMOSPHERE_LUT_HEIGHT-1)
    assert.ok(low.r>=low.b,`${weather}: the haze over the roofs is not blue`)
    assert.ok(low.r<.1,`${weather}: and it stays dark`)
    assert.ok(high.b>high.r*1.5,`${weather}: the zenith keeps its blue`)
    for(let y=1;y<ATMOSPHERE_LUT_HEIGHT;y++)
      assert.ok(sampleLinear(data,128,y).a<=sampleLinear(data,128,y-1).a+1e-6,`${weather}: row ${y} fades upwards`)
  }
})
