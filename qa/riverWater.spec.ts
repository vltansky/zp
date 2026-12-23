import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {lightingProfile} from '../src/lightingProfile.ts'
import {
  blendRiver,
  evaluateSunGlitter,
  riverWater,
  schlickFresnel,
  syncRiverSun,
  waterOverlapEnd
} from '../src/riverWater.ts'
import {mirroredWater} from '../src/waterMirror.ts'

function sunFor(hour:number,weather:string){
  const profile=lightingProfile(hour,weather)
  const dir=new T.Vector3(
    Math.cos(profile.angle),
    profile.altitude*.96,
    .76*profile.altitude-.28
  ).normalize()
  const sun=new Float32Array(4)
  const color=new Float32Array(4)
  syncRiverSun(dir,profile.sunColor,profile.day,weather,sun,color)
  return {dir,profile,sun,color}
}

test('Schlick Fresnel preserves water body at nadir and reflects sky cleanly at grazing angles',()=>{
  const nadir=schlickFresnel(1)
  const mid=schlickFresnel(.5)
  const grazing=schlickFresnel(.05)
  const edge=schlickFresnel(0)
  assert.ok(Math.abs(nadir-.0204)<1e-6)
  assert.ok(Math.abs(edge-1)<1e-6)
  assert.ok(nadir<mid&&mid<grazing&&grazing<edge)
  assert.ok(grazing>.75,'grazing angle should strongly reflect sky')
  assert.equal(schlickFresnel(1.5),nadir)
  assert.equal(schlickFresnel(-.5),edge)
})

test('river sun state tracks noon, sunset, sunrise, overcast, rain, and night cleanly',()=>{
  const noon=sunFor(13,'Clear')
  assert.equal(noon.sun[3],1)
  assert.equal(noon.color[3],0)
  assert.ok(Math.abs(Math.hypot(noon.sun[0],noon.sun[1],noon.sun[2])-1)<1e-5)

  for(const hour of [6.0,18.8,19.4]){
    const low=sunFor(hour,'Clear')
    assert.ok(low.sun[3]>.75,`hour ${hour}: clear low sun should retain glitter clarity`)
    assert.ok(low.color[3]>.7,`hour ${hour}: low sun should activate warm sheen factor`)
    assert.ok(low.color[0]>low.color[2],`hour ${hour}: low sun colour should be warm`)
  }

  for(const [hour,weather] of [[13,'Overcast'],[13,'Rain'],[13,'Storm'],[13,'Mist'],[0,'Clear'],[23,'Clear']] as const){
    const suppressed=sunFor(hour,weather)
    assert.equal(suppressed.sun[3],0,`${weather} at ${hour}h must suppress sun glitter`)
    assert.equal(suppressed.color[3],0,`${weather} at ${hour}h must suppress low-sun sheen`)
  }
})

test('directional sun glitter produces tight noon sparkle, broader warm sunset sheen, and fades in overcast/night',()=>{
  const noon=sunFor(13,'Clear')
  const sunset=sunFor(18.8,'Clear')
  const overcast=sunFor(13,'Overcast')
  const night=sunFor(0,'Clear')

  const noonDir:[number,number,number]=[noon.sun[0],noon.sun[1],noon.sun[2]]
  const sunsetDir:[number,number,number]=[sunset.sun[0],sunset.sun[1],sunset.sun[2]]
  const grazing=schlickFresnel(.06)
  const steep=schlickFresnel(.85)

  // Aligned specular core is bright at noon and grazing angles amplify it over steep views.
  const noonPeak=evaluateSunGlitter(noonDir,grazing,0,noon.sun,noon.color)
  const noonSteep=evaluateSunGlitter(noonDir,steep,0,noon.sun,noon.color)
  assert.ok(noonPeak[0]>.8&&noonPeak[1]>.6)
  assert.ok(noonPeak[0]>noonSteep[0]*2,'grazing view should amplify sun glitter')

  // Wooded banks occlude the sun glitter path.
  const noonOccluded=evaluateSunGlitter(noonDir,grazing,1,noon.sun,noon.color)
  assert.ok(noonOccluded[0]<noonPeak[0]*.2)

  // Sunset produces warmer golden glitter and a broader off-axis sheen lobe than noon.
  const sunsetPeak=evaluateSunGlitter(sunsetDir,grazing,0,sunset.sun,sunset.color)
  assert.ok(sunsetPeak[0]/Math.max(sunsetPeak[2],1e-4)>noonPeak[0]/Math.max(noonPeak[2],1e-4),
    'sunset glitter must be warmer than noon glitter')

  // Rotate reflected ray by the exact same 20 deg angle off each sun axis to compare sheen width.
  const offAxis=(d:[number,number,number],rad:number):[number,number,number]=>{
    const v=new T.Vector3(d[0],d[1],d[2]).normalize()
    const ref=Math.abs(v.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)
    const perp=new T.Vector3().crossVectors(v,ref).normalize()
    v.multiplyScalar(Math.cos(rad)).addScaledVector(perp,Math.sin(rad))
    return [v.x,v.y,v.z]
  }
  const noonOffAxis=evaluateSunGlitter(offAxis(noonDir,.35),grazing,0,noon.sun,noon.color)
  const sunsetOffAxis=evaluateSunGlitter(offAxis(sunsetDir,.35),grazing,0,sunset.sun,sunset.color)
  assert.ok(sunsetOffAxis[0]>noonOffAxis[0]*2,'sunset should have a broader warm sheen off-axis')

  // Overcast and night suppress glitter completely.
  assert.deepEqual(evaluateSunGlitter(noonDir,grazing,0,overcast.sun,overcast.color),[0,0,0])
  assert.deepEqual(evaluateSunGlitter(noonDir,grazing,0,night.sun,night.color),[0,0,0])
})

test('water shaders add zero texture fetches and keep uniforms in scope without duplicates',()=>{
  // Zero texture sampling calls in riverWater and blendRiver.
  for(const chunk of [riverWater,blendRiver]){
    assert.equal(/\btexture(?:2D|Grad|Lod)?\s*\(|\btexelFetch\s*\(/.test(chunk),false)
  }
  assert.ok(blendRiver.includes('schlickFresnel('))
  assert.ok(blendRiver.includes('sunGlitter('))
  assert.ok(blendRiver.includes(`,${waterOverlapEnd}.,reach)`))
  assert.ok(mirroredWater.includes(`,${waterOverlapEnd}.,length(p))`))
  assert.equal(mirroredWater.includes('pow('),false)

  // Horizon fragment shaders compose directionalHaze + riverWater without duplicate uniforms.
  const horizonShaderSrc=readFileSync(new URL('../src/horizonShader.ts',import.meta.url),'utf8')
  const horizonUniforms=new Set<string>()
  for(const chunk of [horizonShaderSrc,riverWater]){
    for(const match of chunk.matchAll(/uniform\s+\w+\s+([^;]+);/g)){
      for(const decl of match[1].split(',')){
        const ident=decl.trim().replace(/\[.*\]$/,'')
        // `edge` is intentionally declared separately in distantVertex and blocksFragment.
        if(ident==='edge')continue
        assert.equal(horizonUniforms.has(ident),false,`duplicate uniform ${ident} across horizonShader + riverWater`)
        horizonUniforms.add(ident)
      }
    }
  }
  assert.ok(horizonUniforms.has('riverSun'),'missing riverSun uniform')
  assert.ok(horizonUniforms.has('riverSunColor'),'missing riverSunColor uniform')
  assert.ok(horizonUniforms.has('bankAngles'),'missing bankAngles uniform')

  // Both near terrain (surface.ts) and distant horizon (riverHorizon.ts) wire the shared uniforms.
  const surfaceSrc=readFileSync(new URL('../src/surface.ts',import.meta.url),'utf8')
  const horizonSrc=readFileSync(new URL('../src/riverHorizon.ts',import.meta.url),'utf8')
  for(const [file,src] of [['src/surface.ts',surfaceSrc],['src/riverHorizon.ts',horizonSrc]] as const){
    assert.ok(src.includes('riverSun'),`${file} must wire riverSun`)
    assert.ok(src.includes('riverSunColor'),`${file} must wire riverSunColor`)
  }
})
