import * as T from 'three'
import {Parts,craftFinish,navLamps,skin,type V3} from './craftParts.ts'

// A light twin-turbine helicopter of the Mi-2 class, after the exhibit in
// miTwo.ts. Rotor span, length and wheel track follow published figures for
// the type. The body lines and the livery are estimates, without markings.
// The origin is on the ground below the main rotor mast.
const rotorRadius=7.25,rotorHeight=3.72
type Rib=readonly [x:number,y:number,w:number,h:number]
const cabin:Rib[]=[[-8.35,2.24,.1,.12],[-7.4,2.16,.17,.18],[-4.6,2.0,.27,.29],[-3,1.84,.46,.46],[-2.1,1.66,.72,.7],
  [-1.2,1.52,.85,.84],[.4,1.48,.87,.87],[1.6,1.47,.86,.86],[2.25,1.4,.78,.77],[2.8,1.28,.6,.58],[3.15,1.18,.37,.36],[3.34,1.12,.05,.05]]
const pod:Rib[]=[[-2.7,2.42,.1,.1],[-2,2.52,.36,.27],[-1.1,2.62,.6,.38],[.3,2.66,.66,.42],[1.3,2.64,.66,.42],[1.85,2.58,.6,.36],[2.05,2.52,.5,.28]]

// A body with superelliptic ribs. Panels are cut from the same surface with a
// small lift, so glass and stripes follow the curvature without z-fighting.
function body(ribs:readonly Rib[],square=2.6){
  const at=(x:number,angle:number,lift=0):V3=>{
    let i=0
    while(i<ribs.length-2&&x>ribs[i+1][0])i++
    const n=ribs.length,p=(k:number)=>ribs[Math.max(0,Math.min(n-1,k))]
    const [a,b,c,d]=[p(i-1),p(i),p(i+1),p(i+2)],t=(x-b[0])/(c[0]-b[0])
    const mix=(j:1|2|3)=>{
      // Monotone enough for these short ribs, and flat where a run is straight.
      const m=(c[j]-a[j])/(c[0]-a[0]||1)*(c[0]-b[0]),k=(d[j]-b[j])/(d[0]-b[0]||1)*(c[0]-b[0])
      return b[j]*(2*t**3-3*t*t+1)+m*(t**3-2*t*t+t)+c[j]*(3*t*t-2*t**3)+k*(t**3-t*t)
    }
    const cos=Math.cos(angle),sin=Math.sin(angle),r=(Math.abs(cos)**square+Math.abs(sin)**square)**(-1/square)
    return [x,mix(1)+(mix(3)*r+lift)*sin,(mix(2)*r+lift)*cos]
  }
  const xs=ribs.flatMap((r,i)=>i?[(ribs[i-1][0]+r[0])/2,r[0]]:[r[0]])
  return {
    at,
    shell:(sides:number,from=0,to=360,lift=0)=>skin(xs.map(x=>Array.from({length:sides+1},(_,k)=>at(x,(from+(to-from)*k/sides)*Math.PI/180,lift))),true),
    // Angles run from the right side (0) over the roof (90) in degrees.
    panel:(x0:number,x1:number,a0:number,a1:number,lift=.012,nx=5,na=5)=>skin(Array.from({length:nx+1},(_,i)=>
      Array.from({length:na+1},(_,k)=>at(x0+(x1-x0)*i/nx,(a0+(a1-a0)*k/na)*Math.PI/180,lift))),true)
  }
}

const white=0xf0efe8,blue=0x23649a,yellow=0xf0b429,dark=0x2a2f33,metal=0x777f84,glazing=0x1d3340
function fuselage(){
  const p=new Parts(),g=new Parts(),hull=body(cabin),top=body(pod,2.2)
  // White above, blue below, cut along one line so no two skins overlap.
  p.add(hull.shell(16,-8,188),white).add(hull.shell(12,188,352),blue).add(top.shell(18),blue)
  const both=(x0:number,x1:number,a0:number,a1:number,color:number,lift=.012,nx=6)=>
    p.add(hull.panel(x0,x1,a0,a1,lift,nx),color).add(hull.panel(x0,x1,180-a1,180-a0,lift,nx),color)
  // A thin yellow line at the waist, running into the boom.
  p.add(hull.shell(1,-9,-3.5,.012),yellow).add(hull.shell(1,183.5,189,.012),yellow)
  const pane=(x0:number,x1:number,a0:number,a1:number,nx=3)=>{
    g.add(hull.panel(x0,x1,a0,a1,.02,nx),glazing).add(hull.panel(x0,x1,180-a1,180-a0,.02,nx),glazing)
    both(x0-.045,x1+.045,a0-2.6,a1+2.6,dark,.014,nx)
  }
  // Windscreen halves, chin panes, doors and the cabin windows.
  pane(2.12,2.98,44,86);pane(2.2,3.02,4,38);pane(1.3,2.02,8,40)
  for(const x of [.42,-.42,-1.22])pane(x,x+.6,8,38,2)
  pane(2.62,3.12,-40,-12,2)
  for(const x of [2.08,1.2,-1.5])both(x-.012,x+.012,-46,46,0x8f979c,.016,1)
  // Intakes, exhausts and the gearbox fairing.
  for(const s of [-1,1]){
    p.add(new T.CylinderGeometry(.23,.25,.3,14).rotateZ(Math.PI/2).translate(2.05,2.6,.31*s),metal)
    p.add(new T.CircleGeometry(.2,14).rotateY(Math.PI/2).translate(2.21,2.6,.31*s),0x101417)
    p.rod(metal,[-.95,2.72,.5*s],[-1.28,2.78,.93*s],.17,10,.18)
    p.add(new T.CircleGeometry(.155,10).rotateY(s>0?0:Math.PI).rotateY(-.64*s).translate(-1.295,2.783,.95*s),0x16120f)
  }
  p.rod(blue,[-.05,2.95,0],[0,3.3,0],.36,12,.2)
  // Tricycle gear with a twin nose wheel and braced mains.
  p.rod(metal,[2.35,.95,0],[2.45,.3,0],.055,7)
  const wheel=(x:number,z:number,r:number,w:number)=>p.add(new T.CylinderGeometry(r,r,w,16).rotateX(Math.PI/2).translate(x,r,z),0x1b1d1f)
    .add(new T.CylinderGeometry(r*.5,r*.5,w+.02,10).rotateX(Math.PI/2).translate(x,r,z),0xb9beb9)
  wheel(2.45,.13,.2,.13);wheel(2.45,-.13,.2,.13)
  for(const s of [-1,1]){
    wheel(-.55,1.5*s,.3,.2)
    p.rod(metal,[-.55,.32,1.46*s],[-.5,1.62,.86*s],.06,7).rod(metal,[-.55,.34,1.42*s],[.25,.86,.62*s],.04,6).rod(metal,[-.55,.34,1.42*s],[-1.2,.9,.6*s],.04,6)
  }
  // Tail: a swept fin, the stabiliser, a skid and the rotor gearbox.
  p.add(skin([[[-7.5,2.25,.07],[-8.05,3.55,.05]],[[-8.55,2.3,.05],[-8.7,3.55,.04]]]),blue).add(skin([[[-7.5,2.25,-.07],[-8.05,3.55,-.05]],[[-8.55,2.3,-.05],[-8.7,3.55,-.04]]],true),blue)
  p.box(blue,-8.38,3.56,0,.68,.05,.1).box(yellow,-8.3,3.3,0,.6,.1,.125,0,.0)
  p.box(white,-6.7,2.2,0,.62,.06,2.1).pair(yellow,-6.7,2.2,.93,.63,.065,.24)
  p.rod(metal,[-7.6,2.02,0],[-8.3,1.5,0],.035,6)
  p.rod(metal,[-8.38,3.38,0],[-8.38,3.38,.36],.09,8)
  // Aerials, steps and the pitot tube.
  p.rod(dark,[-3.4,2.3,0],[-3.75,2.95,0],.018,4).rod(metal,[3.2,1.45,.2],[3.75,1.5,.2],.016,5)
  p.pair(metal,1.6,.62,.72,.5,.04,.2)
  return {solid:p.merge(),glass:g.merge()}
}

function mainRotor(){
  const p=new Parts()
  p.add(new T.CylinderGeometry(.09,.11,.66,10).translate(0,-.2,0),metal).add(new T.CylinderGeometry(.2,.26,.2,12),dark)
  for(let i=0;i<3;i++){
    const blade=new Parts()
    blade.box(metal,.55,.02,0,.8,.09,.13).box(0x3a4044,3.95,.02,.04,6,.035,.4).box(yellow,7.08,.022,.04,.34,.038,.405)
    // A little droop towards the tip reads as weight when parked.
    const g=blade.merge(),pos=g.attributes.position
    for(let k=0;k<pos.count;k++)pos.setY(k,pos.getY(k)-.0045*Math.max(0,pos.getX(k)-1)**2)
    p.list(g.rotateY(i*2*Math.PI/3))
  }
  return p.merge()
}
function tailRotor(){
  const p=new Parts()
  p.add(new T.CylinderGeometry(.09,.09,.16,8).rotateX(Math.PI/2),metal)
  for(const s of [-1,1])p.box(0x3a4044,0,.74*s,0,.2,1.22,.035).box(yellow,0,1.29*s,0,.205,.13,.037)
  return p.merge()
}

// Swept discs fade in while the blades blur and disappear.
function disc(radius:number){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{power:{value:0},spin:{value:0},day:{value:1}},
    vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float power,spin,day;varying vec2 p;
    void main(){
      float r=length(p);
      if(r>1.||r<.06)discard;
      float a=atan(p.y,p.x)+spin;
      float streak=.65+.35*cos(a*3.);
      float tip=smoothstep(.945,.955,r)*(1.-smoothstep(.985,1.,r));
      vec3 color=mix(vec3(.075,.085,.095),vec3(.62,.45,.1),tip)*mix(.12,1.,day);
      gl_FragColor=vec4(color,power*(.17*streak+.12*tip));
      #include <colorspace_fragment>
    }`})
  return new T.Mesh(new T.CircleGeometry(radius,56),material)
}

export function helicopterModel(){
  const group=new T.Group(),paint=craftFinish(),{solid,glass}=fuselage()
  group.name='helicopter'
  const shell=new T.Mesh(solid,paint)
  const panes=new T.Mesh(glass,new T.MeshStandardMaterial({vertexColors:true,roughness:.07,metalness:.35,envMapIntensity:1.5,side:T.DoubleSide}))
  const blades=new T.Mesh(mainRotor(),paint),tail=new T.Mesh(tailRotor(),paint)
  blades.position.set(0,rotorHeight-.14,0);tail.position.set(-8.38,3.38,.4)
  const swept=disc(rotorRadius),small=disc(1.36)
  swept.rotation.x=-Math.PI/2;swept.position.set(0,rotorHeight-.1,0);small.position.copy(tail.position)
  swept.renderOrder=small.renderOrder=3
  for(const m of [shell,panes,blades,tail])m.castShadow=m.receiveShadow=true
  // Red left, green right, white tail and a flashing red beacon.
  const lamps=navLamps(4),pose=new T.Matrix4(),tone=new T.Color()
  const spots:[V3,number,number,number,number][]=[[[1.4,1.2,-.95],.34,1,.08,.05],[[1.4,1.2,.95],.34,.06,1,.2],[[-8.8,2.6,0],.3,1,1,.9],[[-2.6,.98,0],.6,1,.05,.04]]
  spots.forEach(([p,size,r,g,b],i)=>{
    lamps.setMatrixAt(i,pose.makeScale(size,size,size).setPosition(...p))
    lamps.setColorAt(i,tone.setRGB(r,g,b))
  })
  group.add(shell,panes,blades,tail,swept,small,lamps)
  let angle=0
  return {
    group,
    // rotor is the share of full speed, 0 to 1. One turn a second near idle
    // is still readable blade by blade, above that the disc takes over.
    frame(dt:number,rotor:number,seconds:number,day:number){
      angle=(angle+dt*rotor*25.8)%(Math.PI*2)
      const blur=T.MathUtils.smoothstep(rotor,.35,.85)
      blades.rotation.y=angle;tail.rotation.z=angle*5.6
      blades.visible=tail.visible=blur<.98
      swept.visible=small.visible=blur>.02
      for(const d of [swept,small]){
        const u=(d.material as T.ShaderMaterial).uniforms
        u.power.value=blur;u.spin.value=seconds*7;u.day.value=day
      }
      lamps.count=rotor>.05?(seconds%1.1<.16?4:3):0
    },
    dispose(){
      group.traverse(o=>{if(o instanceof T.Mesh&&o!==lamps){o.geometry.dispose();(o.material as T.Material).dispose()}})
      ;(lamps.material as T.Material).dispose();lamps.dispose()
    }
  }
}
