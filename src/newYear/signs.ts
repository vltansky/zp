import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {random} from '../geography.ts'
import {lightBlend,nightPower} from '../lampGlow.ts'

export const board=(lines:string[],ink:string,ground:string)=>{
  const c=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/1024)
  c.width=1024*scale;c.height=512*scale
  const g=c.getContext('2d')!
  g.scale(scale,scale)
  g.fillStyle=ground;g.fillRect(0,0,1024,512)
  const r=random(31)
  for(let i=0;i<150;i++){
    g.globalAlpha=.25+.6*r()
    g.fillStyle='#fff';g.beginPath();g.arc(r()*1024,r()*512,1+r()*4.5,0,7);g.fill()
  }
  g.globalAlpha=1
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink
  g.shadowColor='#6fb6ff';g.shadowBlur=26
  for(const [i,line] of lines.entries()){
    g.font=`bold ${Math.min(i===lines.length-1?170:112,340/lines.length)}px Georgia,"Times New Roman",serif`
    g.fillText(line,512,512*(i+1)/(lines.length+1)+(i?10:-6),960)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

/** Coloured light on the snow round a tree. */
export const shine=(tint:readonly [number,number,number],speck:readonly [number,number,number])=>new T.ShaderMaterial({
  transparent:true,depthWrite:false,...lightBlend,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  uniforms:{nightPower,tint:{value:new T.Vector3(...tint)},speck:{value:new T.Vector3(...speck)}},
  vertexShader:'varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float nightPower;uniform vec3 tint,speck;varying vec2 st;
    void main(){
      float r=length(st);
      if(r>1.)discard;
      float a=atan(st.y,st.x),mixed=.5+.5*sin(a*7.+3.*sin(r*9.));
      gl_FragColor=vec4(mix(tint,speck,mixed*.6)*pow(1.-r,2.2)*nightPower*.55,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
