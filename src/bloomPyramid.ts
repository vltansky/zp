import * as T from 'three'
import {fullscreenVertex as vertexShader} from './temporalOptics.ts'

// The wide part of the glow. Each level halves the one above it, then the
// tent filter adds them back up into the quarter-size highlights, so the
// final pass still reads a single texture.
const count=4
// How much of a wider level joins the next one up.
const spread=.85

const down=`
  uniform sampler2D image;
  uniform vec2 texel;
  uniform bool compress;
  varying vec2 st;
  vec3 at(float x,float y){return texture2D(image,st+vec2(x,y)*texel).rgb;}
  // Give bright texels less weight. A glint one pixel wide would otherwise
  // flash across the whole halo as the camera moves. The factor stays low,
  // because a distant street lamp is just as small and must keep its glow.
  vec4 box(vec3 a,vec3 b,vec3 c,vec3 d,float share){
    vec3 mean=(a+b+c+d)*.25;
    float weight=compress?share/(1.+.25*dot(mean,vec3(.2126,.7152,.0722))):share;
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
const up=`
  uniform sampler2D image;
  uniform vec2 texel;
  uniform float strength;
  varying vec2 st;
  vec3 at(float x,float y){return texture2D(image,st+vec2(x,y)*texel).rgb;}
  void main(){
    vec3 sum=4.*at(0.,0.)
      +2.*(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))
      +at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
    gl_FragColor=vec4(sum*strength/16.,1.);
  }`

export function bloomPyramid(top:T.WebGLRenderTarget){
  const levels=Array.from({length:count},()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),plane=new T.PlaneGeometry(2,2)
  const pass=(fragmentShader:string,uniforms:Record<string,T.IUniform>,blending:T.Blending)=>{
    const scene=new T.Scene(),shared={image:{value:null as T.Texture|null},texel:{value:new T.Vector2()},...uniforms}
    scene.add(new T.Mesh(plane,new T.ShaderMaterial({uniforms:shared,depthTest:false,depthWrite:false,blending,vertexShader,fragmentShader})))
    return {scene,uniforms:shared}
  }
  const compress={value:false},strength={value:0}
  const shrink=pass(down,{compress},T.NoBlending),grow=pass(up,{strength},T.AdditiveBlending)
  const draw=(renderer:T.WebGLRenderer,{scene,uniforms}:typeof shrink,from:T.WebGLRenderTarget,to:T.WebGLRenderTarget)=>{
    uniforms.image.value=from.texture
    uniforms.texel.value.set(1/from.width,1/from.height)
    renderer.setRenderTarget(to)
    renderer.render(scene,ortho)
  }
  return {
    resize(){
      let {width,height}=top
      for(const level of levels){
        width=Math.max(1,Math.ceil(width/2));height=Math.max(1,Math.ceil(height/2))
        level.setSize(width,height)
      }
    },
    // `wide` is the share of the halo added to the tight glow.
    render(renderer:T.WebGLRenderer,wide:number){
      levels.forEach((level,i)=>{
        compress.value=!i
        draw(renderer,shrink,i?levels[i-1]:top,level)
      })
      // Adding to a level must not clear what it already holds.
      const clearing=renderer.autoClear
      renderer.autoClear=false
      try{
        for(let i=count-1;i>=0;i--){
          strength.value=i?spread:wide
          draw(renderer,grow,levels[i],i?levels[i-1]:top)
        }
      }finally{renderer.autoClear=clearing}
    },
    compile(renderer:T.WebGLRenderer){
      renderer.setRenderTarget(levels[0])
      return [shrink,grow].map(({scene})=>renderer.compileAsync(scene,ortho))
    }
  }
}
