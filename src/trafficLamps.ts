import * as T from 'three'
import type {Motorist} from './traffic.ts'
import type {Pool,Stage} from './busFleet.ts'

// Lens centre x (bumper face), height y, half-track z, width, height and
// corner exponent (2 round, 8 nearly square). Read from orthographic
// elevations of the fitted models, see docs/car-lamps.md.
type Lens=readonly [x:number,y:number,z:number,w:number,h:number,round:number]
type Fit={head:Lens;tail:readonly Lens[];front:Lens;back:Lens;stop?:Lens}
export const lampFits:readonly Fit[]=[
  // VAZ-2107: ribbed headlamp block, red upper row of the rear cluster.
  {head:[2.034,.686,.532,.26,.13,7],front:[2.024,.686,.705,.055,.13,8],
    tail:[[-2.018,.71,.498,.34,.064,8]],back:[-2.008,.636,.588,.17,.064,8]},
  {head:[1.906,.608,.475,.24,.15,8],front:[1.908,.608,.632,.06,.15,8],
    tail:[[-1.936,.66,.46,.27,.068,8]],back:[-1.924,.62,.635,.065,.15,8]},
  // Tavria lenses wrap round the wing, so the corner sits further back.
  {head:[1.722,.72,.54,.29,.13,7],front:[1.68,.72,.71,.035,.13,8],
    tail:[[-1.778,.742,.43,.34,.108,8]],back:[-1.762,.742,.63,.06,.108,8]},
  // Nexia: shelf-mounted third stop lamp behind the rear glass.
  {head:[1.909,.62,.46,.27,.1,5],front:[1.81,.6,.66,.075,.085,6],
    tail:[[-1.98,.666,.57,.37,.088,6]],back:[-1.963,.765,.63,.15,.05,6],stop:[-1.505,1.002,0,.22,.028,8]},
  // VAZ-2104: vertical clusters and the bar above the tailgate plate.
  {head:[1.993,.71,.482,.26,.15,8],front:[1.976,.71,.657,.08,.15,8],
    tail:[[-1.893,.78,.558,.1,.23,8]],back:[-1.888,.8,.65,.075,.12,8],stop:[-1.888,.92,0,.36,.034,8]},
  {head:[2.045,.63,.595,.19,.19,2],front:[2.014,.484,.607,.1,.04,8],
    tail:[[-2.039,.63,.484,.18,.076,8]],back:[-2.039,.63,.607,.065,.076,8]},
  // Octavia: two red bars per cluster and a stop lamp in the roof lip.
  {head:[2.062,.638,.49,.31,.12,6],front:[2.001,.638,.695,.085,.12,6],
    tail:[[-2.067,.747,.59,.18,.046,6],[-2.054,.935,.6,.11,.04,6]],back:[-2.059,.853,.6,.14,.034,6],stop:[-1.17,1.345,0,.3,.034,8]},
  {head:[1.875,.61,.61,.19,.19,2],front:[1.851,.584,.377,.13,.056,8],
    tail:[[-1.855,.598,.44,.26,.115,8]],back:[-1.849,.598,.618,.09,.115,8]}
]

// One draw for every lens and halo of every car. Two otherwise unused
// matrix entries carry the corner exponent and whether the quad faces the
// camera, so bodies, halos and model shapes need no extra pools. A lens
// covers most of the painted lamp beneath, so a lit stop lamp stays red in
// sunlight instead of washing pink. Halos only add. Alpha is kept for the
// rain and water mask read in optics.ts.
const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:`
    varying vec2 disk;
    varying float shape,energy;
    varying vec3 tint;
    void main(){
      mat4 m=instanceMatrix;
      shape=m[0].w;
      float halo=m[1].w;
      m[0].w=0.;m[1].w=0.;
      disk=uv*2.-1.;
      tint=instanceColor;
      energy=1.;
      if(halo<.5){
        gl_Position=projectionMatrix*modelViewMatrix*m*vec4(0.,position.y,position.x,1.);
        return;
      }
      vec4 p=modelViewMatrix*m[3];
      float reach=length(p.xyz),extent=length(m[2].xyz),size=extent+reach*.0045;
      // Seen from behind the housing the lamp is dark. Pull the sprite
      // toward the eye so the body does not clip half of it.
      vec3 eye=normalize(cameraPosition-(modelMatrix*m[3]).xyz);
      energy=smoothstep(-.05,.55,dot(normalize((modelMatrix*vec4(m[0].xyz,0.)).xyz),eye))*extent/size*(1.-smoothstep(160.,420.,reach));
      // Slide along the view ray: the sprite keeps its place on screen.
      float near=min(min(.35,size*.5),reach*.5);
      p.xyz*=1.-near/reach;
      p.xy+=position.xy*size*(1.-near/reach);
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    varying vec2 disk;
    varying float shape,energy;
    varying vec3 tint;
    void main(){
      float glow,cover=0.;
      if(shape>.5){
        float r=pow(abs(disk.x),shape)+pow(abs(disk.y),shape);
        cover=smoothstep(1.,.45,r);
        glow=cover*(.8+.2*(1.-r));
        cover*=.85;
      }else{
        float r=dot(disk,disk);
        if(r>1.)discard;
        glow=.08*exp(-5.*r)+.6*exp(-30.*r);
      }
      gl_FragColor=vec4(tint*glow*energy,cover);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})

const head=new T.Color(1,.87,.66),red=new T.Color(1,.014,.005),amber=new T.Color(1,.36,.02)
const local=new T.Matrix4(),tint=new T.Color()
// Indicators blink at the 1.5 Hz of the regulations. The phase follows the
// car seed so a queue at a junction does not flash in step.
const blink=1.5
export function trafficLamps(pool:Pool,stage:Stage){
  const lamps=pool(new T.PlaneGeometry(),material,24,false)
  lamps.name='Traffic lamps'
  function put(pose:T.Matrix4,[x,y,z,w,h,round]:Lens,side:number,color:T.Color,power:number,halo:number){
    if(power<=0)return
    const back=x<0?-1:1,out=back*.012
    // Mirrored rear quads keep their outward axis in column 0 for the halo.
    local.makeScale(back,h,w).setPosition(x+out,y,z*side)
    local.premultiply(pose)
    local.elements[3]=round;local.elements[7]=0
    stage(lamps,local,tint.copy(color).multiplyScalar(power))
    if(halo<=0)return
    local.makeScale(back,halo,halo).setPosition(x+out*2,y,z*side).premultiply(pose)
    local.elements[3]=0;local.elements[7]=1
    stage(lamps,local,tint.copy(color).multiplyScalar(power))
  }
  return (pose:T.Matrix4,model:number,night:number,braking:boolean,turn:number,on:boolean)=>{
    const fit=lampFits[model]
    for(const side of [-1,1]){
      if(night>.03)put(pose,fit.head,side,head,1.4+2*night,.45+.45*night)
      // Brake lamps outshine the night tail lamps in either light.
      const rear=braking?1.5+1.1*night:.75*night
      for(const lens of fit.tail)put(pose,lens,side,red,rear,braking?.32+.38*night:.28*night)
      if(on&&turn===side){
        put(pose,fit.front,side,amber,2.4+1.2*night,.3+.3*night)
        put(pose,fit.back,side,amber,2.4+1.2*night,.3+.3*night)
      }
    }
    if(braking&&fit.stop)put(pose,fit.stop,1,red,1.8+1.2*night,.2+.25*night)
  }
}

// -1, 0 or 1 along the model's lateral axis. A car signals while committed
// to a turning exit and until the wheels straighten after the corner.
const side=new T.Vector3()
export function indicator(car:Motorist,pose:T.Matrix4){
  let sign=0
  const {lane,exit}=car
  if(lane&&exit&&lane.u*exit.u+lane.v*exit.v<.8&&lane.len-car.at<36)sign=Math.sign(lane.u*exit.v-lane.v*exit.u)
  else if(Math.abs(car.curvature??0)>.06)sign=Math.sign(car.curvature!)
  if(!sign)return 0
  side.set(-car.v*sign,0,car.u*sign)
  const e=pose.elements
  return Math.sign(side.x*e[8]+side.z*e[10])
}
export const flashing=(car:Motorist,time:number)=>(time*blink+car.seed*.618)%1<.5
