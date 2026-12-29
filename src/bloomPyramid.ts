import * as T from 'three'
import {fullscreenVertex as vertexShader} from './temporalOptics.ts'

// The wide part of the glow. Each level halves the one above it, then the
// tent filter adds them back up into the quarter-size highlights, so the
// final pass still reads a single texture.
const count=4
// How much of a wider level joins the next one up.
const spread=.85

const downKaris=`
  uniform sampler2D image;
  uniform vec2 texel;
  varying vec2 st;
  vec3 at(float x,float y){return texture2D(image,st+vec2(x,y)*texel).rgb;}
  // Give bright texels less weight on level 0. A glint one pixel wide would
  // otherwise flash across the whole halo as the camera moves. The factor stays
  // low, because a distant street lamp is just as small and must keep its glow.
  vec4 box(vec3 a,vec3 b,vec3 c,vec3 d,float share){
    vec3 mean=(a+b+c+d)*.25;
    float weight=share/(1.+.25*dot(mean,vec3(.2126,.7152,.0722)));
    return vec4(mean*weight,weight);
  }
  void main(){
    vec3 a=at(-2.,2.),b=at(0.,2.),c=at(2.,2.);
    vec3 d=at(-2.,0.),e=at(0.,0.),f=at(2.,0.);
    vec3 g=at(-2.,-2.),h=at(0.,-2.),i=at(2.,-2.);
    vec4 sum=box(at(-1.,1.),at(1.,1.),at(-1.,-1.),at(1.,-1.),.5)
      +box(a,b,d,e,.125)+box(b,c,e,f,.125)+box(d,e,g,h,.125)+box(e,f,h,i,.125);
    gl_FragColor=vec4(sum.rgb/sum.a,1.);
  }`
// Levels 1-3 are already Karis-suppressed; 4 bilinear taps at (±1, ±1) cover
// a 4x4 footprint with 3.25x fewer fetches than the 13-tap kernel.
const downFast=`
  uniform sampler2D image;
  uniform vec2 texel;
  varying vec2 st;
  void main(){
    vec3 sum=texture2D(image,st+vec2(-1.,-1.)*texel).rgb
      +texture2D(image,st+vec2(1.,-1.)*texel).rgb
      +texture2D(image,st+vec2(-1.,1.)*texel).rgb
      +texture2D(image,st+vec2(1.,1.)*texel).rgb;
    gl_FragColor=vec4(sum*.25,1.);
  }`
// 4 bilinear taps at (±0.5, ±0.5) reproduce the exact 3x3 tent weights
// [1,2,1; 2,4,2; 1,2,1]/16 with 2.25x fewer fetches.
const up=`
  uniform sampler2D image;
  uniform vec2 texel;
  uniform float strength;
  varying vec2 st;
  void main(){
    vec3 sum=texture2D(image,st+vec2(-.5,-.5)*texel).rgb
      +texture2D(image,st+vec2(.5,-.5)*texel).rgb
      +texture2D(image,st+vec2(-.5,.5)*texel).rgb
      +texture2D(image,st+vec2(.5,.5)*texel).rgb;
    gl_FragColor=vec4(sum*(strength*.25),1.);
  }`

export function bloomPyramid(top:T.WebGLRenderTarget){
  const levels=Array.from({length:count},()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  // Bloom levels only store non-negative RGB radiance; packed R11F_G11F_B10F
  // (4 B/px) halves VRAM and TBDR tile bandwidth vs RGBA16F when supported.
  let configured=false
  const configure=(renderer:T.WebGLRenderer)=>{
    if(configured)return
    configured=true
    if(!renderer.extensions.has('EXT_color_buffer_float'))return
    for(const level of levels){
      level.texture.format=T.RGBFormat
      level.texture.type=T.UnsignedInt101111Type
    }
  }
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),plane=new T.PlaneGeometry(2,2)
  const pass=(fragmentShader:string,uniforms:Record<string,T.IUniform>,blending:T.Blending)=>{
    const scene=new T.Scene(),shared={image:{value:null as T.Texture|null},texel:{value:new T.Vector2()},...uniforms}
    scene.add(new T.Mesh(plane,new T.ShaderMaterial({uniforms:shared,depthTest:false,depthWrite:false,blending,vertexShader,fragmentShader})))
    return {scene,uniforms:shared}
  }
  const strength={value:0}
  const shrinkKaris=pass(downKaris,{},T.NoBlending)
  const shrinkFast=pass(downFast,{},T.NoBlending)
  const grow=pass(up,{strength},T.AdditiveBlending)
  const draw=(renderer:T.WebGLRenderer,{scene,uniforms}:typeof shrinkKaris,from:T.WebGLRenderTarget,to:T.WebGLRenderTarget)=>{
    uniforms.image.value=from.texture
    uniforms.texel.value.set(1/from.width,1/from.height)
    renderer.setRenderTarget(to)
    renderer.render(scene,ortho)
  }
  let lastW=0,lastH=0
  return {
    resize(){
      let {width,height}=top
      if(width===lastW&&height===lastH)return
      lastW=width;lastH=height
      for(const level of levels){
        width=Math.max(1,Math.ceil(width/2));height=Math.max(1,Math.ceil(height/2))
        level.setSize(width,height)
      }
    },
    // `wide` is the share of the halo added to the tight glow.
    // `activeLevels` trims the widest mips during bright daylight where they
    // contribute < 0.002 linear radiance, saving 4 fullscreen passes per frame.
    render(renderer:T.WebGLRenderer,wide:number,activeLevels=count){
      configure(renderer)
      const used=Math.max(1,Math.min(count,activeLevels))
      for(let i=0;i<used;i++)draw(renderer,i?shrinkFast:shrinkKaris,i?levels[i-1]:top,levels[i])
      // Adding to a level must not clear what it already holds.
      const clearing=renderer.autoClear
      renderer.autoClear=false
      try{
        for(let i=used-1;i>=0;i--){
          strength.value=i?spread:wide
          draw(renderer,grow,levels[i],i?levels[i-1]:top)
        }
      }finally{renderer.autoClear=clearing}
    },
    compile(renderer:T.WebGLRenderer){
      configure(renderer)
      renderer.setRenderTarget(levels[0])
      return [shrinkKaris,shrinkFast,grow].map(({scene})=>renderer.compileAsync(scene,ortho))
    }
  }
}
