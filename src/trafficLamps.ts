import {bold} from './boldVans.ts'
import * as T from 'three'
import type {Motorist} from './traffic.ts'
import type {Pool,Stage} from './busFleet.ts'
import {beamLevel,headBeam,nightPower} from './lampGlow.ts'

// Lens centre x (bumper face), height y, half-track z, width, height and
// corner exponent (2 round, 8 nearly square). Read from orthographic
// elevations of the fitted models, see docs/car-lamps.md. A raked lens adds
// the change of x per metre of height and per metre toward the wing. A flat
// quad would dip behind the modelled lens and show only half of it lit.
type Lens=readonly [x:number,y:number,z:number,w:number,h:number,round:number,rake?:number,sweep?:number]
// The 2101, the ZAZ-965 and the motorcycle have no reversing lamp. The Prius
// and the van never back up in the game.
type Fit={head:Lens;tail:readonly Lens[];front:Lens;back:Lens;stop?:Lens;reverse?:Lens}
export const lampFits:readonly Fit[]=[
  // VAZ-2107: ribbed headlamp block, red upper row of the rear cluster.
  {head:[2.034,.686,.532,.26,.13,7],front:[2.024,.686,.705,.055,.13,8],
    tail:[[-2.018,.71,.498,.34,.064,8]],back:[-2.008,.636,.588,.17,.064,8],reverse:[-2.0186,.631,.414,.17,.064,8,-.108,.073]},
  {head:[1.906,.608,.475,.24,.15,8],front:[1.908,.608,.632,.06,.15,8],
    tail:[[-1.936,.66,.46,.27,.068,8]],back:[-1.924,.62,.635,.065,.15,8],reverse:[-1.934,.583,.4,.14,.068,8]},
  // Tavria, as built by data/tavria.py. The tail glows in both red panes,
  // round the reversing lamp in the lower inner corner.
  {head:[1.7155,.664,.473,.2,.126,8,-.524,-.166],front:[1.687,.662,.611,.064,.12,8,-.524,-.21],
    tail:[[-1.782,.69,.5005,.093,.134,8,0,.158],[-1.794,.731,.395,.115,.054,8,0,.12]],back:[-1.7615,.69,.622,.142,.134,8,0,.19],reverse:[-1.789,.6705,.411,.084,.057,8,0,.12]},
  // Nexia: shelf-mounted third stop lamp behind the rear glass.
  {head:[1.909,.62,.46,.27,.1,5,-.3,-.33],front:[1.81,.6,.66,.075,.085,6,-.3,-.9],
    tail:[[-1.98,.666,.57,.37,.088,6]],back:[-1.963,.765,.63,.15,.05,6],reverse:[-1.9655,.785,.535,.15,.06,5,.12,.1],stop:[-1.505,1.002,0,.22,.028,8]},
  // VAZ-2104: vertical clusters and the bar above the tailgate plate.
  {head:[1.993,.71,.482,.26,.15,8,.1,-.1],front:[1.976,.71,.657,.08,.15,8],
    tail:[[-1.893,.78,.558,.1,.23,8,.47]],back:[-1.888,.8,.65,.075,.12,8,.47],reverse:[-1.9375,.704,.649,.075,.052,8,.47],stop:[-1.888,.92,0,.36,.034,8]},
  {head:[2.045,.63,.595,.19,.19,2],front:[2.014,.484,.607,.1,.04,8],
    tail:[[-2.039,.63,.484,.18,.076,8]],back:[-2.039,.63,.607,.065,.076,8]},
  // Octavia: two red bars per cluster and a stop lamp in the roof lip.
  {head:[2.048,.638,.49,.31,.12,6,-.3,-.25],front:[1.991,.638,.695,.085,.12,6,-.5,-1.4],
    tail:[[-2.032,.747,.59,.18,.046,6,0,.5],[-2.054,.935,.6,.11,.04,6]],back:[-2.029,.853,.6,.14,.034,6,0,.5],reverse:[-2.03,.813,.59,.135,.034,5,0,.5],stop:[-1.17,1.345,0,.3,.034,8]},
  {head:[1.875,.61,.61,.19,.19,2],front:[1.851,.584,.377,.13,.056,8],
    tail:[[-1.855,.598,.44,.26,.115,8]],back:[-1.849,.598,.618,.09,.115,8],reverse:[-1.86,.579,.445,.085,.046,8]},
  // ZAZ-965, as built by data/zaz965.py: one tall red lens a side, the upper
  // third of which flashes.
  {head:[1.6465,.6645,.555,.178,.178,2],front:[1.5885,.498,.59,.064,.064,2],
    tail:[[-1.539,.668,.606,.07,.135,3,.28,.8]],back:[-1.507,.768,.587,.058,.05,3,.55,.8]},
  // Lanos, as built by data/lanos.py. The red pane wraps round the corner, so
  // two lenses follow it. The smoked pane above its outer end flashes.
  {head:[1.958,.65,.48,.17,.1,3,-.7,-.32],front:[1.846,.675,.66,.08,.085,3,-.81,-.94],
    tail:[[-2.0065,.775,.455,.19,.084,8,0,.08],[-1.985,.775,.612,.12,.084,8,0,.36]],back:[-1.961,.858,.655,.1,.05,5,0,.6],reverse:[-1.996,.856,.552,.082,.046,4,.05,.15]},
  // Aveo T250, as built by data/aveo.py. Two round lenses glow in the red
  // pane, the outer one on the turn of the corner.
  {head:[1.918,.737,.59,.165,.122,3,-.84,-.715],front:[1.762,.756,.726,.05,.05,2,-.88,-1.5],
    tail:[[-1.996,.878,.6,.112,.112,2,.06,.34],[-1.95,.878,.721,.1,.112,2,.13,.98]],back:[-1.967,.979,.65,.13,.04,6,.03,.68],reverse:[-1.967,.979,.65,.13,.04,6,.03,.68],stop:[-1.553,1.196,0,.2,.024,8,1.6]},
  // Prius, then the short emergency van. Their roof bars use a separate pool.
  {head:[2.211,.631,.596,.252,.117,3,0,-.3],front:[2.177,.46,.724,.055,.107,3,0,-.3],
    tail:[[-2.174,.822,.746,.093,.226,4,0,.32]],back:[-2.174,.649,.746,.09,.073,4,0,.32]},
  {head:[2.442,.891,.716,.25,.133,4,0,-.22],front:[2.427,1.015,.81,.08,.055,3,0,-.22],
    tail:[[-2.423,.884,.837,.097,.242,4,0,.26]],back:[-2.423,1.075,.837,.094,.084,4,0,.26]},
  {head:[.744,.903,0,.169,.169,2],front:[.683,.89,.196,.067,.047,2],
    tail:[[-.989,.844,0,.175,.066,4]],back:[-.945,.798,.197,.065,.046,3]},
  // BMW M5 and Audi RS6, as built by data/bmwm5.py and data/audirs6.py. The
  // panes wrap round the wing, so each lens follows its own stretch of them.
  {head:[2.218,.686,.54,.112,.112,2,-.5,-.43],front:[2.156,.68,.655,.08,.05,5,-.57,-.75],
    tail:[[-2.295,.813,.6,.18,.08,7,.09,.24],[-2.24,.79,.74,.095,.12,7,.01,.68]],back:[-2.261,.872,.68,.16,.028,6,0,.44],reverse:[-2.305,.75,.558,.116,.044,5,.01,.18],stop:[-1.698,1.148,0,.26,.016,8,2.25]},
  {head:[2.225,.716,.628,.112,.112,2,-.72,-.74],front:[2.04,.747,.785,.12,.05,7,-.96,-1.58],
    tail:[[-2.3635,.906,.465,.16,.11,6,.07,.13],[-2.326,.908,.635,.16,.124,7,.12,.34],[-2.262,.908,.755,.075,.11,7,.15,.92]],back:[-2.308,.893,.68,.17,.028,6,.18,.49],reverse:[-2.364,.907,.464,.106,.032,6,.12,.13],stop:[-1.391,1.348,0,.3,.014,8,3.18]}
]

// One draw for every lens and halo of every car. Three otherwise unused
// matrix entries carry the corner exponent, whether the quad faces the
// camera and the lamp kind, so bodies, halos and model shapes need no extra
// pools. Unlit lenses stay as glass: ribs or prisms, section seams and a
// Fresnel catch-light that slides along the ribs as the view swings, the
// way moulded lamp glass sparkles from the side. A lit lens covers most of
// the painted lamp beneath, so a stop lamp stays red in sunlight instead of
// washing pink. Halos only add. Alpha is kept for the rain and water mask
// read in optics.ts.
export const Kind={head:0,tail:1,amber:2,stop:3} as const
type Kind=typeof Kind[keyof typeof Kind]
const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  uniforms:{night:nightPower,beamOrigin:headBeam.origin,beamAim:headBeam.aim,beamPower:headBeam.power},
  vertexShader:`
    uniform vec3 beamOrigin,beamAim;
    uniform float beamPower;
    varying vec2 disk,span;
    varying float shape,energy,kind,facing,glint,retro;
    varying vec3 tint;
    void main(){
      mat4 m=instanceMatrix;
      shape=m[0].w;
      float halo=m[1].w;
      kind=m[2].w;
      m[0].w=0.;m[1].w=0.;m[2].w=0.;
      disk=uv*2.-1.;
      tint=instanceColor;
      vec3 centre=(modelMatrix*m[3]).xyz,eye=cameraPosition-centre;
      float reach=length(eye);
      eye/=reach;
      vec3 out_=normalize((modelMatrix*vec4(m[0].xyz,0.)).xyz);
      float face=dot(out_,eye);
      // Rear reflectors return the player's beam toward its source, so
      // they flare only while the eye sits close to that beam.
      retro=0.;
      if(abs(kind-1.)<.5&&beamPower>0.){
        vec3 to=beamOrigin-centre;
        float d=length(to);
        to/=d;
        retro=beamPower*smoothstep(.15,.6,dot(out_,to))*smoothstep(.88,.97,dot(beamAim,-to))
          *smoothstep(.975,.998,dot(to,eye))*900./(900.+d*d);
      }
      if(halo<.5){
        span=vec2(length(m[2].xyz),length(m[1].xyz));
        facing=abs(face);
        glint=dot(normalize((modelMatrix*vec4(m[2].xyz,0.)).xyz),eye);
        // Glass detail fades out by 45 m. Unlit lenses beyond it cost no
        // fragments: the quad is moved behind the far plane.
        // Headlamps have modelled lenses, so only a lit one needs the quad.
        energy=kind<.5?0.:1.-smoothstep(30.,45.,reach);
        if(energy<=0.&&retro<=0.&&dot(tint,tint)<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
        gl_Position=projectionMatrix*modelViewMatrix*m*vec4(0.,position.y,position.x,1.);
        return;
      }
      vec4 p=modelViewMatrix*m[3];
      float extent=length(m[2].xyz),size=extent+reach*.0045;
      // Halos bloom head-on and fade by 70 degrees off the lamp axis; from
      // behind the housing the lamp is dark. Pull the sprite toward the
      // eye so the body does not clip half of it.
      facing=smoothstep(.3,.95,face);
      energy=smoothstep(-.05,.55,face)*(.35+.65*facing)*(1.+4.*retro)*extent/size*(1.-smoothstep(160.,420.,reach));
      // Slide along the view ray: the sprite keeps its place on screen.
      float near=min(min(.35,size*.5),reach*.5);
      p.xyz*=1.-near/reach;
      p.xy+=position.xy*size*(1.-near/reach);
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    uniform float night;
    varying vec2 disk,span;
    varying float shape,energy,kind,facing,glint,retro;
    varying vec3 tint;
    // ACES mixes about 8% of red into green before its curve, so a bright
    // stop lamp turns salmon and amber turns pale yellow. Coloured light
    // undoes that input cross-talk; a slightly negative channel is fine for
    // the HDR target and the curve alike.
    const mat3 hue=mat3(1.054,-.088,-.022,-.614,1.054,-.148,-.075,-.011,1.004);
    void main(){
      vec3 light;
      float cover=0.;
      if(shape>.5){
        float r=pow(abs(disk.x),shape)+pow(abs(disk.y),shape);
        float edge=smoothstep(1.,.45,r);
        vec2 p=disk*span*.5;
        // Rib phase in cycles: prisms on headlamps, fine horizontal flutes
        // on red glass, vertical ribs on indicators. Sections split red
        // clusters every 8-9 cm, as on the multi-chamber Lada lamps.
        float q=kind<.5?p.x/.018:kind>1.5&&kind<2.5?p.x/.011:p.y/.009;
        float ribs=.5+.5*cos(6.283*q);
        if(kind<.5)ribs*=.6+.4*cos(6.283*p.y/.024);
        float aa=1.-smoothstep(.15,.45,fwidth(q));
        float n=kind>.5&&kind<1.5?max(1.,floor(span.x/.085+.5)):1.;
        float t=fract((disk.x*.5+.5)*n),wide=fwidth(t);
        float seam=n>1.?mix(1.,smoothstep(0.,.05,t)*smoothstep(1.,.95,t),1.-smoothstep(.04,.12,wide)):1.;
        float lit=max(tint.r,max(tint.g,tint.b));
        // Lit filament behind the glass: hot centre, ribbed, seams dark.
        vec3 glow=tint*edge*(.8+.2*(1.-r))*mix(1.,.82+.18*ribs,aa)*mix(.55,1.,seam);
        // Corner cubes of the reflector glitter in the player's beam.
        float cube=pow(abs(sin(p.x*620.)*sin(p.y*620.)),3.);
        glow+=vec3(1.,.02,.01)*retro*edge*seam*(1.6+mix(.5,3.5*cube,aa));
        // Unlit glass: a little tinted body light, a darker rim where the
        // housing deepens, and a sky catch-light that grows toward grazing
        // angles and gathers on the ribs.
        float day=1.-night,on=clamp(lit*.8+retro,0.,1.);
        vec3 sky=mix(vec3(.012,.016,.024),vec3(.7,.76,.86),day);
        vec3 glass=kind<.5?vec3(.42,.43,.42):kind>1.5&&kind<2.5?vec3(.55,.2,.02):vec3(.3,.012,.01);
        float fres=.04+.96*pow(1.-facing,5.);
        float spark=pow(.5+.5*cos(6.283*(q+glint*7.)),20.)*aa;
        vec3 shine=sky*(fres*(.25+1.5*spark)+.15*spark)*(1.-.7*on);
        if(kind>.5)glow=hue*glow;
        light=glow+(glass*sky*.05*seam+shine)*edge*energy;
        // Unlit glass darkens the painted lamp toward its rim and seams;
        // a lit lens hides it so red stays red.
        cover=edge*mix((.1+.3*smoothstep(.2,1.,r)+.4*(1.-seam))*energy,.92,on);
      }else{
        float r=dot(disk,disk);
        if(r>1.)discard;
        // The window takes the skirt to zero at the rim of the quad. Without it
        // the low preset, which adds in display space, drew a visible disc.
        float glow=(.08*exp(-5.*r)+.6*exp(-30.*r))*(1.-r)*(1.-r);
        // A faint horizontal streak, as moulded headlamp glass spreads
        // light sideways. Only near the beam axis.
        if(kind<.5)glow+=facing*facing*.16*exp(-abs(disk.y)*26.)*(1.-abs(disk.x));
        light=tint*glow*energy;
        if(kind>.5)light=hue*light;
      }
      gl_FragColor=vec4(light,cover);
      #include <tonemapping_fragment>
      #ifdef TONE_MAPPING
        // The film curve lifts black a little, and a halo only adds light.
        gl_FragColor.rgb=max(vec3(0.),gl_FragColor.rgb-toneMapping(vec3(0.))*(1.-cover));
      #endif
      #include <colorspace_fragment>
    }`
})

const head=new T.Color(1,.87,.66),white=new T.Color(1,.95,.86),red=new T.Color(1,.014,.005),amber=new T.Color(1,.16,0),dark=new T.Color(0,0,0)
const local=new T.Matrix4(),tint=new T.Color(),sides=[-1,1] as const
// Indicators blink at the 1.5 Hz of the regulations. The phase follows the
// car seed so a queue at a junction does not flash in step.
const blink=1.5
// Lamps come on once the car rolls back, not from a nudge at rest.
export const reversing=(speed:number)=>speed<-.15
// Unlit glass is staged too, at most 13 lenses and 11 halos per car, plus the
// pair of reversing lamps, which is staged only while lit.
export const lampSlots=28
export function trafficLamps(pool:Pool,stage:Stage){
  const lamps=pool(new T.PlaneGeometry(),material,lampSlots,false)
  // Warmup visits the player's empty lamp pool before its first frame.
  // Three only declares instanceColor after the first colour is assigned.
  if(!lamps.instanceColor)lamps.setColorAt(0,dark)
  lamps.name='Traffic lamps'
  // A beam not refreshed this frame belongs to a parked or left car.
  lamps.onBeforeRender=()=>{if(performance.now()-headBeam.stamp>250)headBeam.power.value=0}
  function put(pose:T.Matrix4,[x,y,z,w,h,round,rake=0,sweep=0]:Lens,side:number,kind:Kind,color:T.Color,power:number,halo:number,range:number){
    // Vertex shader discards unlit headlamps at all distances (energy=0) and
    // unlit rear/amber/stop glass past 45 m unless tail retroreflectors are lit.
    if(power<=0&&(kind===Kind.head&&range>0||range>46&&(kind!==Kind.tail||headBeam.power.value<=0)))return
    const back=x<0?-1:1,out=back*.012
    // Mirrored rear quads keep their outward axis in column 0 for the halo.
    local.makeScale(back,h,w).setPosition(x+out,y,z*side)
    local.elements[4]=rake*h;local.elements[8]=sweep*w*side
    local.premultiply(pose)
    local.elements[3]=round;local.elements[7]=0;local.elements[11]=kind
    stage(lamps,local,power>0?tint.copy(color).multiplyScalar(power):dark)
    if(halo<=0||power<=0)return
    local.makeScale(back,halo,halo).setPosition(x+out*2,y,z*side).premultiply(pose)
    local.elements[3]=0;local.elements[7]=1;local.elements[11]=kind
    stage(lamps,local,tint.copy(color).multiplyScalar(power))
  }
  return (pose:T.Matrix4,model:number,night:number,braking:boolean,turn:number,on:boolean,wink=false,backing=false,range=0)=>{
    const fit=lampFits[model],beam=beamLevel(night)
    const headPower=wink?4.6:beam>.03?1.4+2*beam:0,headHalo=wink?1.1:.45+.45*beam
    // Brake lamps outshine the night tail lamps in either light.
    const rear=braking?1.5+1.1*night:.95*night,rearHalo=braking?.5+.4*night:.36*night
    const amberHalo=.3+.3*night
    for(let si=0;si<2;si++){
      const side=sides[si]
      if(fit.head[2]||side===1)put(pose,fit.head,side,Kind.head,head,headPower,headHalo,range)
      for(let ti=0;ti<fit.tail.length;ti++){
        const lens=fit.tail[ti]
        if(lens[2]||side===1)put(pose,lens,side,Kind.tail,red,rear,rearHalo,range)
      }
      const flash=on&&turn===side?2.4+1.2*night:0
      put(pose,fit.front,side,Kind.amber,amber,flash,amberHalo,range)
      put(pose,fit.back,side,Kind.amber,amber,flash,amberHalo,range)
    }
    // The headlamp kind keeps white light free of the red and amber correction.
    if(backing&&fit.reverse)for(let si=0;si<2;si++)put(pose,fit.reverse,sides[si],Kind.head,white,1.7+.5*night,.5-.08*night,range)
    if(fit.stop)put(pose,fit.stop,1,Kind.stop,red,braking?1.8+1.2*night:0,.3+.25*night,range)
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
  if(!sign||car.dodge)return 0
  side.set(-car.v*sign,0,car.u*sign)
  const e=pose.elements
  return Math.sign(side.x*e[8]+side.z*e[10])
}
// Two quick flashes of the main beam from a driver the player scares, or from
// a minibus that wants the road.
export const winking=(car:Motorist,time:number)=>!!car.startled&&(!car.service||bold(car.service))&&car.seed%3!==0&&(time*4)%1<.5
export const flashing=(car:Motorist,time:number)=>(time*blink+car.seed*.618)%1<.5
