import * as T from 'three'
import {windTime,wind} from '../breeze.ts'
import {device} from '../deviceProfile.ts'

/** Smoke over the grills: soft puffs that turn to the camera and drift
 * downwind. One draw for all of them, no work per frame on the processor. */
export function smoke(fires:readonly (readonly number[])[]){
  const each=device.mobile?6:12,g=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry()
  g.index=plane.index
  g.setAttribute('position',plane.getAttribute('position'))
  g.setAttribute('fire',new T.InstancedBufferAttribute(new Float32Array(fires.flatMap(([x,y,z])=>Array.from({length:each},(_,i)=>[x,y,z,i/each]).flat())),4))
  g.instanceCount=fires.length*each
  const box=new T.Box3().setFromPoints(fires.map(([x,y,z])=>new T.Vector3(x,y,z))).expandByScalar(16)
  g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{windTime,wind:{value:new T.Vector2(wind[0],wind[1])}},
    vertexShader:`attribute vec4 fire;uniform float windTime;uniform vec2 wind;varying vec2 st,drift;varying float fade;
      void main(){
        float seed=fract(fire.x*.713+fire.z*.137),t=fract(fire.w+windTime*.085+seed),a=6.283*fract(fire.w*7.3+seed);
        vec3 p=fire.xyz+vec3(wind.x,0.,wind.y)*t*t*3.2+vec3(sin(a+t*3.)*.35*t,3.9*t,cos(a+t*2.)*.35*t);
        vec4 v=viewMatrix*vec4(p,1.);
        float s=.35+2.7*t,c=cos(a),n=sin(a);
        v.xy+=mat2(c,-n,n,c)*position.xy*s;
        st=position.xy*2.;drift=vec2(a*3.,t*2.+seed*9.);fade=smoothstep(0.,.12,t)*pow(1.-t,1.4)*smoothstep(.6,2.2,-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec2 st,drift;varying float fade;
      float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float cloud(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
      }
      void main(){
        float r=dot(st,st);
        if(r>1.)discard;
        // Torn edges: two octaves of value noise carve the round puff.
        float ragged=.62*cloud(st*2.1+drift)+.38*cloud(st*5.3-drift*1.7);
        float puff=smoothstep(.0,.85,(1.-r)*(.35+1.3*ragged))*(1.-r);
        gl_FragColor=vec4(vec3(.62,.65,.69),puff*fade*.55);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  m.name='Grill smoke'
  const mesh=new T.Mesh(g,m)
  mesh.name='Grill smoke';mesh.renderOrder=3
  return mesh
}
