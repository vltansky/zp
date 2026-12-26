import * as T from 'three'
import {riverWater} from '../riverWater.ts'
import {directionalHaze,highVeil,project,sampling} from '../horizonShader.ts'
import {buildWorks,plumes} from './build.ts'
import {finish} from './shape.ts'
import type {World} from '../geography.ts'

// The works are drawn whole at every distance, so nothing pops up on the way
// there. Close structures use the street's depth, the others the slice kept
// for the horizon, chosen for a structure as a whole.
const streetDepth=680
const reach=9000
// Lattice bars thinner than a pixel are left out of the far view.
const fineRange=1300

// Tall stacks stand above the ground haze, so they stay readable from the dam
// and the river, five kilometres away, as they do on a clear day.
const clearer='float clearer(float d){return min(d,900.)+max(d-900.,0.)*.5;}'

const depth=`
attribute vec2 middle;
vec4 placeWork(vec3 p){
  vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
  if(length(middle-cameraPosition.xz)>${streetDepth}.)clip.z=clip.w*bankDepth(length(p.xz-cameraPosition.xz));
  return clip;
}
`
const solidVertex=sampling+project+depth+`
attribute vec4 tint;
attribute vec2 along;
varying vec3 facing;
varying vec4 paint;
varying vec2 at;
void main(){
  location=position;facing=normal;paint=tint;at=along;
  gl_Position=placeWork(position);
}`
const has=(kind:keyof typeof finish)=>`(kind>${finish[kind]-.5}&&kind<${finish[kind]+.5})`
const solidFragment=sampling+directionalHaze+riverWater+highVeil+clearer+`
uniform float aloft,seconds;
varying vec3 facing;
varying vec4 paint;
varying vec2 at;
float grime(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
float stripe(float x,float width,float px){
  float area=clamp((.5*(width+px)-abs(fract(x)-.5))/px,0.,min(width/px,1.));
  return mix(area,width,smoothstep(.42,1.,px));
}
void main(){
  float d=length(cameraPosition-location),kind=floor(paint.a*255./32.+.5);
  vec3 n=normalize(facing)*(gl_FrontFacing?1.:-1.);
  vec3 base=pow(paint.rgb,vec3(2.2));
  vec2 px=max(fwidth(at),vec2(.0001));
  float close=1.-smoothstep(500.,1500.,d),lit=0.;
  // Runs of rust and dust fall straight down every wall.
  float runs=grime(vec2(at.x*.55,at.y*.05))*.6+grime(vec2(at.x*.09,at.y*.11))*.4;
  if(${has('wall')}){
    float up=at.y,panel=stripe(at.x/6.,.05,px.x/6.);
    float glass=stripe((up-4.2)/7.5,.24,px.y/7.5)*step(2.4,up)*(1.-.75*panel);
    float bars=stripe(at.x/1.5,.86,px.x/1.5);
    float gate=stripe(at.x/54.,.1,px.x/54.)*(1.-smoothstep(5.4,5.5,up));
    base*=.72+.5*runs;
    base*=1.-.3*panel*close;
    base=mix(base,vec3(.05,.058,.062)*(.6+.9*grime(floor(vec2(at.x/1.5,up/7.5)))),glass*bars*.85);
    base=mix(base,vec3(.028,.024,.022),gate);
    lit=glass*bars*step(.62,grime(floor(vec2(at.x/12.,up/7.5))*1.7))+gate*.7;
  }else if(${has('roof')}){
    base*=.74+.45*grime(at*.06)+.12*grime(at*.5)*close;
  }else if(${has('concrete')}){
    float drip=grime(vec2(at.x*.35,at.y*.03))*.65+grime(vec2(at.x*1.7,at.y*.05))*.35;
    base*=mix(.52,1.08,drip)*mix(.74,1.,smoothstep(2.,26.,at.y));
    base*=1.-.12*stripe(at.y/9.,.05,px.y/9.)*close;
  }else if(${has('stack')}){
    base*=(.72+.46*runs)*(1.-.09*stripe(at.y/4.,.12,px.y/4.)*close);
  }else base*=.7+.5*runs;
  float sun=max(dot(n,sunVector),0.),sky=.5+.5*n.y;
  vec3 light=mix(vec3(.40,.39,.38),vec3(.58,.62,.68),sky)+vec3(.86,.8,.7)*sun*(1.-.75*rain);
  if(kind>5.5)lit=4.;
  if(${has('wall')})base*=1.-.16*stripe(at.x/.22,.34,px.x/.22)*(1.-smoothstep(25.,90.,d));
  vec3 color=base*light*.88*mix(.8,1.,smoothstep(0.,7.,at.y+step(.5,n.y)*9.));
  color=airVeil(color,horizonHaze(haze,location,d),daylight,rain,clearer(d),aloft);
  float night=pow(1.-daylight,1.65);
  color+=mix(vec3(.95,.5,.19),kind>5.5&&paint.r<.6&&paint.g<.3?vec3(1.,.08,.03):vec3(.95,.86,.68),step(5.5,kind))*lit*night*.5*exp(-.0003*d);
  gl_FragColor=vec4(color,strength*(1.-smoothstep(${reach-2200}.,${reach}.,d)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Plumes: a chain of soft puffs that rises, spreads and leans with the breeze.
const plumeVertex=sampling+project+depth+`
attribute vec4 mouth,puff;
attribute vec2 shape;
uniform float seconds;
varying vec2 at;
varying vec4 look;
void main(){
  float t=fract(puff.x+seconds*puff.z/shape.y),spread=pow(t,.72);
  // South-west breeze: smoke drifts away from the avenue.
  vec3 p=mouth.xyz+vec3(.83,0.,-.56)*shape.y*t*t*.95+vec3(0.,shape.x*3.1*pow(t,.6),0.);
  p.xz+=vec2(sin(puff.y*17.),cos(puff.y*11.))*mouth.w*.25*t;
  float size=mouth.w*(.72+3.1*spread)*(.85+.3*fract(puff.y*7.3));
  vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  p+=(right*position.x+up*position.y)*size;
  location=p;at=position.xy;
  look=vec4(puff.w,(smoothstep(0.,.05,t))*pow(1.-t,1.25),puff.y,t);
  gl_Position=placeWork(p);
}`
const plumeFragment=sampling+directionalHaze+riverWater+highVeil+clearer+`
uniform float aloft,seconds;
varying vec2 at;
varying vec4 look;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
  float r=length(at);
  if(r>1.)discard;
  float d=length(cameraPosition-location);
  float n=noise(at*2.3+look.z*31.+vec2(0.,-seconds*.05))*.62+noise(at*5.1+look.z*57.)*.38;
  float body=smoothstep(1.,.2,r+(n-.42)*1.1)*(1.-smoothstep(.8,1.,r));
  float steam=step(look.x,.5),brown=step(.5,look.x)*step(look.x,1.5);
  vec3 tone=steam*vec3(.86,.87,.88)+brown*vec3(.25,.185,.135)+(1.-steam-brown)*vec3(.44,.42,.4);
  // Lit from the sun's side, darker below.
  tone*=.74+.3*at.y+.16*(n-.5);
  vec3 color=airVeil(tone,horizonHaze(haze,location,d),daylight,rain,clearer(d),aloft);
  color+=vec3(.5,.17,.05)*brown*pow(1.-daylight,1.65)*(1.-look.w)*.35;
  float alpha=body*look.y*mix(mix(.4,.3,brown),.62,steam);
  // A puff never whitens the whole view of somebody standing inside it.
  gl_FragColor=vec4(color,alpha*strength*smoothstep(4.,60.,d)*(1.-smoothstep(${reach-2200}.,${reach}.,d)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const puffs=11
function plumeGeometry(height:(x:number,z:number)=>number){
  const corner:number[]=[],mouth:number[]=[],puff:number[]=[],shape:number[]=[],middle:number[]=[],index:number[]=[]
  const tones={steam:0,smoke:1,haze:2}
  for(const [k,[x,y,z,width,rise,length,tone]] of plumes(height).entries())for(let i=0;i<puffs;i++){
    const first=corner.length/3
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      corner.push(u,v,0)
      mouth.push(x,y,z,width);puff.push(i/puffs,(k*.37+i*.61)%1,7,tones[tone]);shape.push(rise,length);middle.push(x,z)
    }
    index.push(first,first+1,first+2,first,first+2,first+3)
  }
  const g=new T.BufferGeometry()
  const add=(name:string,list:number[],size:number)=>g.setAttribute(name,new T.BufferAttribute(new Float32Array(list),size))
  add('position',corner,3);add('mouth',mouth,4);add('puff',puff,4);add('shape',shape,2);add('middle',middle,2)
  g.setIndex(index)
  return g
}

export function worksSkyline(world:World,uniforms:Record<string,T.IUniform>){
  const {geometry,coarse,total}=buildWorks(world.city.buildings,world.height)
  const solid=new T.ShaderMaterial({uniforms,vertexShader:solidVertex,fragmentShader:solidFragment,transparent:true,side:T.DoubleSide})
  solid.forceSinglePass=true
  const mesh=new T.Mesh(geometry,solid)
  mesh.name='steelworks'
  // Its own test below: the camera's far plane ends long before the works.
  mesh.frustumCulled=false
  mesh.renderOrder=-198
  const smoke=new T.Mesh(plumeGeometry(world.height),new T.ShaderMaterial({uniforms,vertexShader:plumeVertex,fragmentShader:plumeFragment,transparent:true,depthWrite:false}))
  smoke.name='steelworks-smoke'
  smoke.frustumCulled=false
  smoke.renderOrder=-197
  mesh.add(smoke)
  mesh.visible=false
  const {center,radius}=geometry.boundingSphere!
  const ahead=new T.Vector3(),toward=new T.Vector3()
  function frame(camera:T.PerspectiveCamera,clear:boolean){
    toward.subVectors(center,camera.position)
    const range=toward.length()
    let seen=clear&&range<reach+radius
    if(seen&&range>radius){
      camera.getWorldDirection(ahead)
      const half=Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect))
      seen=ahead.angleTo(toward)<half+Math.asin(Math.min(1,(radius+220)/Math.max(range,radius+220)))
    }
    mesh.visible=seen
    if(seen)geometry.setDrawRange(0,range-radius<fineRange?total:coarse)
  }
  return {mesh,frame}
}
