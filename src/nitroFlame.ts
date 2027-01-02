import * as T from 'three'
import {device} from './deviceProfile.ts'
import {lightBlend} from './lampGlow.ts'
import type {Player} from './motion.ts'
import {sentModel} from './sharedRide.ts'
import {nitro} from './nitro.ts'
import {telemetry} from './telemetry.ts'

// Tailpipe mouths in the body frame, forward along -Z, in garage order.
// None of the garage bodies models a pipe, so each sits under the rear
// bumper on the side where the real car vents. The tail offsets follow
// the rear lamp housings in driveLights.ts. The BMW and the Audi, last, have
// pipes on both sides and the flame leaves the right-hand one.
export const tailpipes:readonly (readonly [number,number,number])[]=[
  [.43,.23,2.07],
  [.47,.25,1.95],
  [-.42,.25,1.84],
  [.5,.26,2.05],
  [-.34,.29,1.86],
  [-.235,.245,1.62],
  [-.39,.222,2.06],
  [.384,.283,2.3],
  [.556,.378,2.43]
]
export const tailpipe=(p:Player)=>tailpipes[sentModel(p.model,p.borrowed?.model)]??tailpipes[p.model]??tailpipes[2]

function radialGlow(){
  const size=64
  const canvas=document.createElement('canvas')
  canvas.width=size;canvas.height=size
  const c=canvas.getContext('2d')!
  const g=c.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2)
  g.addColorStop(0,'#ffffff')
  g.addColorStop(.22,'#c8f5ffe6')
  g.addColorStop(.5,'#3db6ff99')
  g.addColorStop(.8,'#2668ff33')
  g.addColorStop(1,'#1040ff00')
  c.fillStyle=g;c.fillRect(0,0,size,size)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

const flameVertex=`
  uniform float uTime;
  uniform float uBoost;
  uniform float uPace;
  uniform float uCore;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main(){
    vUv=uv;
    vec3 p=position;
    float t=uv.y;
    // Slight barrel swell right after the pipe mouth plus supersonic pinch waves.
    float pinch=1.0+.18*sin(t*3.14159)-.1*sin(t*22.0-uTime*28.0)*(1.0-t)*uCore;
    // Organic flutter downstream that intensifies with speed and boost.
    float sway=t*t*(.036+.042*uPace)*uBoost;
    float wx=sin(uTime*34.0-t*11.0)+.45*sin(uTime*59.0-t*19.0+1.3);
    float wy=cos(uTime*31.0-t*10.0+0.7)+.45*cos(uTime*53.0-t*17.0+2.1);
    p.xy*=pinch;
    p.x+=wx*sway;
    p.y+=wy*sway*.72;
    vec4 mv=modelViewMatrix*vec4(p,1.0);
    vViewPos=-mv.xyz;
    vNormalV=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*mv;
  }
`

const flameFragment=`
  uniform float uTime;
  uniform float uBoost;
  uniform float uPace;
  uniform float uCore;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  float hash(vec2 p){
    return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);
  }
  float noise(vec2 p){
    vec2 i=floor(p);
    vec2 f=fract(p);
    vec2 u=f*f*(3.0-2.0*f);
    return mix(
      mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),
      mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x),
      u.y
    );
  }
  float fbm(vec2 p){
    float v=0.0;
    float a=0.55;
    for(int i=0;i<3;i++){
      v+=a*noise(p);
      p=p*2.07+vec2(13.1,7.7);
      a*=0.48;
    }
    return v;
  }

  void main(){
    // t = 0 at the tailpipe mouth (z = 0), t = 1 at the trailing tip (z = length).
    float t=vUv.y;
    float ang=vUv.x*6.2831853;
    // Wrap seamlessly around the cylinder circumference.
    vec2 circ=vec2(cos(ang),sin(ang));
    float flow=uTime*(11.0+10.0*uPace);
    float n1=fbm(vec2(circ.x*1.8+circ.y*1.2,t*4.4-flow));
    float n2=noise(vec2(circ.y*3.8-circ.x*2.2,t*10.2-flow*1.75));
    float turb=mix(n1,n2,.42);

    // Standing Mach shock diamonds pulsing inside the jet stream.
    float diamondFreq=mix(20.0,28.0,uCore);
    float diamondWave=max(0.0,cos(t*diamondFreq-uTime*14.0));
    float diamonds=pow(diamondWave,mix(4.2,3.0,uCore))*(1.0-smoothstep(0.0,.82,t))*smoothstep(0.0,.06,t);

    // Soft view-dependent edge fade hides the tube silhouette from any angle.
    vec3 n=normalize(vNormalV);
    vec3 v=normalize(vViewPos);
    float facing=abs(dot(n,v));
    float edge=pow(clamp(facing,0.0,1.0),mix(.85,.5,uCore));

    // Eroded flickering tail tip driven by turbulent noise.
    float tipCut=smoothstep(1.0,.32,t+(turb-.48)*(.46+.22*(1.0-uCore)));
    float mouthIn=smoothstep(0.0,.04,t);
    float body=mouthIn*tipCut*edge;

    // Physically inspired afterburner temperature gradient.
    vec3 whiteHot=vec3(1.0,.99,1.0);
    vec3 cyan=vec3(.22,.84,1.0);
    vec3 cobalt=vec3(.18,.42,1.0);
    vec3 violet=vec3(.62,.36,1.0);
    vec3 amber=vec3(1.0,.58,.14);
    vec3 ember=vec3(1.0,.28,.06);

    vec3 outerCol=mix(whiteHot,cyan,smoothstep(0.0,.16,t));
    outerCol=mix(outerCol,cobalt,smoothstep(.14,.38,t));
    outerCol=mix(outerCol,violet,smoothstep(.34,.5,t));
    outerCol=mix(outerCol,amber,smoothstep(.46,.7,t+(turb-.5)*.18));
    outerCol=mix(outerCol,ember,smoothstep(.72,.96,t));
    outerCol+=vec3(.7,.94,1.0)*diamonds*1.55;

    vec3 coreCol=mix(whiteHot,vec3(.56,.94,1.0),smoothstep(0.0,.42,t));
    coreCol=mix(coreCol,cobalt,smoothstep(.42,.9,t));
    coreCol+=vec3(1.0,1.0,1.0)*diamonds*1.75;

    vec3 col=mix(outerCol,coreCol,uCore);
    float flicker=.88+.16*turb;
    float alpha=body*(mix(.82,1.0,uCore)+.38*diamonds)*flicker*min(1.0,uBoost*1.3);
    if(alpha<.01)discard;
    float intensity=mix(1.45,1.85,uCore)+.42*uBoost+.65*diamonds;
    gl_FragColor=vec4(col*intensity,alpha);
  }
`

const sparkVertex=`
  attribute float aSeed;
  attribute float aAngle;
  attribute float aSpread;
  uniform float uTime;
  uniform float uBoost;
  uniform float uPace;
  varying float vLife;
  void main(){
    float life=fract(aSeed+uTime*(2.0+1.6*uPace));
    vLife=life;
    float dist=life*(1.25+1.85*uPace)*uBoost;
    float r=(.03+life*aSpread)*(.85+.35*sin(aSeed*41.0+uTime*18.0));
    vec3 p=vec3(
      cos(aAngle+life*1.8)*r,
      sin(aAngle+life*1.4)*r*0.85+life*life*.08,
      .08+dist
    );
    vec4 mv=modelViewMatrix*vec4(p,1.0);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((1.0-life)*(24.0+26.0*uBoost)/max(1.2,-mv.z),1.5,18.0);
  }
`

const sparkFragment=`
  uniform float uBoost;
  varying float vLife;
  void main(){
    vec2 d=gl_PointCoord-.5;
    float r=dot(d,d);
    if(r>.25)discard;
    float glow=pow(1.0-r*4.0,1.6);
    vec3 hot=vec3(.9,.98,1.0);
    vec3 warm=vec3(1.0,.52,.12);
    vec3 col=mix(hot,warm,smoothstep(.08,.56,vLife));
    float alpha=glow*(1.0-smoothstep(.55,1.0,vLife))*min(1.0,uBoost*1.25);
    gl_FragColor=vec4(col*2.1,alpha);
  }
`

function plumeMesh(length:number,radius:number,tip:number,radialSegs:number,heightSegs:number,core:number){
  // After rotateX(+PI/2) + translate(0, 0, length/2):
  //   wide mouth sits at z = 0 with v = 0, narrow tip sits at z = length with v = 1.
  // Do NOT flip UV.y — the fragment shader expects t = 0 at the pipe mouth.
  const geometry=new T.CylinderGeometry(radius*tip,radius,length,radialSegs,heightSegs,true).rotateX(Math.PI/2).translate(0,0,length/2)
  const material=new T.ShaderMaterial({
    uniforms:{
      uTime:{value:0},
      uBoost:{value:0},
      uPace:{value:0},
      uCore:{value:core}
    },
    vertexShader:flameVertex,
    fragmentShader:flameFragment,
    transparent:true,
    depthWrite:false,
    side:T.DoubleSide,
    toneMapped:false,
    ...lightBlend
  })
  return new T.Mesh(geometry,material)
}

function sparkTrail(count=44){
  const geo=new T.BufferGeometry()
  const pos=new Float32Array(count*3)
  const seed=new Float32Array(count)
  const angle=new Float32Array(count)
  const spread=new Float32Array(count)
  for(let i=0;i<count;i++){
    const s=(i+0.37)/count
    seed[i]=s
    angle[i]=i*2.3999632
    spread[i]=.12+((i*17)%11)/11*.24
  }
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('aSeed',new T.BufferAttribute(seed,1))
  geo.setAttribute('aAngle',new T.BufferAttribute(angle,1))
  geo.setAttribute('aSpread',new T.BufferAttribute(spread,1))
  const mat=new T.ShaderMaterial({
    uniforms:{
      uTime:{value:0},
      uBoost:{value:0},
      uPace:{value:0}
    },
    vertexShader:sparkVertex,
    fragmentShader:sparkFragment,
    transparent:true,
    depthWrite:false,
    toneMapped:false,
    ...lightBlend
  })
  const pts=new T.Points(geo,mat)
  // Cover the animated spark cone along +Z so frustum culling stays enabled.
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,0,1.8),2.4)
  return pts
}

export function nitroFlame(){
  const group=new T.Group()
  group.name='Nitro flame'
  group.visible=false
  const nozzle=new T.Group()
  const mobile=device.mobile
  const outer=plumeMesh(1.55,.175,.24,mobile?16:24,mobile?8:14,0)
  const core=plumeMesh(.82,.095,.12,mobile?12:18,mobile?6:10,1)
  const glow=new T.Sprite(new T.SpriteMaterial({
    map:radialGlow(),
    transparent:true,
    depthWrite:false,
    toneMapped:false,
    ...lightBlend
  }))
  glow.position.set(0,0,.05)
  glow.scale.setScalar(.65)
  const sparks=sparkTrail(mobile?24:44)
  for(const o of [outer,core,glow,sparks])o.renderOrder=3
  nozzle.add(outer,core,glow,sparks)
  group.add(nozzle)
  let time=0
  return {group,frame(p:Player,dt:number,dynamic=false){
    const b=p.drive?p.tank.boost:0
    if(b&&p.tank.active&&p.speed>nitro.top+1)telemetry?.used('drive','nitro-past-170')
    group.visible=b>.02
    if(!group.visible)return
    time+=dt
    const [x,y,z]=tailpipe(p)
    // The body sways with dive, the plume follows the bumper with it.
    nozzle.position.set(x,y-p.dive*z,z)
    nozzle.scale.setScalar(dynamic?1+.3*b:1)
    const flicker=.88+.07*Math.sin(time*53)+.05*Math.sin(time*97+1.7)
    const pace=Math.min(1,Math.abs(p.speed)/40)
    const lenScale=b*(1.08+1.08*pace)*flicker
    outer.scale.set(.94+.1*Math.sin(time*71),.94+.1*Math.sin(time*67+.6),lenScale)
    core.scale.set(1,1,b*(.96+.46*pace+.16*Math.sin(time*89+2.2)))
    glow.scale.setScalar(.56+.52*b*flicker)
    glow.material.opacity=Math.min(1,b*1.2)
    for(const mat of [outer.material,core.material,sparks.material]){
      mat.uniforms.uTime.value=time
      mat.uniforms.uBoost.value=b
      mat.uniforms.uPace.value=pace
    }
  }}
}
