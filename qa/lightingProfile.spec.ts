import test from 'node:test'
import assert from 'node:assert/strict'
import {clearHaze,hazeByQuality,lightingProfile,lightStops,clearLighting,initialAtmosphere,previewLighting,weatherFogDensity} from '../src/lightingProfile.ts'

const weathers=['Clear','Overcast','Rain','Mist']
const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-8)

test('daytime exposure remains calibrated for every weather',()=>{
  for(const weather of weathers){
    const p=lightingProfile(14,weather)
    const cloud=weather!=='Clear',wet=weather==='Rain'
    assert.equal(p.day,1)
    assert.equal(p.twilight,0)
    close(p.ambient,(.32+(cloud?2.36:.76))*(wet?.78:1))
    close(p.environment,.04+(wet?.35:cloud?.29:.32))
    close(p.background,.045+(wet?.76:cloud?.82:1.22))
    assert.equal(p.fogColor.getHex(),wet?0xbec2c3:cloud?0xbec5ca:0xe9d8bb)
    assert.equal(p.skyColor.getHex(),wet?0xc9cdd2:cloud?0xd2d7dc:0xceddf6)
    assert.equal(p.groundColor.getHex(),wet?0xa3a29f:cloud?0xb6b2aa:0xe2c8a0)
  }
})
test('dawn and dusk retain skylight without switching off street lamps',()=>{
  for(const weather of weathers){
    const night=lightingProfile(0,weather)
    for(const hour of [5.15,20.1]){
      const p=lightingProfile(hour,weather)
      assert.equal(p.day,0)
      assert.ok(p.twilight>0)
      assert.ok(p.ambient>night.ambient)
      assert.ok(p.environment>night.environment)
      assert.ok(p.background>night.background)
    }
  }
})
test('all minute steps have bounded and continuous light levels',()=>{
  for(const weather of weathers){
    let previous=lightingProfile(0,weather)
    for(let minute=1;minute<=1440;minute++){
      const p=lightingProfile(minute/60,weather)
      for(const key of ['ambient','environment','background'] as const){
        assert.ok(Number.isFinite(p[key])&&p[key]>0)
        assert.ok(Math.abs(p[key]-previous[key])<.05,weather+' '+minute+' '+key)
      }
      assert.ok(p.day>=0&&p.day<=1&&p.twilight>=0&&p.twilight<=1)
      previous=p
    }
    close(previous.ambient,lightingProfile(0,weather).ambient)
  }
})
test('clear landmark contrast preserves night and does not accumulate',()=>{
  for(const hour of [0,5.15,5.8,14,19.8,20.1]){
    const p=lightingProfile(hour,'Clear')
    const neutral=clearLighting(p,0),local=clearLighting(p,1)
    close(neutral.ambient,p.ambient)
    close(neutral.environment,p.environment)
    close(neutral.background,p.background)
    close(local.ambient,p.ambient*(1-.208*p.day))
    close(local.environment,p.environment*(1-.259*p.day))
    close(local.background,p.background-.36*p.day)
    assert.deepEqual(clearLighting(p,1),local)
  }
})

test('low clear sun warms direct light and distant haze without tinting shade',()=>{
  const noon=lightingProfile(12.5,'Clear')
  assert.equal(noon.sunColor.getHex(),0xffe0b0)
  assert.equal(noon.glow,0)
  for(const hour of [7,18.25]){
    const p=lightingProfile(hour,'Clear')
    assert.ok(p.sunColor.b<.55)
    assert.ok(p.fogColor.r>noon.fogColor.r)
    assert.deepEqual(p.skyColor,noon.skyColor)
    close(p.ambient,noon.ambient)
    assert.ok(p.sunColor.b<noon.sunColor.b*.8)
  }
  // The game opens at eight: a clear morning, not a sunrise. The August sun
  // stands almost thirty degrees up by then.
  const opening=lightingProfile(initialAtmosphere.hour,'Clear')
  assert.ok(opening.sunColor.b>noon.sunColor.b*.8)
  assert.ok(opening.glow<.05)
  for(const weather of weathers){
    let prev=lightingProfile(0,weather)
    for(let minute=1;minute<=1440;minute++){
      const p=lightingProfile(minute/60,weather)
      if(weather!=='Clear')assert.equal(p.sunColor.getHex(),0xf6f7f8)
      for(const channel of ['r','g','b'] as const){
        assert.ok(Math.abs(p.sunColor[channel]-prev.sunColor[channel])<.02)
        assert.ok(Math.abs(p.fogColor[channel]-prev.fogColor[channel])<.025)
      }
      prev=p
    }
  }
})

test('summer mornings clear gradually across the city without removing mist or rain',()=>{
  for(const weather of weathers){
    let last=1
    for(let minute=0;minute<1440;minute++){
      const {hazeScale}=lightingProfile(minute/60,weather)
      if(weather!=='Clear'||minute<=360||minute>=630)assert.equal(hazeScale,1)
      if(weather==='Clear'&&minute>=450&&minute<=540)assert.equal(hazeScale,0)
      assert.ok(hazeScale>=0&&hazeScale<=1&&Math.abs(hazeScale-last)<.018)
      last=hazeScale
    }
  }
})

test('clear summer palette stays warm and the horizon glow follows low sun only',()=>{
  const noon=lightingProfile(13,'Clear')
  assert.ok(noon.fogColor.r>noon.fogColor.b&&noon.groundColor.r>noon.groundColor.b&&noon.sunColor.r>noon.sunColor.b)
  for(const weather of weathers){
    let prev=lightingProfile(0,weather).glow
    for(let minute=1;minute<=1440;minute++){
      const {glow}=lightingProfile(minute/60,weather)
      assert.ok(glow>=0&&glow<=1&&Math.abs(glow-prev)<.03)
      if(weather!=='Clear')assert.equal(glow,0)
      prev=glow
    }
  }
  assert.ok(lightingProfile(19.4,'Clear').glow>.5)
})

test('the loading flyover starts in the game morning and uses the live weather palette',()=>{
  const opening=previewLighting(initialAtmosphere.hour,initialAtmosphere.weather)
  assert.equal(opening.hour,8)
  assert.equal(opening.weather,'Clear')
  assert.equal(opening.density,0)
  assert.ok(opening.tint[0]>opening.tint[2])
  for(const weather of [...weathers,'Storm'])for(const hour of [5.25,8,13,19.5,23]){
    const live=lightingProfile(hour,weather),flight=previewLighting(hour,weather)
    close(flight.density,weatherFogDensity(1,weather,live.hazeScale))
    assert.deepEqual(flight.fog,live.fogColor.clone().multiply(live.airTint).convertLinearToSRGB().toArray())
    assert.equal(flight.day,live.day)
    assert.equal(flight.wet,Number(weather==='Rain'||weather==='Storm'))
  }
  assert.ok(previewLighting(13,'Storm').tint.every((value,i)=>value<previewLighting(13,'Rain').tint[i]))
  assert.ok(previewLighting(23,'Clear').tint.every((value,i)=>value<opening.tint[i]))
})

test('cooler distant air leaves nearby materials, low sun and wet streets intact',()=>{
  for(const weather of weathers){
    let previous=lightingProfile(0,weather).airTint
    for(let minute=1;minute<=1440;minute++){
      const {airTint,altitude}=lightingProfile(minute/60,weather)
      if(weather!=='Clear'||altitude<=.18)assert.deepEqual(airTint.toArray(),[1,1,1])
      for(const channel of ['r','g','b'])assert.ok(Math.abs(airTint[channel]-previous[channel])<.0065)
      previous=airTint
    }
  }
  const p=lightingProfile(14,'Clear')
  const air=p.fogColor.clone().multiply(p.airTint)
  assert.ok(air.r<p.fogColor.r&&air.b>p.fogColor.b)
  // FogExp2 at the highest density used for clear daylight, on the low preset.
  const density=hazeByQuality[0]*clearHaze(0,p.day)
  for(const c of ['r','g','b']){
    const diff=Math.abs(air[c]-p.fogColor[c])
    assert.ok(diff*(1-Math.exp(-((density*20)**2)))<.002)
  }
})

test('the exposure meter expects a darker street in rain, at dusk and at night',()=>{
  const stops=(hour:number,weather='Clear')=>lightStops(lightingProfile(hour,weather))
  assert.ok(Math.abs(stops(14))<.05)
  assert.ok(stops(14,'Rain')<-.6&&stops(14,'Rain')>-1.1)
  assert.ok(stops(14,'Overcast')<0&&stops(14,'Overcast')>stops(14,'Rain'))
  assert.ok(stops(22)<stops(19.5)&&stops(19.5)<stops(18))
})

test('clear daylight keeps deep darks at the far end of the street, night haze stays',()=>{
  for(const quality of [0,1,2]){
    assert.equal(clearHaze(quality,0),1)
    assert.ok(clearHaze(quality,.5)<1&&clearHaze(quality,.5)>clearHaze(quality,1))
  }
  // Share of a black window's light that is haze 150 m away, on the default preset.
  const veil=1-Math.exp(-((hazeByQuality[1]*clearHaze(1,1)*150)**2))
  assert.ok(veil<.03)
  // The low preset loads streets to 315 m and still hides part of their end.
  assert.ok(1-Math.exp(-((hazeByQuality[0]*clearHaze(0,1)*315)**2))>.3)
})
