import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {atlasLayout,slotUv,StreetSignAtlas,type CanvasContextLike,type CanvasLike} from '../src/streetSignAtlas.ts'
import {device} from '../src/deviceProfile.ts'

function fakeCanvas(){
  const draws:{text:string;x:number;y:number;maxWidth?:number}[]=[]
  const ctx:CanvasContextLike={
    fillStyle:'',
    font:'',
    textAlign:'',
    save(){},
    restore(){},
    translate(){},
    scale(){},
    fillRect(){},
    fillText(text,x,y,maxWidth){draws.push({text,x,y,maxWidth})},
  }
  const canvas:CanvasLike={
    width:0,
    height:0,
    getContext(){return ctx},
  }
  return {canvas,draws}
}

test('atlasLayout respects device.textureSize caps while preserving 4:1 sign slots',()=>{
  for(const limit of [Infinity,2048,1024,512,256]){
    const l=atlasLayout(limit)
    assert.ok(l.width<=limit&&l.height<=limit,`exceeds ${limit}: ${l.width}x${l.height}`)
    assert.equal(l.cols*l.slotW,l.width)
    assert.equal(l.rows*l.slotH,l.height)
    assert.equal(l.slotW/l.slotH,4)
  }
  assert.equal(atlasLayout(Infinity).cols*atlasLayout(Infinity).rows,64)
  assert.equal(atlasLayout(512).width,512)
  assert.equal(atlasLayout(512).height,512)
  assert.equal(atlasLayout(256).width,256)
})

test('StreetSignAtlas deduplicates street names, shares one material per page, and rolls over cleanly',()=>{
  const canvases:ReturnType<typeof fakeCanvas>[]=[]
  const atlas=new StreetSignAtlas({
    textureSize:512,
    mobile:false,
    createCanvas:()=>{
      const item=fakeCanvas()
      canvases.push(item)
      return item.canvas
    },
  })
  assert.equal(atlas.capacity,16)

  const first=atlas.get('вулиця Соборна')
  const same=atlas.get('вулиця Соборна')
  assert.strictEqual(first,same)
  assert.equal(canvases.length,1)
  assert.equal(canvases[0].canvas.width,512)
  assert.equal(canvases[0].canvas.height,512)
  assert.equal(canvases[0].draws[0].text,'вул. Соборна')
  assert.equal(first.material.map!.anisotropy,Math.min(4,device.anisotropy))
  assert.ok(first.material.customProgramCacheKey().includes('street-sign-atlas'))

  // Fill the rest of page 0: all 16 signs share one material with disjoint UV origins.
  const seenUvs=new Set<string>([`${first.tint.r.toFixed(6)},${first.tint.g.toFixed(6)}`])
  for(let i=1;i<16;i++){
    const slot=atlas.get(`вулиця Тестова ${i}`)
    assert.equal(slot.page,0)
    assert.strictEqual(slot.material,first.material)
    const {uScale,vScale}=slotUv(slot.col,slot.row,atlas.layout)
    assert.ok(slot.tint.r>=0&&slot.tint.r+uScale<=1)
    assert.ok(slot.tint.g>=0&&slot.tint.g+vScale<=1)
    seenUvs.add(`${slot.tint.r.toFixed(6)},${slot.tint.g.toFixed(6)}`)
  }
  assert.equal(seenUvs.size,16)
  assert.equal(atlas.pageCount,1)

  // The 17th distinct street opens page 1 with a new material.
  const overflow=atlas.get('проспект Металургів')
  assert.equal(overflow.page,1)
  assert.equal(overflow.col,0)
  assert.equal(overflow.row,0)
  assert.notStrictEqual(overflow.material,first.material)
  assert.equal(atlas.pageCount,2)
  assert.equal(atlas.size,17)
})

test('StreetSignAtlas shader hook remaps vMapUv from instanceColor and neutralizes vertex tint',()=>{
  const atlas=new StreetSignAtlas({textureSize:Infinity,createCanvas:()=>fakeCanvas().canvas})
  const slot=atlas.get('вулиця Перемоги')
  const shader={
    vertexShader:'#include <uv_vertex>\n#include <color_vertex>',
    fragmentShader:'',
    uniforms:{},
  }
  slot.material.onBeforeCompile(shader as unknown as T.WebGLProgramParametersWithUniforms,{} as T.WebGLRenderer)
  assert.match(shader.vertexShader,/vMapUv=instanceColor\.rg\+vMapUv\*vec2\(/)
  assert.match(shader.vertexShader,/vColor=vec4\(1\.0\)/)
  assert.doesNotMatch(shader.vertexShader,/#include <color_vertex>/)
})

test('mobile frees a full atlas page canvas via uploadOnce while keeping partial pages writable',()=>{
  const canvases:ReturnType<typeof fakeCanvas>[]=[]
  const atlas=new StreetSignAtlas({
    textureSize:512,
    mobile:true,
    createCanvas:()=>{
      const item=fakeCanvas()
      canvases.push(item)
      return item.canvas
    },
  })
  const first=atlas.get('вулиця Перша')
  assert.equal(first.material.map!.onUpdate,null,'partial page stays writable')
  for(let i=1;i<16;i++)atlas.get(`вулиця ${i}`)
  assert.equal(typeof first.material.map!.onUpdate,'function','full page releases canvas on upload')
})
