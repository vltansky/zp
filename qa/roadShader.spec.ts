import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roadNormals,roadShader,scanSampling} from '../src/roadShader.ts'
import {lawnDetail} from '../src/lawnShader.ts'
import {puddleFunctions,puddleNormal,puddleSurface,puddleUniforms} from '../src/puddles.ts'

const surfaceSource=readFileSync(new URL('../src/surface.ts',import.meta.url),'utf8')

const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const smoothstep=(e0:number,e1:number,x:number)=>{
  const t=clamp((x-e0)/(e1-e0),0,1)
  return t*t*(3-2*t)
}

// Mirrors the asphalt roughness model in src/surface.ts and src/puddles.ts.
function asphaltResponse({damp,macro,bandWear=0,roughPatch=0,resurfaced=0,spall=0,fade=1,pool=0}:{
  damp:number;macro:number;bandWear?:number;roughPatch?:number;resurfaced?:number;spall?:number;fade?:number;pool?:number
}){
  const trackSheen=clamp(bandWear,0,1)
  const polish=clamp(.68-.52*(macro-.5)+.32*trackSheen+.14*resurfaced*fade-.22*roughPatch*fade-.38*spall,.18,1)
  const dryTar=clamp(.92-.22*polish-.19*trackSheen+.09*spall,.44,.96)
  const wetTar=clamp(.58-.44*polish-.10*trackSheen+.12*spall,.09,.62)
  const roughness=mix(mix(dryTar,wetTar,damp),.035,pool)
  const film=Math.max(damp*polish,pool*.96)
  return {polish,roughness,film}
}

test('road and puddle shaders gate high-frequency sampling smoothly over 65-95 m',()=>{
  assert.match(surfaceSource,/float camDist=length\(cameraPosition\.xz-st\);/)
  assert.match(surfaceSource,/float microFade=1\.-smoothstep\(65\.,95\.,camDist\);/)
  assert.match(surfaceSource,/if\(microFade>0\.\)\{\s*grain=\(textureGrad\(grit,/)
  assert.match(surfaceSource,/float filmRipple=film\*microFade;\s*if\(filmRipple>0\.\|\|water>0\.\)/)

  assert.match(roadShader,/float fade=microFade;/)
  assert.match(roadShader,/if\(fade>0\.\)\{/)
  assert.match(roadShader,/sampleScanGrad\(scans,laneUV,0\.,laneDx,laneDy\)/)
  assert.match(roadShader,/sampleScanGrad\(scans,stoneUV,1\.,stoneDx,stoneDy\)/)
  assert.doesNotMatch(roadShader,/\btexture2D\(/)
  assert.match(roadNormals,/float roadWeight=fade\*/)
  assert.match(roadNormals,/chips\*=1\.-.35\*clamp\(bandWear,0\.,1\.\);/)

  const puddleCode=puddleSurface(true)
  assert.match(puddleFunctions,/float fine=1\.-smoothstep\(45\.,65\.,reach\);/)
  assert.match(puddleCode,/float puddleFade=1\.-smoothstep\(65\.,95\.,reach\);/)
  assert.match(puddleCode,/if\(puddleFade>0\.\)\{/)
  assert.match(puddleNormal,/ringReach=1\.-smoothstep\(9\.,24\.,/)
})

test('ground shader preserves all existing uniform names and WebGL2 sampler contracts',()=>{
  for(const uniform of ['sod','asphalt','paver','soil','grit','waves','stonePath','aerial']){
    assert.ok(surfaceSource.includes(`'${uniform}'`),`missing diffuse sampler ${uniform}`)
  }
  for(const uniform of ['damp','clockSec','nightPower','streetWear','scans','normals']){
    assert.ok(surfaceSource.includes(`shader.uniforms.${uniform}`),`missing uniform ${uniform}`)
  }
  assert.deepEqual(Object.keys(puddleUniforms).sort(),['pools','rainfall'])
  assert.match(scanSampling,/uniform highp sampler2DArray scans, normals;/)
  assert.match(scanSampling,/uniform sampler2D streetWear;/)
})

test('dry worn tire tracks catch distinct sunlight specular while surrounding asphalt stays matte',()=>{
  const surrounding=asphaltResponse({damp:0,macro:.5,bandWear:0,roughPatch:.3})
  const tireTrack=asphaltResponse({damp:0,macro:.5,bandWear:.85,roughPatch:.2})
  const spalled=asphaltResponse({damp:0,macro:.7,bandWear:0,roughPatch:.7,spall:.8})

  assert.ok(surrounding.roughness>=.74&&surrounding.roughness<=.86,String(surrounding.roughness))
  assert.ok(tireTrack.roughness>=.48&&tireTrack.roughness<=.62,String(tireTrack.roughness))
  assert.ok(surrounding.roughness-tireTrack.roughness>=.18,'worn tire track needs distinct specular contrast')
  assert.ok(spalled.roughness>surrounding.roughness,'crumbled patches stay rougher than sound asphalt')
})

test('wet asphalt varies from mirror puddles and sleek wheel tracks to rougher damp aggregate',()=>{
  const puddle=asphaltResponse({damp:1,macro:.5,bandWear:.6,pool:1})
  const wetTrack=asphaltResponse({damp:1,macro:.5,bandWear:.85,roughPatch:.2})
  const wetMid=asphaltResponse({damp:1,macro:.5,bandWear:0,roughPatch:.3})
  const dampAggregate=asphaltResponse({damp:1,macro:.85,bandWear:0,roughPatch:.85})

  assert.ok(puddle.roughness<.05,String(puddle.roughness))
  assert.ok(wetTrack.roughness<.15,String(wetTrack.roughness))
  assert.ok(dampAggregate.roughness>.40,String(dampAggregate.roughness))
  assert.ok(puddle.roughness<wetTrack.roughness&&wetTrack.roughness<wetMid.roughness&&wetMid.roughness<dampAggregate.roughness)
  assert.ok(wetTrack.film>dampAggregate.film+.45,'wheel tracks reflect much more strongly than rough damp aggregate')
})

test('roughness transitions smoothly across distance cutoffs without seams',()=>{
  const sampleAt=(d:number,damp:number)=>{
    const fade=1-smoothstep(65,95,d)
    const bandWear=.8*(1-smoothstep(23,38,d))
    const spall=.5*(1-smoothstep(22,38,d))
    return asphaltResponse({damp,macro:.6,bandWear,roughPatch:.6,resurfaced:.5,spall,fade}).roughness
  }
  for(const damp of [0,1]){
    let prev=sampleAt(10,damp)
    for(let d=11;d<=110;d++){
      const next=sampleAt(d,damp)
      assert.ok(Math.abs(next-prev)<.035,`jump at ${d}m (damp=${damp}): ${prev} -> ${next}`)
      prev=next
    }
    assert.equal(sampleAt(95,damp),sampleAt(110,damp))
  }
})

test('the ground reads a surface scan only where its mask channel shows it',()=>{
  // The grass and paving colours are multiplied by m.r and m.b at the end.
  assert.match(surfaceSource,/bool grassy=m\.r>\.002.*,walkway=m\.b>\.002/)
  assert.match(surfaceSource,/if\(grassy\)ground=textureGrad\(sod,/)
  assert.match(surfaceSource,/if\(walkway\)\{\s*foot=textureGrad\(paver,/)
  // Gated reads need explicit gradients: neighbours may skip the branch.
  assert.doesNotMatch(surfaceSource,/texture2D\((sod|paver|stonePath),/)
  assert.doesNotMatch(lawnDetail,/\btexture2D\(/)
  assert.match(roadNormals,/if\(m\.b>\.002\)stone=sampleScanGrad\(/)
})
