import * as T from 'three'
import {water} from './water.ts'

// The standing water follows src/shaders.js in https://github.com/wzs/town-portals,
// © 2026 Paweł Wrzosek, MIT (LICENSE.txt), with fewer drops for phones.
const vertexShader=`varying vec2 st;
void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const fragmentShader=`varying vec2 st;
uniform sampler2D view;uniform float time,near,enter,night;
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float value(vec2 p){
  vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
  float n=i.x+57.*i.y;
  return mix(mix(hash(n),hash(n+1.),f.x),mix(hash(n+57.),hash(n+58.),f.x),f.y);
}
float height(vec2 p){
  float r=length(p),h=sin(r*34.-time*4.2)*.35*exp(-r*1.4);
  for(int k=0;k<3;k++){
    float phase=time*.34+float(k)*.333,id=floor(phase)*7.+float(k),age=fract(phase);
    float d=length(p-(vec2(hash(id),hash(id+3.))-.5)*1.3)-age*1.15;
    h+=.7*sin(d*38.)*exp(-d*d*80.)*(1.-age)*(1.-age)*smoothstep(0.,.06,age);
  }
  h+=(value(p*9.+vec2(time*.9,-time*.6))+value(p*15.-vec2(time*.7,time*1.1))-1.)*.12;
  float front=r-enter*1.5;
  return h+enter*5.*sin(front*30.)*exp(-front*front*22.);
}
void main(){
  vec2 p=st*2.-1.;
  float r=length(p),here=height(p),e=.006;
  vec2 slope=vec2(height(p+vec2(e,0.))-here,height(p+vec2(0.,e))-here)/e;
  float force=1.+.7*near+2.*enter,inside=1.-smoothstep(.86,1.,r);
  vec2 at=st+slope*.00026*force*inside;
  vec3 n=normalize(vec3(-slope*.045*force,1.));
  #ifdef PICTURE
    vec3 col=texture2D(view,at).rgb;
    col=mix(col,col*vec3(.74,.9,1.08),.35);
  #else
    // A town off the list has no picture: polished metal under the same water.
    vec3 col=mix(vec3(.10,.14,.19),vec3(.42,.52,.62),smoothstep(-.5,.7,n.y+p.y*.5+n.x*.4));
  #endif
  col+=vec3(.5,.75,1.)*(pow(max(0.,dot(n,normalize(vec3(-.45,.6,.66)))),18.)*.3+smoothstep(.25,1.6,here)*.14)*inside;
  float rim=smoothstep(.7,1.,r);
  col=mix(col,vec3(.42,.68,1.)*(.8+.5*value(p*7.+time*1.4)),rim*rim*(.55+.25*near));
  col=mix(col,vec3(1.4),enter*enter*enter);
  gl_FragColor=vec4(col*mix(1.,.6,night),1.);
  #include <colorspace_fragment>
}`

export function screenMaterial(view:T.Texture|undefined,ring:number){
  return new T.ShaderMaterial({vertexShader,fragmentShader,defines:view?{PICTURE:''}:{},
    uniforms:{time:water.time,night:water.night,near:water.close[ring],enter:water.enter[ring],view:{value:view??null}}})
}

/** The lit cone between the stone and the water, and the line under the slab. */
export function funnelMaterial(){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{night:water.night},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float night;
void main(){
  gl_FragColor=vec4(vec3(1.,.95,.87)*mix(1.25,1.6,night),1.);
  #include <colorspace_fragment>
}`})
}
