import * as T from 'three'
import {Parts,navLamps,rider,skin,type V3} from './craftParts.ts'
import {finish} from './startupWork.ts'
import {craftFinish,craftGlass} from './craftFinish.ts'
import {passengers} from './craftPassengers.ts'

// A light twin-turbine helicopter of the Mi-2 class, after the exhibit in
// miTwo.ts. Rotor span, length and wheel track follow published figures for
// the type. The body lines and the livery are estimates, without markings.
// The origin is on the ground below the main rotor mast.
const rotorRadius=7.25,rotorHeight=3.72
type Rib=readonly [x:number,y:number,w:number,h:number]
const cabin:Rib[]=[[-8.35,2.24,.1,.12],[-7.4,2.16,.17,.18],[-4.6,2.0,.27,.29],[-3,1.84,.46,.46],[-2.1,1.66,.72,.7],
  [-1.2,1.52,.85,.84],[.4,1.48,.87,.87],[1.6,1.47,.86,.86],[2.25,1.4,.78,.77],[2.8,1.28,.6,.58],[3.15,1.18,.37,.36],[3.3,1.13,.17,.165],[3.36,1.12,.012,.012]]
const pod:Rib[]=[[-2.7,2.42,.1,.1],[-2,2.52,.36,.27],[-1.1,2.62,.6,.38],[.3,2.66,.66,.42],[1.3,2.64,.66,.42],[1.85,2.58,.6,.36],[2.05,2.52,.5,.28]]

// A body with superelliptic ribs. Skins, panes and gaskets are cut from the
// same surface with a small lift, so they follow the curvature together.
type Pane=readonly [x0:number,x1:number,a0:number,a1:number]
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
    const rad=angle*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad),r=(Math.abs(cos)**square+Math.abs(sin)**square)**(-1/square)
    return [x,mix(1)+(mix(3)*r+lift)*sin,(mix(2)*r+lift)*cos]
  }
  const [first,last]=[ribs[0][0],ribs[ribs.length-1][0]]
  // Exact normals, so neighbouring patches of one body meet without a seam.
  const u=new T.Vector3(),v=new T.Vector3(),o=new T.Vector3()
  const normal=(x:number,a:number)=>{
    const h=.012,x0=Math.max(first,x-h),x1=Math.min(last,x+h)
    u.set(...at(x1,a)).sub(o.set(...at(x0,a)));v.set(...at(x,a+.7)).sub(o.set(...at(x,a-.7)))
    return u.cross(v).normalize().toArray() as [number,number,number]
  }
  return {
    at,
    // A grid over sorted x and angle lines. The painter returns a colour for
    // the middle of a cell, or undefined to leave an opening.
    grid(p:Parts,xs:readonly number[],angles:readonly number[],lift:number,paint:(x:number,a:number)=>number|undefined){
      const points=xs.map(x=>angles.map(a=>({p:at(x,a,lift),n:normal(x,a)}))),groups=new Map<number,{p:number[];n:number[]}>()
      for(let i=0;i+1<xs.length;i++)for(let j=0;j+1<angles.length;j++){
        const color=paint((xs[i]+xs[i+1])/2,(angles[j]+angles[j+1])/2)
        if(color===undefined)continue
        const q=groups.get(color)??{p:[],n:[]},a=points[i][j],b=points[i][j+1],c=points[i+1][j],d=points[i+1][j+1]
        // A lining below the skin faces the cabin instead.
        for(const k of lift<0?[a,b,c,b,d,c]:[a,c,b,b,c,d]){q.p.push(...k.p);q.n.push(...(lift<0?k.n.map(v=>-v):k.n))}
        groups.set(color,q)
      }
      for(const [color,q] of groups){
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(q.p,3)).setAttribute('normal',new T.Float32BufferAttribute(q.n,3))
        p.add(g,color)
      }
    },
    // Curved glass filling an opening.
    pane:([x0,x1,a0,a1]:Pane,lift=.004,nx=4,na=4)=>skin(Array.from({length:nx+1},(_,i)=>
      Array.from({length:na+1},(_,k)=>at(x0+(x1-x0)*i/nx,a0+(a1-a0)*k/na,lift))),true),
    // A rounded frame around a rectangle on the surface. Widths in metres.
    frame([x0,x1,a0,a1]:Pane,outer:number,inner:number,radius:number,lift=.016,steps=3){
      const mid=(x0+x1)/2,w=(x1-x0)/2,half=Math.abs(a1-a0)/2,ca=(a0+a1)/2
      // Metres per degree here: the nose narrows within one pane.
      const scale=(x:number)=>{
        const [,y,z]=at(x,a0),[,v,u]=at(x,a1)
        return Math.hypot(v-y,u-z)/half/2
      }
      const loop=(grow:number,up:number):V3[]=>{
        const r=Math.max(.004,radius+grow),corners:[number,number][]=[]
        for(let c=0;c<4;c++)for(let k=0;k<=steps;k++){
          const q=(c+k/steps)*Math.PI/2,sx=c===0||c===3?1:-1,sy=c<2?1:-1
          const x=mid+sx*(w+grow-r)+Math.cos(q)*r
          corners.push([x,ca+sy*half+(sy*(grow-r)+Math.sin(q)*r)/scale(x)])
        }
        // The straight sides follow the surface too, or they sink below it.
        const line=corners.flatMap(([x,a],i)=>{
          const [u,b]=corners[(i+1)%corners.length],n=i%(steps+1)===steps?5:1
          return Array.from({length:n},(_,k)=>at(x+(u-x)*k/n,a+(b-a)*k/n,up))
        })
        return [...line,line[0]]
      }
      return skin([loop(outer,.001),loop(outer-.006,lift),loop(-inner+.006,lift),loop(-inner,-.012)])
    }
  }
}
const lines=(from:number,to:number,step:number,...exact:number[])=>{
  const n=Math.max(1,Math.round((to-from)/step)),all=[...Array.from({length:n+1},(_,i)=>from+(to-from)*i/n),...exact.filter(v=>v>from&&v<to)].sort((a,b)=>a-b)
  // Drop regular lines that crowd an exact one.
  return all.filter((v,i)=>exact.includes(v)||i===0||i===all.length-1||!exact.some(e=>Math.abs(e-v)<step*.4)).filter((v,i,l)=>!i||v-l[i-1]>1e-6)
}

const white=0xe9e8e0,blue=0x1d5a8c,yellow=0xe9a91f,dark=0x202427,metal=0x8d9498,lining=0x8b9391
// Windscreen halves, side panes, doors, cabin windows and chin panes.
const right:Pane[]=[[2.12,2.98,44,86],[2.2,3.02,4,38],[1.3,2.02,8,40],...[.42,-.42,-1.22].map((x):Pane=>[x,x+.6,8,38]),[2.62,3.12,-40,-12]]
const panes:Pane[]=[...right,...right.map(([x0,x1,a0,a1]):Pane=>[x0,x1,180-a1,180-a0])]
const within=(x:number,a:number)=>panes.some(([x0,x1,a0,a1])=>{
  const b=a>270?a-360:a
  return x>x0&&x<x1&&(b>a0&&b<a1)
})
function *fuselage():Generator<void,{solid:T.BufferGeometry;glass:T.BufferGeometry}>{
  const p=new Parts().as('skin'),g=new Parts(),hull=body(cabin),top=body(pod,2.2)
  const angles=lines(-90,270,12,-40,-12,-9,-3.5,4,8,38,40,44,86,94,136,140,142,172,176,183.5,189,192,220)
  const front=lines(-2.1,3.36,.45,2.24,2.36,2.48,2.74,2.86,3.15,3.23,3.3,3.335,...panes.flatMap(q=>[q[0],q[1]]))
  // White above, blue below and a thin yellow line at the waist.
  const livery=(_:number,a:number)=>a>-3.5&&a<183.5?white:a>-9&&a<189?yellow:blue
  hull.grid(p,front,angles,0,(x,a)=>within(x,a)?undefined:livery(x,a))
  hull.grid(p,lines(-8.35,-2.1,.62,-7.4,-4.6,-3),lines(-90,270,20,-9,-3.5,183.5,189),0,livery)
  top.grid(p,lines(-2.7,2.05,.26),lines(-90,270,18),0,()=>blue)
  yield
  // Close both ends of the body.
  p.ball(blue,-8.35,2.24,0,.26,.238,.2,12,8)
  p.ball(blue,2.045,2.52,0,.05,.555,.99,16,10).ball(blue,-2.68,2.42,0,.2,.2,.2,10,8)
  // Cabin lining behind the skin, open at the same windows.
  p.as('interior')
  hull.grid(p,lines(-1.9,3.18,1,...front.filter((_,i)=>i%2===0),...panes.flatMap(q=>[q[0],q[1]])),lines(-90,270,40,...panes.flatMap(q=>q[3]<0?[q[2],q[3],q[2]+360,q[3]+360]:[q[2],q[3]])),-.03,(x,a)=>within(x,a)?undefined:a<-14||a>194?0x4d5557:lining)
  yield
  p.as('rubber')
  for(const [i,q] of panes.entries()){
    const screen=i%right.length<2
    p.add(hull.frame(q,screen?.024:.03,.014,screen?.045:.085,.019),dark)
    g.add(hull.pane(q),0xffffff)
  }
  // Door cuts: two crew doors and the large hinged door on the left.
  for(const q of [[1.2,2.1,-42,44],[1.2,2.1,136,222],[-1.35,1.13,137,226]] as const)p.add(hull.frame(q,.004,.004,.12,.0025),0x14171a)
  p.as('chrome')
  for(const [x,s] of [[1.32,1],[1.32,-1],[.98,-1]])p.soft(metal,x,1.36,.885*s,.13,.03,.035,.012,0,1)
  p.as('steel')
  for(const x of [-1.15,.1,.95])p.soft(metal,x,2.06,-.72,.12,.035,.04,.01,0,1)
  yield
  cabinFit(p,hull)
  yield
  engines(p)
  yield
  gear(p)
  yield
  tailUnit(p)
  yield
  // Pitot tube, wipers, cable antenna, blade aerials, belly beacon, steps.
  p.as('steel').rod(metal,[3.12,1.42,.2],[3.42,1.46,.2],.014,6).rod(metal,[3.42,1.46,.2],[3.78,1.47,.2],.009,6)
  p.as('plastic')
  for(const s of [-1,1])p.rod(0x15181a,[2.98,1.72,.1*s],[2.66,2.02,.26*s],.009,5).rod(0x15181a,[2.84,1.76,.22*s],[2.5,2.15,.3*s],.012,5)
  p.rod(dark,[-3.4,2.24,0],[-3.7,2.86,0],.02,6,.008).box(dark,-2.45,.98,0,.22,.16,.014,0,.2)
  p.as('steel').tube(0x33383b,[[-1.7,2.42,.26],[-3.9,2.5,.2],[-6.6,2.42,.02],[-8.0,3.3,0]],.005,4,14)
  for(const x of [-3.9,-6.6])p.rod(metal,[x,2.2,x<-5?.02:.18],[x,2.5,x<-5?.02:.2],.009,5)
  p.as('steel')
  for(const s of [-1,1]){
    p.box(0x4b5154,1.62,.5,.78*s,.46,.025,.16).rod(metal,[1.45,.5,.76*s],[1.45,.78,.56*s],.016,6).rod(metal,[1.79,.5,.76*s],[1.79,.78,.56*s],.016,6)
    // Position lamps in small housings.
    p.as('alloy').ball(metal,1.38,1.2,.875*s,.2,.09,.1,10,7).as('lens').ball(s<0?0xa01310:0x0b7c3a,1.42,1.2,.905*s,.11,.07,.08,10,7).as('steel')
  }
  p.as('lens').ball(0xb3140f,-2.6,1.08,0,.11,.16,.11,10,8).ball(0xd8dad4,-8.5,2.24,0,.1,.07,.07,8,6)
  // Landing light under the nose.
  p.as('chrome').turn(0xd8dad8,2.62,.72,-.18,'x',[[.0,.0],[.07,.03],[.092,.1]],14).as('lens').turn(0xdfe4e2,2.62,.72,-.18,'x',[[.09,.1],[.05,.118],[0,.122]],14)
  return {solid:p.merge(),glass:g.merge()}
}

// Floor, bulkhead, instrument panel, crew seats and the passenger bench.
function cabinFit(p:Parts,hull:ReturnType<typeof body>){
  p.as('interior').box(0x3c4244,.6,.745,0,3.2,.03,.9)
  // The rear bulkhead is one rib of the body.
  p.add(skin([Array.from({length:19},():V3=>[-1.88,1.5,0]),Array.from({length:19},(_,k)=>hull.at(-1.88,k*20,-.03))]),0x6f7774)
  p.soft(0x23282a,2.52,1.28,0,.34,.42,.95,.08,.18).box(0x23282a,2.36,.95,0,.4,.5,.22)
  // Dials with pale faces, lit after dark.
  for(const [z,y,r] of [[-.36,1.37,.052],[-.23,1.37,.052],[-.36,1.24,.052],[-.23,1.24,.052],[-.06,1.37,.04],[.05,1.37,.04],[-.06,1.26,.04],[.05,1.26,.04],[.24,1.37,.052],[.37,1.37,.052],[.24,1.24,.052],[.37,1.24,.052]]){
    p.as('dial').add(new T.CircleGeometry(r,10).rotateY(-Math.PI/2).rotateZ(.18).translate(2.345-(y-1.28)*.18,y,z),0xb9c0b4)
    p.as('plastic').add(new T.CircleGeometry(r*.78,10).rotateY(-Math.PI/2).rotateZ(.18).translate(2.341-(y-1.28)*.18,y,z),0x14181a)
  }
  for(const s of [-1,1]){
    p.as('vinyl').soft(0x5a3a2b,1.42,.98,.36*s,.44,.12,.42,.05).soft(0x5a3a2b,1.19,1.3,.36*s,.11,.6,.42,.05,.14)
    p.soft(0x4b2f23,1.13,1.68,.36*s,.09,.17,.24,.04,.14).as('steel').box(0x565d60,1.42,.83,.36*s,.36,.18,.34)
    // Cyclic stick.
    p.rod(0x2b2f31,[1.86,.75,.36*s],[1.79,1.16,.36*s],.014,6).as('rubber').rod(0x151718,[1.79,1.16,.36*s],[1.77,1.29,.36*s],.022,6)
  }
  p.as('vinyl').soft(0x59615f,-1.28,1,0,.46,.13,1.12,.05).soft(0x59615f,-1.56,1.34,0,.12,.62,1.16,.05,.1)
  p.soft(0x59615f,.35,1,0,.44,.13,1,.05).soft(0x59615f,.62,1.32,0,.1,.56,1,.05,-.06)
  p.as('steel').box(0x565d60,-1.2,.9,0,.3,.1,.8).box(0x565d60,.35,.84,0,.32,.2,.86)
}

function engines(p:Parts){
  for(const s of [-1,1]){
    // Intake lip, dust screen and the spinner inside.
    p.as('steel').turn(metal,1.95,2.6,.31*s,'x',[[.262,0],[.262,.28],[.246,.335],[.226,.345],[.206,.32],[.2,.1]],22)
    p.as('soot').turn(0x1a1d1f,2.08,2.6,.31*s,'x',[[.2,0],[0,.01]],18)
    p.as('alloy').turn(0x5e6568,2.08,2.6,.31*s,'x',[[.085,0],[.08,.12],[.045,.2],[0,.22]],12)
    for(let k=0;k<7;k++)p.add(new T.BoxGeometry(.012,.19,.035).translate(0,.1,0).rotateX(k*2*Math.PI/7).translate(2.16,2.6,.31*s),0x51585b)
    // Exhaust stub: heat-tinted pipe with a sooty bore.
    const yaw=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.14*s,-2.2*s,0)).setPosition(-.92,2.7,.44*s)
    const pipe=(profile:[number,number][],color:number)=>p.add(new T.LatheGeometry(profile.map(([r,d])=>new T.Vector2(r,d)),18).rotateZ(-Math.PI/2).applyMatrix4(yaw),color)
    p.as('pipe');pipe([[.2,0],[.185,.12],[.172,.3],[.176,.6],[.186,.62],[.178,.63]],0x75685a)
    p.as('soot');pipe([[.176,.62],[.16,.4],[0,.34]],0x0b0a09)
    p.as('steel');pipe([[.21,.1],[.215,.12],[.21,.15]],0x8b8f90)
    // Cooling louvres on the cowling.
    p.as('plastic')
    for(let k=0;k<5;k++)p.box(0x15293a,-.1-k*.11,2.78,.615*s,.055,.15,.02,-.1*s)
  }
  p.as('skin').turn(blue,-.03,2.9,0,'y',[[.46,0],[.38,.12],[.25,.3],[.2,.42]],20)
  // Oil cooler scoop on the roof between the intakes.
  p.soft(blue,.95,3.06,0,.8,.22,.36,.09,-.08).as('soot').box(0x0d0f10,1.35,3.05,0,.012,.12,.24)
}

function tyre(p:Parts,x:number,z:number,r:number,w:number){
  const h=w/2
  p.as('rubber').turn(0x1c1d1e,x,r,z,'z',[[r*.58,-h*.72],[r*.8,-h],[r*.93,-h*.82],[r,-h*.42],[r,h*.42],[r*.93,h*.82],[r*.8,h],[r*.58,h*.72]],r>.25?26:20)
  // Circumferential grooves read as dark rings on the tread.
  p.as('soot')
  if(r>.25)for(const d of [-.24,0,.24])p.ring(0x0c0d0d,x,r,z+d*w,'z',r-.001,.0045,26,3)
  p.as('alloy')
  for(const s of [-1,1])p.turn(0xb4b9b7,x,r,z,'z',[[r*.6,h*.74*s],[r*.54,h*.62*s],[r*.44,h*.4*s],[r*.24,h*.52*s],[r*.2,h*.95*s],[0,h*s]],r>.25?16:12)
}
function gear(p:Parts){
  // Nose leg: twin wheels on a trailing fork, an oleo and its scissors.
  tyre(p,2.42,.13,.2,.13);tyre(p,2.42,-.13,.2,.13)
  p.as('steel').rod(metal,[2.42,.2,-.2],[2.42,.2,.2],.026,8).as('paint').rod(0x9aa3a5,[2.34,.52,0],[2.31,1,0],.062,12).as('chrome').rod(0xd6dadb,[2.39,.3,0],[2.34,.54,0],.04,10)
  p.as('steel').rod(metal,[2.42,.2,0],[2.38,.36,0],.05,8).rod(metal,[2.27,.58,0],[2.21,.42,0],.018,5).rod(metal,[2.21,.42,0],[2.36,.32,0],.018,5)
  p.as('paint').rod(0x9aa3a5,[2.32,.62,0],[1.85,.72,0],.028,8)
  for(const s of [-1,1]){
    tyre(p,-.55,1.5*s,.3,.2)
    // Main leg with a polished piston, two drag braces and the brake line.
    p.as('steel').rod(metal,[-.55,.3,1.5*s],[-.55,.3,1.34*s],.045,10).turn(0x54595b,-.55,.3,1.4*s-.015,'z',[[0,-.01],[.15,-.01],[.15,.04],[0,.04]],16)
    p.as('chrome').rod(0xd6dadb,[-.55,.32,1.37*s],[-.535,.78,1.2*s],.036,10)
    p.as('paint').rod(0x9aa3a5,[-.535,.74,1.215*s],[-.5,1.42,.87*s],.058,12)
    p.as('steel').turn(metal,-.535,.74,1.215*s,'y',[[.066,-.03],[.07,0],[.066,.05]],12)
    p.as('paint').rod(0x9aa3a5,[-.55,.32,1.35*s],[.25,.86,.6*s],.036,9).rod(0x9aa3a5,[-.55,.32,1.35*s],[-1.2,.9,.58*s],.036,9)
    p.as('rubber').tube(0x111213,[[-.5,.34,1.33*s],[-.44,.6,1.27*s],[-.47,1.1,1.08*s]],.009,5,8)
    // Strut roots in shallow fairings.
    p.as('skin').ball(white,-.5,1.43,.865*s,.2,.17,.1,10,7).ball(blue,.27,.86,.6*s,.2,.14,.12,8,6).ball(blue,-1.2,.9,.58*s,.2,.14,.12,8,6)
  }
}

function foil(p:Parts,color:number,stations:readonly (readonly [span:number,x:number,y:number,chord:number,thick:number])[],vertical:boolean){
  // A symmetric section: rounded leading edge, thin trailing edge.
  const shape:[number,number][]=[[.5,0],[.46,.3],[.32,.48],[.1,.5],[-.2,.3],[-.5,.02],[-.2,-.3],[.1,-.5],[.32,-.48],[.46,-.3],[.5,0]]
  p.add(skin(stations.map(([s,x,y,c,t])=>shape.map(([u,v]):V3=>vertical?[x+u*c,s,v*t+y]:[x+u*c,y+v*t,s])),(stations[1][0]>stations[0][0])===vertical),color)
  const [s,x,y,c,t]=stations[stations.length-1]
  p.add(skin([shape.slice(0,6),[...shape.slice(5)].reverse()].map(half=>half.map(([u,v]):V3=>vertical?[x+u*c,s,v*t+y]:[x+u*c,y+v*t,s]))),color)
}
function tailUnit(p:Parts){
  p.as('skin')
  // Swept fin with a yellow band, then the stabiliser with tip caps.
  foil(p,blue,[[2.2,-8,0,1.12,.15],[2.7,-8.12,0,.98,.13],[3.18,-8.24,0,.84,.11]],true)
  foil(p,yellow,[[3.18,-8.24,0,.84,.111],[3.3,-8.27,0,.81,.106]],true)
  foil(p,blue,[[3.3,-8.27,0,.81,.105],[3.58,-8.34,0,.72,.09],[3.63,-8.35,0,.6,.03]],true)
  for(const s of [-1,1]){
    foil(p,white,[[.08*s,-6.7,2.2,.66,.075],[.86*s,-6.72,2.2,.58,.06]],false)
    foil(p,yellow,[[.86*s,-6.72,2.2,.58,.061],[1.06*s,-6.725,2.2,.56,.05],[1.09*s,-6.725,2.2,.46,.015]],false)
  }
  // Rudder hinge line and a lamp fairing.
  p.as('soot').rod(0x101214,[-8.28,2.32,.068],[-8.5,3.5,.04],.005,4).rod(0x101214,[-8.28,2.32,-.068],[-8.5,3.5,-.04],.005,4)
  p.as('steel').rod(metal,[-7.55,2.02,0],[-8.28,1.5,0],.03,8,.022).rod(metal,[-7.95,2.1,0],[-8.02,1.7,0],.018,6).as('rubber').ball(0x161717,-8.3,1.49,0,.13,.06,.07,8,6)
  p.as('alloy').turn(metal,-8.38,3.38,0,'z',[[0,-.13],[.08,-.12],[.125,-.03],[.125,.12],[.085,.2],[.07,.34],[0,.34]],14)
}

function mainRotor(){
  const p=new Parts()
  // Mast, swashplate, three-arm hub and its cap.
  p.as('steel').turn(metal,0,0,0,'y',[[.08,-.5],[.08,-.02]],14).turn(0x6d7478,0,0,0,'y',[[.1,-.36],[.24,-.35],[.25,-.31],[.24,-.27],[.1,-.26]],20)
  p.as('alloy').turn(0x4b5256,0,0,0,'y',[[.1,-.09],[.2,-.08],[.215,-.02],[.2,.05],[.13,.09],[.09,.15],[0,.165]],20)
  const tip=rotorRadius
  for(let i=0;i<3;i++){
    const b=new Parts()
    // Grip with its bolts, drag damper and the pitch link to the swashplate.
    b.as('alloy').rod(0x676f73,[.14,0,0],[.5,.01,0],.075,12,.062).soft(0x5a6266,.42,.01,0,.13,.15,.2,.03)
    b.as('steel').rod(metal,[.42,-.1,.05],[.42,.11,.05],.02,8).rod(metal,[.42,-.1,-.05],[.42,.11,-.05],.02,8)
    b.rod(metal,[.12,.05,.17],[.5,.03,.13],.026,8).rod(metal,[.52,0,-.14],[.21,-.31,-.08],.013,6).soft(metal,.52,0,-.08,.05,.05,.16,.015,0,1)
    b.box(metal,.76,.018,0,.46,.055,.12)
    b.as('paint')
    const station=(x:number,chord:number,thick:number,twist:number):V3[]=>{
      const c=Math.cos(twist),s=Math.sin(twist)
      return ([[.27,0],[.23,.32],[.1,.5],[-.1,.42],[-.4,.14],[-.73,0],[-.4,-.12],[-.1,-.3],[.1,-.36],[.23,-.24],[.27,0]] as [number,number][]).map(([u,v]):V3=>[x,.02+v*thick*c+u*chord*s,-(u*chord*c-v*thick*s)])
    }
    const blade=(from:number,to:number,n:number,color:number)=>b.add(skin(Array.from({length:n+1},(_,k)=>{
      const x=from+(to-from)*k/n,root=T.MathUtils.smoothstep(x,.86,1.35)
      return station(x,.16+.24*root,.055-.008*root,.11-.014*x)
    })),color)
    blade(.86,1.35,3,0x33383b);blade(1.35,tip-.34,9,0x2f3437);blade(tip-.34,tip,1,yellow)
    b.add(skin([station(tip,.4,.047,.01),station(tip,.4,.004,.01)]),yellow)
    // A trailing-edge tab two thirds out.
    b.box(0x23272a,4.9,.018,.33,.9,.006,.09)
    // A little droop towards the tip reads as weight when parked.
    const g=b.merge(),pos=g.attributes.position
    for(let k=0;k<pos.count;k++)pos.setY(k,pos.getY(k)-.0045*Math.max(0,pos.getX(k)-1)**2)
    p.list(g.rotateY(i*2*Math.PI/3))
  }
  return p.merge()
}
function tailRotor(){
  const p=new Parts()
  p.as('steel').turn(metal,0,0,0,'z',[[0,-.09],[.07,-.08],[.085,0],[.07,.07],[0,.1]],12)
  for(const s of [-1,1]){
    p.as('steel').rod(metal,[0,.05*s,0],[0,.24*s,0],.032,8).rod(metal,[.07,.02*s,.07],[.06,.2*s,.02],.009,5)
    p.as('paint')
    foil(p,0x33383b,[[.2*s,0,0,.1,.04],[.34*s,0,0,.2,.036],[1.16*s,0,0,.2,.026]],true)
    foil(p,yellow,[[1.16*s,0,0,.2,.0265],[1.32*s,0,0,.2,.022],[1.35*s,0,0,.16,.008]],true)
  }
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

// Shown while somebody flies: overalls, headset and a cap of dark hair.
function pilot(){
  const p=new Parts()
  rider(p,1.44,1.04,-.36,0x44566a,0x2c241d,0x3a4857)
  p.as('plastic').ring(0x17191a,1.43,1.87,-.36,'x',.118,.012,16,6)
  for(const s of [-1,1])p.soft(0x17191a,1.45,1.83,-.36+s*.095,.08,.1,.045,.02,0,1)
  return p.merge()
}

// Shapes built ahead in idle slices and shared by every helicopter.
type Shapes={solid:T.BufferGeometry;glass:T.BufferGeometry;crew:T.BufferGeometry;main:T.BufferGeometry;tail:T.BufferGeometry}
let ready:Shapes|undefined
function *shapes():Generator<void,Shapes>{
  const body=yield* fuselage()
  yield
  const crew=pilot()
  yield
  const main=mainRotor()
  yield
  return {...body,crew,main,tail:tailRotor()}
}
export function *prepareHelicopter():Generator<void>{ready??=yield* shapes()}

// The helicopter of a VIP player: crimson of the Cossack banners, a gold line
// and a graphite belly. An invented livery. The shape, the material and the
// draws are the same, only the colours of the skin differ.
const vipPaint=new Map([[white,0x8a1430],[blue,0x1b1d21],[yellow,0xe2a92c]].map(([from,to])=>[new T.Color(from).getHex(),new T.Color(to)]))
let crimson:T.BufferGeometry|undefined
function vipLivery(solid:T.BufferGeometry){
  if(crimson)return crimson
  const g=new T.BufferGeometry().setIndex(solid.index),color=solid.attributes.color.clone(),tone=new T.Color()
  for(const [name,a] of Object.entries(solid.attributes))g.setAttribute(name,a)
  for(let i=0;i<color.count;i++){
    const to=vipPaint.get(tone.fromBufferAttribute(color,i).getHex())
    if(to)color.setXYZ(i,to.r,to.g,to.b)
  }
  return crimson=g.setAttribute('color',color)
}

export function helicopterModel(){
  const group=new T.Group(),paint=craftFinish('air'),{solid,glass,crew:seated,main,tail:tailBlades}=ready??=finish(shapes())
  group.name='helicopter'
  const shell=new T.Mesh(solid,paint)
  const glazing=new T.Mesh(glass,craftGlass()),crew=new T.Mesh(seated,paint)
  const guests=passengers('heli',paint)
  crew.visible=false;glazing.renderOrder=2
  const blades=new T.Mesh(main,paint),tail=new T.Mesh(tailBlades,paint)
  blades.position.set(0,rotorHeight-.14,0);tail.position.set(-8.38,3.38,.4)
  const swept=disc(rotorRadius),small=disc(1.36)
  swept.rotation.x=-Math.PI/2;swept.position.set(0,rotorHeight-.1,0);small.position.copy(tail.position)
  swept.renderOrder=small.renderOrder=3
  for(const m of [shell,crew,blades,tail])m.castShadow=m.receiveShadow=true
  // Red left, green right, white tail and a flashing red beacon.
  const lamps=navLamps(4),pose=new T.Matrix4(),tone=new T.Color()
  const spots:[V3,number,number,number,number][]=[[[1.4,1.2,-.95],.34,1,.08,.05],[[1.4,1.2,.95],.34,.06,1,.2],[[-8.8,2.6,0],.3,1,1,.9],[[-2.6,.98,0],.6,1,.05,.04]]
  spots.forEach(([p,size,r,g,b],i)=>{
    lamps.setMatrixAt(i,pose.makeScale(size,size,size).setPosition(...p))
    lamps.setColorAt(i,tone.setRGB(r,g,b))
  })
  group.add(shell,crew,glazing,blades,tail,swept,small,lamps,guests.group)
  let angle=0
  return {
    group,crew,passengers:guests,
    vip(on:boolean){shell.geometry=on?vipLivery(solid):solid},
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
