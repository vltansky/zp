import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {importSource} from './mount.mjs'
import {shaded,wallTexture} from '../src/wallMaps.ts'
import {skyline} from '../src/distantWindows.ts'
import {skyLighting} from '../src/skyLighting.ts'
import {bondShader} from '../src/bondShader.ts'

const {batches,Face,masonryMaterial,finish}=await importSource(`
  export {batches,Face} from './src/masonry.ts'
  export {masonryMaterial} from './src/facadeMaterials.ts'
  export {finish} from './src/rendering.ts'
`)

test('Face ground-splash and eave-cavity darkening are smooth, monotonic and bounded',()=>{
  const sample=(y:number)=>{
    const b=batches(),f=new Face([0,0],[10,0],b)
    f.setGrade(0,0,10)
    f.panel(5,y,10,1,0,0xffffff,b.stucco,3,1)
    return b.stucco.colors[0]
  }
  assert.equal(sample(-1),sample(0))
  assert.ok(sample(0)<sample(.45)&&sample(.45)<1)
  assert.equal(sample(.9),1)
  assert.equal(sample(3),1)

  const eaveSample=(y:number)=>{
    const b=batches(),f=new Face([0,0],[10,0],b)
    f.setGrade(0,0,10)
    f.panel(5,y-1,10,1,0,0xffffff,b.stucco,3,1)
    return b.stucco.colors[6]
  }
  assert.ok(eaveSample(10)<eaveSample(9.7)&&eaveSample(9.7)<1)
  assert.equal(eaveSample(9.4),1)
  assert.equal(eaveSample(10.2),1)
})

test('Face bakes ground-splash and eave-cavity shading into masonry vertex colors without extra triangles',()=>{
  const b=batches()
  const face=new Face([0,0],[10,0],b)
  // Sloped ground: 0 m at left (a=0), 2 m at right (a=10), eave at 10 m.
  face.setGrade(0,2,10)
  face.panel(5,0,10,10,0,0xffffff,b.stucco,3,1)
  // Still a single quad (4 vertices, 2 triangles).
  assert.equal(b.stucco.positions.length,12)
  assert.equal(b.stucco.indices.length,6)
  // Vertex 0: (a=0, y=0) at local grade (up=0) -> ground splash darkening.
  const v0=b.stucco.colors[0]
  // Vertex 1: (a=10, y=0) below local grade (up=-2) -> same clamped ground splash.
  const v1=b.stucco.colors[3]
  // Vertex 2: (a=10, y=10) at eave (belowEave=0) -> eave cavity darkening.
  const v2=b.stucco.colors[6]
  assert.ok(v0<.9&&v0>.8)
  assert.equal(v1,v0)
  assert.ok(v2<.95&&v2>.88)

  // Mid-wall vertices well clear of grade and eave stay unattenuated.
  const midStart=b.stucco.colors.length
  face.panel(5,3,10,4,0,0xffffff,b.stucco,3,1)
  assert.equal(b.stucco.colors[midStart],1)
  assert.equal(b.stucco.colors[midStart+6],1)

  // Sloped ground test: at y=1.5 m, left side (up=1.5 m) is clear while right side (up=-0.5 m) is darkened.
  const slopeStart=b.stucco.colors.length
  face.panel(5,1.5,10,2,0,0xffffff,b.stucco,3,1)
  assert.equal(b.stucco.colors[slopeStart],1)
  assert.ok(b.stucco.colors[slopeStart+3]<.9)

  // Non-masonry batches (plain, glass) are untouched by masonry ground/eave shading.
  face.panel(5,0,10,10,0,0xffffff,b.plain,3,1)
  assert.equal(b.plain.colors[0],1)
  assert.equal(b.plain.colors[6],1)
})

test('Face.box bakes cavity crease darkening on deep projections without adding triangles',()=>{
  const b=batches()
  const face=new Face([0,0],[10,0],b)
  // Deep balcony/overhang projection (thickness 1.05 m).
  face.box(5,4,3,.2,1.04,1.05,0xffffff)
  // 5 quads (front, right, left, top, bottom) = 20 vertices, 30 indices (10 triangles).
  assert.equal(b.plain.positions.length,60)
  assert.equal(b.plain.indices.length,30)
  // Front panel (vertices 0..3) stays at full brightness.
  assert.equal(b.plain.colors[0],1)
  assert.equal(b.plain.colors[9],1)
  // Right side (vertices 4..7): outer edge (v4,v7) brighter than inner wall crease (v5,v6).
  assert.ok(b.plain.colors[4*3]>b.plain.colors[5*3])
  assert.ok(b.plain.colors[7*3]>b.plain.colors[6*3])
  // Top face (vertices 12..15): outer edge (v12,v13) brighter than inner wall crease (v14,v15).
  assert.equal(b.plain.colors[12*3],1)
  assert.ok(b.plain.colors[14*3]<1)
  // Underside / soffit (vertices 16..19): inner wall crease (v16,v17) darker than outer drip edge (v18,v19).
  assert.ok(b.plain.colors[16*3]<b.plain.colors[18*3])
  assert.ok(b.plain.colors[16*3]<.45)

  // Thin strip (thickness <= 0.05 m) keeps uniform legacy shades.
  const thinStart=b.plain.colors.length/3
  face.box(5,4,3,.2,.05,.04,0xffffff)
  assert.equal(b.plain.colors[(thinStart+16)*3],b.plain.colors[(thinStart+18)*3])
})

function compileShader(material:T.MeshStandardMaterial){
  const shader={
    uniforms:{} as Record<string,unknown>,
    vertexShader:`
      #include <begin_vertex>
      #include <worldpos_vertex>
      #include <project_vertex>
    `,
    fragmentShader:`
      #include <map_fragment>
      #include <roughnessmap_fragment>
      #include <normal_fragment_maps>
      #include <aomap_fragment>
    `,
  }
  material.onBeforeCompile(shader as unknown as Parameters<T.Material['onBeforeCompile']>[0],null as unknown as T.WebGLRenderer)
  return shader
}

test('masonry, weathered paint, shaded, bond, skyLighting and skyline shaders simplify cleanly past 140-190 m',()=>{
  // Provide minimal canvas stub so masonryMaterial can construct placeholder textures in Node.
  const prevDoc=globalThis.document
  ;(globalThis as unknown as {document:{createElement:()=>unknown;createElementNS:()=>unknown}}).document={
    createElement:()=>({width:1,height:1,getContext:()=>({fillStyle:'',fillRect(){}})}),
    createElementNS:()=>({addEventListener(){},removeEventListener(){},src:''}),
  }
  try{
    const base=masonryMaterial('data:image/png;base64,','plaster')
    const baseShader=compileShader(base)
    assert.ok(baseShader.vertexShader.includes('vFacadeNear=1.-smoothstep(140.0,190.0,length(mvPosition.xyz))'))
    assert.ok(baseShader.fragmentShader.includes('if(vFacadeNear>.001)'))
    // Derivatives must be computed before the distance branch for WebGL2 uniform control flow.
    assert.ok(baseShader.fragmentShader.indexOf('fwidth(facadeSite.x)')<baseShader.fragmentShader.indexOf('if(vFacadeNear>.001)'))
    // Top-level #include <normal_fragment_maps> must survive for downstream hooks.
    assert.ok(baseShader.fragmentShader.includes('#include <normal_fragment_maps>'))
    assert.ok(baseShader.fragmentShader.includes('#undef USE_NORMALMAP_TANGENTSPACE'))

    // Weathered paint (rendering.ts finish) also fades multi-fetch detail past 140-190 m.
    const paintMat=finish(new T.Texture())
    const paintShader=compileShader(paintMat)
    assert.ok(paintShader.vertexShader.includes('vPaintNear=1.-smoothstep(140.,190.,length(mvPosition.xyz))'))
    assert.ok(paintShader.fragmentShader.includes('if(vPaintNear>.001)'))
    assert.ok(paintShader.fragmentShader.includes('#include <normal_fragment_maps>'))

    // Shaded + bond + skyLighting composition preserves all hooks and distance guards.
    const tex=wallTexture(new Uint8Array(8).fill(255),2,2)
    const wallMat=shaded(base,tex,true)
    const wallShader=compileShader(wallMat)
    assert.ok(wallShader.fragmentShader.includes('wallBond(diffuseColor.rgb,roughnessFactor,normal,length(vViewPosition))'))
    assert.ok(wallShader.fragmentShader.includes('if(stain>.004)'))
    assert.ok(wallShader.fragmentShader.includes('dot(vViewPosition,vViewPosition)<36100.'))
    assert.ok(wallShader.fragmentShader.includes('if(vSkyLight.a>.001)'))

    // Skyline drops normalMap completely and still injects distant windows cleanly.
    const skyMat=skyline(base)
    assert.equal(skyMat.normalMap,null)
    const skyShader=compileShader(skyMat)
    assert.ok(skyShader.fragmentShader.includes('if(vGrid.z>0.)'))

    // Direct skyLighting and bondShader hooks compile with distance fade.
    const plainMat=new T.MeshStandardMaterial()
    plainMat.onBeforeCompile=s=>{
      bondShader(s)
      skyLighting(s)
    }
    const plainShader=compileShader(plainMat)
    assert.ok(plainShader.fragmentShader.includes('smoothstep(140.,190.,dist)'))
    assert.ok(plainShader.fragmentShader.includes('if(fade<=.001)return;'))
  }finally{
    if(prevDoc===undefined)delete (globalThis as unknown as {document?:unknown}).document
    else (globalThis as unknown as {document:unknown}).document=prevDoc
  }
})
