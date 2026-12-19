import assert from 'node:assert/strict'
import test from 'node:test'
import {build} from 'esbuild'

// The post chain reaches texture imports, which node cannot load.
const source=`
import * as T from 'three'
import {optics} from './src/optics.ts'
export function shaders(){
  const found=new Set()
  const renderer={
    extensions:{has:()=>true},info:{reset(){}},shadowMap:{autoUpdate:true},
    getDrawingBufferSize:v=>v.set(440,953),setRenderTarget(){},
    render(scene){scene.traverse(o=>{if(o.material?.isShaderMaterial)found.add(o.material.fragmentShader)})}
  }
  optics(renderer,new T.PerspectiveCamera(),new T.Scene(),{})(1,0,false)
  return [...found]
}`

// GLSL has no hoisting: a shader chunk that reads a uniform above its
// declaration fails to compile, and the whole frame turns black.
test('every post pass declares its uniforms before it reads them',async()=>{
  const result=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  // Texture loaders start on import. Their images never arrive here.
  Object.assign(globalThis,{document:{createElementNS:()=>({addEventListener(){},removeEventListener(){}})},Image:class{decode(){return new Promise(()=>{})}}})
  const {shaders}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64')) as {shaders:()=>string[]}
  const passes=shaders()
  assert.ok(passes.length>=4,`${passes.length} passes`)
  for(const raw of passes){
    const glsl=raw.replace(/\/\/.*$/gm,'')
    for(const declaration of glsl.matchAll(/uniform\s+\w+\s+([^;]+);/g))for(const name of declaration[1].split(',').map(n=>n.trim().replace(/\[.*/,''))){
      assert.ok(glsl.search(new RegExp(`\\b${name}\\b`))>declaration.index,`${name} is read before its declaration`)
    }
  }
})

// The half-size pass samples between two depth rows when the full height is
// even. Both rows must resolve to one texel, whichever way rounding falls.
test('a depth sample on a texel border always resolves to one texel centre',async()=>{
  const {gtaoFrag}=await import('../src/postShaders.ts')
  assert.match(gtaoFrag,/uv=\(floor\(clamp\(uv,vec2\(\.001\),vec2\(\.999\)\)\*full\+\.25\)\+\.5\)\/full;/)
  const snap=(uv:number,full:number)=>(Math.floor(Math.min(.999,Math.max(.001,uv))*full+.25)+.5)/full
  for(const full of [844,953,1266,1604])for(let row=8;row<(full>>1)-8;row++){
    const uv=(row+.5)/(full>>1)
    assert.equal(snap(uv-1e-6,full),snap(uv+1e-6,full),`row ${row} of ${full}`)
    const centre=(row+.5)/full
    assert.ok(Math.abs(snap(centre,full)-centre)<1e-9,'a texel centre stays put')
  }
})
