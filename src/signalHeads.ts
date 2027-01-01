import * as T from 'three'
import {slope} from './groundShade.ts'
import {nightPower} from './lampGlow.ts'
import {damp} from './wetness.ts'
import {detailFrame,round} from './detailPlay.ts'
import {amberEnd,greenEnd,greenWave,period,readyAt,waveGreen,waveRed,type Approach} from './signalPlan.ts'
import type {Batch} from './street.ts'
import type {Elevation,Point} from './types.ts'

const pane=new T.PlaneGeometry()
const up=new T.Vector3(0,1,0)
export const signalTime={value:0}
// One draw per page, independent of the number of active directions.
// The instance colour stores phase offset and lens index as linear data.
export const lensMaterial=new T.ShaderMaterial({
  uniforms:{clock:signalTime,greenWave,nightPower,damp},
  // Preserve the surface mask for wet-road shading. The streak adds light
  // with zero source alpha, while the lenses still cover their housings.
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  transparent:true,depthWrite:false,
  vertexShader:`
    uniform float clock,greenWave,nightPower,damp;
    varying vec2 lens;
    varying vec3 tint;
    varying float lit;
    varying float fade;
    void main(){
      vec4 pos=modelViewMatrix*instanceMatrix*vec4(position,1.);
      float t=mod(clock+instanceColor.x,${period}.);
      if(greenWave>.5&&instanceColor.x>=${period}.)t=instanceColor.x<${2*period}.?${waveGreen}.:${waveRed}.;
      float index=instanceColor.y;
      bool red=t>=${amberEnd}.;
      bool green=t<${greenEnd}.;
      bool amber=(!red&&!green)||t>=${readyAt}.;
      const vec3 stopTint=vec3(1.,.012,.002),waitTint=vec3(1.,.36,.007),goTint=vec3(.01,1.,.205);
      lens=uv*2.-1.;
      // One extra quad in the lens batch follows the grade at the stop bar.
      // Only the approaching lane sees the coloured streak in the water.
      if(instanceColor.z>.5){
        vec3 eye=-(modelViewMatrix*instanceMatrix[3]).xyz;
        vec3 approach=-(modelViewMatrix*vec4(instanceMatrix[1].xyz,0.)).xyz;
        float facing=dot(normalize(approach),normalize(eye));
        fade=damp*(.065+.48*nightPower)*smoothstep(.4,.96,facing)*(1.-smoothstep(30.,70.,length(eye)));
        if(fade<.001){gl_Position=vec4(0.,0.,2.,1.);return;}
        tint=green?goTint:red?(amber?stopTint+waitTint:stopTint):waitTint;
        lit=-1.;
        gl_Position=projectionMatrix*pos;
        return;
      }
      bool activeLamp=index<.5?red:(index<1.5?amber:green);
      tint=index<.5?stopTint:(index<1.5?waitTint:goTint);
      lit=activeLamp?1.+.38*nightPower:0.;
      fade=1.-smoothstep(98.,244.,length(pos.xyz));
      gl_Position=projectionMatrix*pos;
    }`,
  fragmentShader:`
    varying vec2 lens;
    varying vec3 tint;
    varying float lit;
    varying float fade;
    void main(){
      if(lit<0.){
        float falloff=max(0.,1.-dot(lens,lens));
        // A rough wet surface breaks the vertical streak into short glints.
        // Fade unresolved ripples before the approaching lane starts to shimmer.
        float detail=1.-smoothstep(.012,.046,fwidth(lens.y));
        float ripple=sin(lens.y*79.+sin(lens.y*33.+lens.x*4.)*2.4);
        float x=lens.x+.045*detail*ripple;
        float streak=falloff*exp(-54.*x*x)*(.63+.36*detail*ripple);
        gl_FragColor=vec4(tint*fade*streak,0.);
        #include <colorspace_fragment>
        return;
      }
      float q=length(lens);
      if(q>1.)discard;
      float edge=max(.014,fwidth(q)*.68);
      float glass=1.-smoothstep(.28-edge,.28+edge,q);
      float glow=lit*.52*exp(-5.*q*q);
      float grid=1.-.36*(1.-smoothstep(.01,.05,edge))*smoothstep(.31,.45,length(fract(lens*29.)-.5));
      float glint=.095*exp(-110.*dot(lens-vec2(-.085,.13),lens-vec2(-.085,.13)));
      vec3 weak=tint*.024+vec3(.013+glint);
      vec3 radiance=mix(weak,tint*(.52+2.3*glass*grid)*lit,min(lit,1.));
      gl_FragColor=vec4(radiance,max(glow,glass)*fade);
      #include <colorspace_fragment>
      gl_FragColor.rgb*=gl_FragColor.a;
    }`})

const paint=new T.MeshStandardMaterial({roughness:.9,polygonOffset:true,polygonOffsetFactor:-2})
const lineShape=new T.PlaneGeometry().rotateX(-Math.PI/2)
function stopBar(batch:Batch,height:Elevation,e:Approach){
  const {lane:l,center:[x,z],width}=e
  const half=width*.5-.21
  const a=height(x-l.v*half,z+l.u*half),b=height(x+l.v*half,z-l.u*half)
  const angle=Math.atan2(-l.u,-l.v)
  const q=new T.Quaternion().setFromEuler(new T.Euler(0,angle,Math.atan2(a-b,2*half),'YXZ'))
  batch.stamp(lineShape,paint,x,(a+b)*.5+.036,z,2*half,1,.34,q,0xdddcc9)
}

export function drawSignal(batch:Batch,p:Point,height:Elevation,lod:number,e:Approach){
  const {lane:l}=e
  const angle=Math.atan2(l.v,l.u)
  const {block,rod,shadow}=detailFrame(batch,p,angle,height)
  const across=(p[0]-e.center[0])*l.v-(p[1]-e.center[1])*l.u
  const side=Math.sign(across)||1
  const y=height(...p)
  const rotate=new T.Quaternion().setFromAxisAngle(up,Math.atan2(-l.u,-l.v))
  const steel=0x676a68,coal=0x202421
  const overhead=e.width>=6.5&&Math.abs(across)<e.width*.5+2.6
  const tip=side*(overhead?Math.min(3.64,e.width*.37):.42)
  const h=overhead?6.24:3.84
  block([0,h/2,0],.157,h,.157,steel,0,round)
  block([0,.27,0],.219,.58,.219,0x4c5351,0,round)
  block([0,.092,0],.366,.188,.366,0xa8a8a1,0,round)
  block([0,h,0],.177,.06,.177,0x343939,0,round)
  const head=(across:number,center:number)=>{
    block([0,center,across],.252,1.059,.387,coal)
    block([-.129,center,across],.031,1.022,.365,0x393e39)
    for(let i=0;i<3;i++){
      const h=center+.332-i*.332
      const x=p[0]-across*l.v-.192*l.u,z=p[1]+across*l.u-.192*l.v
      block([-.144,h,across],.06,.309,.309,0x141811)
      batch.stamp(pane,lensMaterial,x,y+h,z,.947,.947,1,rotate,new T.Color().setRGB(e.offset,i,0))
      if(lod===0){
        block([-.246,h+.15,across],.218,.025,.213,coal)
        for(const s of [-1,1])block([-.23,h+.106,across+s*.109],.19,.02,.11,coal,-s*.78)
      }
    }
  }
  for(const dy of [-.43,.43])rod([0,3.31+dy,0],[0,3.31+dy,.42*side],.049,steel)
  head(.42*side,3.31)
  if(overhead){
    rod([0,6.13,0],[0,6.13,tip],.081,steel)
    rod([0,5.32,0],[0,6.13,tip*.67],.052,steel)
    block([0,5.95,tip],.063,.48,.063,coal)
    head(tip,5.34)
  }
  if(lod===0){
    block([0,1.33,0],.152,.255,.184,0x414944)
    for(const h of [.64,1.87,2.67,3.83])block([0,h,0],.187,.048,.187,0x8a8f8b,0,round)
    shadow(0,0,.99)
  }
  // Reflect the head closest to the lane, inside the kerb. Tilt both axes
  // just as the contact decals do so a hill does not slice the streak.
  if(lod===0){
    const margin=Math.max(0,e.width*.5-.9)
    const offset=T.MathUtils.clamp(across-tip,-margin,margin)
    const x=e.center[0]+offset*l.v-3*l.u,z=e.center[1]-offset*l.u-3*l.v
    const yaw=Math.atan2(-l.u,-l.v),w=1.75,d=6
    const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,yaw,0,'YXZ'))
    const m=batch.stamp(pane,lensMaterial,x,height(x,z)+.045,z,w,d,1,q,new T.Color().setRGB(e.offset,0,1))
    const [dx,dz]=slope(height,x,z,yaw,w,d)
    m.elements[1]=dx;m.elements[5]=dz
  }
  stopBar(batch,height,e)
}
