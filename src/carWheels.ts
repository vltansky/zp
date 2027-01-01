import * as T from 'three'
import {Fittings,fittingMaterial,type FinishName} from './carFittings.ts'

export type WheelStyle='classic'|'dome'|'samara'|'tavria'|'zaz'|'zaz965'|'lanos'|'aveo'|'bmwm5'|'audirs6'|'van'|'coach'
type Spec={radius:number;width:number;rim:number;disc:FinishName;holes:number;hole:[number,number];ring:number;dish:number;nuts:number;nutRing:number}
const specs:Record<WheelStyle,Spec>={
  classic:{radius:.3,width:.172,rim:.18,disc:'silver',holes:12,hole:[.0135,.019],ring:.127,dish:.022,nuts:4,nutRing:.052},
  dome:{radius:.29,width:.165,rim:.18,disc:'silver',holes:12,hole:[.012,.017],ring:.138,dish:.02,nuts:0,nutRing:0},
  samara:{radius:.28,width:.17,rim:.178,disc:'silver',holes:8,hole:[.021,.014],ring:.124,dish:.024,nuts:4,nutRing:.05},
  tavria:{radius:.265,width:.155,rim:.17,disc:'silver',holes:0,hole:[0,0],ring:0,dish:.02,nuts:0,nutRing:0},
  zaz:{radius:.287,width:.168,rim:.17,disc:'silver',holes:8,hole:[.013,.018],ring:.128,dish:.02,nuts:0,nutRing:0},
  zaz965:{radius:.29,width:.135,rim:.181,disc:'ivory',holes:0,hole:[0,0],ring:0,dish:.02,nuts:5,nutRing:.135},
  lanos:{radius:.288,width:.17,rim:.17,disc:'silver',holes:14,hole:[.0125,.0175],ring:.131,dish:.022,nuts:4,nutRing:.05},
  aveo:{radius:.289,width:.185,rim:.183,disc:'alloy',holes:0,hole:[0,0],ring:0,dish:.02,nuts:0,nutRing:0},
  bmwm5:{radius:.326,width:.255,rim:.232,disc:'alloy',holes:0,hole:[0,0],ring:0,dish:.02,nuts:5,nutRing:.06},
  audirs6:{radius:.345,width:.255,rim:.262,disc:'alloy',holes:54,hole:[.0034,.0034],ring:.142,dish:.02,nuts:5,nutRing:.056},
  van:{radius:.355,width:.215,rim:.205,disc:'silver',holes:10,hole:[.017,.022],ring:.145,dish:.036,nuts:6,nutRing:.084},
  coach:{radius:.43,width:.255,rim:.232,disc:'silver',holes:10,hole:[.022,.028],ring:.168,dish:-.03,nuts:10,nutRing:.108}
}

const cache=new Map<string,T.BufferGeometry>()
// The axle is X and the outer face looks along +X. One buffer serves every
// corner of every car with the same tyre.
export function wheelGeometry(style:WheelStyle,radius=specs[style].radius,width=specs[style].width){
  const key=style+':'+radius.toFixed(3)+':'+width.toFixed(3)
  let g=cache.get(key)
  if(!g)cache.set(key,g=build(style,radius,width))
  return g
}

function build(style:WheelStyle,R:number,W:number){
  const s=specs[style],k=R/s.radius,rim=s.rim*k,h=W/2
  const parts=new Fittings(),id=new T.Matrix4()
  // Work with depth along Z, then turn the finished wheel onto its axle.
  const wall=R-rim
  parts.turn('tyre',[
    [rim-.004,h*.70],[rim+wall*.07,h*.84],[rim+wall*.2,h*.955],[rim+wall*.24,h*.985],[rim+wall*.29,h*.97],
    [rim+wall*.48,h],[rim+wall*.66,h*.975],[rim+wall*.69,h*.99],[rim+wall*.72,h*.965],
    [R-.024*k,h*.9],[R-.0145*k,h*.82],[R-.0068*k,h*.73],[R-.0015*k,h*.62]
  ].reverse() as [number,number][],id,48)
  parts.turn('tyre',[[rim-.004,-h*.7],[rim+wall*.3,-h*.96],[rim+wall*.6,-h],[R-.024*k,-h*.9],[R-.0145*k,-h*.82],[R-.0068*k,-h*.73],[R-.0015*k,-h*.62]],id,32)
  // Four circumferential grooves with black floors.
  const tread:[number,number][]=[[R-.0015*k,-h*.62]]
  for(const c of [-.45,-.15,.15,.45])tread.push([R,h*(c-.045)],[R-.007*k,h*(c-.04)],[R-.007*k,h*(c+.04)],[R,h*(c+.045)])
  tread.push([R-.0015*k,h*.62])
  parts.turn('tread',tread,id,48)
  // Shoulder blocks break the outline of the tyre at close range. They lie
  // on the rounded shoulder: a square one digs into the road on a cross slope.
  const lean=Math.atan2(.0077*k,h*.09)
  for(let i=0;i<48;i++){
    const a=(i+.5)*Math.PI/24
    parts.add(new T.BoxGeometry(.0035,.02*k,h*.16).rotateY(-lean).translate(R-.0098*k,0,h*.775).rotateZ(a),'tread')
  }
  const face=h*.62
  parts.turn(s.disc,[[rim*.93,face-.055],[rim*.945,face-.012],[rim*.965,face+.012],[rim*1.0,face+.021],[rim*1.035,face+.02],[rim*1.045,face+.008],[rim*1.02,face-.004]].reverse() as [number,number][],id,48)
  if(style==='tavria')threeBolt(parts,k,rim,face)
  else if(style==='zaz965')wideBolts(parts,s,k,rim,face)
  else if(style==='aveo')spokedCover(parts,k,rim,face)
  else if(style==='bmwm5')twinSpokes(parts,s,k,face,slim)
  else if(style==='audirs6')twinSpokes(parts,s,k,face,broad)
  else drilled(parts,s,style,k,rim,face)
  // Valve and crimped balance weight sit inside the rolled rim. They
  // share its buffer and follow the wheel through steering and spin.
  const valve=rim*.919
  parts.add(new T.CylinderGeometry(.004*k,.006*k,.042*k,8).rotateX(1.25).translate(0,valve,face+.001*k),'rubber')
  parts.add(new T.CylinderGeometry(.005*k,.005*k,.01*k,8).rotateX(1.25).translate(0,valve+.007*k,face+.024*k),'plastic')
  parts.add(new T.BoxGeometry(.034*k,.009*k,.007*k).translate(0,rim,face+.022*k).rotateZ(2.22),'alloy')
  // Close the back, or daylight shows through the wheel from the kerb side.
  parts.turn('void',[[0,-h*.5],[rim,-h*.68]],id,24)
  parts.turn('steel',[[rim*.98,-h*.66],[rim*.98,face-.03]],id,32)
  const middle=style==='tavria'?face-.023:face-.034+s.dish*.55
  const turn=(look:FinishName,p:[number,number][])=>parts.turn(look,p.map(([r,d])=>[r*k,d*k+middle] as const).reverse(),id,36)
  if(style==='dome'||style==='zaz')
    turn('chrome',[[0,.034],[.03,.033],[.055,.028],[.076,.017],[.088,.006],[.094,.004],[.099,.001],[.1,-.012]])
  else if(style==='zaz965')turn('chrome',[[0,.043],[.016,.0425],[.030,.039],[.060,.028],[.088,.016],[.101,.010],[.107,.004],[.108,-.012]])
  else if(style==='classic')turn('chrome',[[0,.024],[.018,.023],[.027,.018],[.031,.008],[.032,-.004]])
  else if(style==='samara')turn('plastic',[[0,.02],[.026,.019],[.033,.014],[.036,-.004]])
  else if(style==='lanos')turn('plastic',[[0,.022],[.021,.021],[.028,.016],[.0305,-.004]])
  else if(style==='aveo')turn('silver',[[0,.0235],[.020,.0225],[.0265,.019],[.029,.008]])
  else if(style==='bmwm5'||style==='audirs6')turn('alloy',[[0,.012],[.026,.0115],[.033,.009],[.0355,.003],[.036,-.012]])
  else if(style==='tavria')turn('plastic',[[0,.022],[.021,.021],[.027,.016],[.029,-.004]])
  else if(style==='van')turn('steel',[[0,.04],[.03,.039],[.041,.033],[.046,.02],[.05,-.004]])
  else turn('silver',[[0,.085],[.035,.084],[.05,.078],[.057,.062],[.06,.02],[.07,.006],[.074,-.004]])
  const g=parts.geometry().rotateY(Math.PI/2)
  // Negative lens codes identify a hub-centred wheel and its radius.
  // Its shadow must stay under the arch as the mesh turns.
  const finish=g.attributes.finish
  for(let i=0;i<finish.count;i++)finish.setW(i,-R)
  g.computeBoundingBox();g.computeBoundingSphere()
  return g
}

// A pressed disc with a ring of round holes and, on most cars, bare nuts.
function drilled(parts:Fittings,s:Spec,style:WheelStyle,k:number,rim:number,face:number){
  const id=new T.Matrix4()
  const depth=(r:number)=>{
    const t=r/(rim*.94),hub=T.MathUtils.smoothstep(t,.34,.52),edge=T.MathUtils.smoothstep(t,.8,1)
    return face-.034+s.dish*(1-hub)*.55+.013*k*Math.exp(-(((t-.6)/.13)**2))-.02*edge
  }
  const disc:[number,number][]=[]
  for(let i=0;i<=17;i++){const r=rim*.94*i/17;disc.push([r,depth(r)])}
  parts.turn(s.disc,disc.reverse(),id,48)
  const ring=s.ring*k
  for(let i=0;i<s.holes;i++){
    const a=i*2*Math.PI/s.holes,x=Math.cos(a)*ring,y=Math.sin(a)*ring
    const slope=Math.atan2(depth(ring+.004)-depth(ring-.004),.008)
    const place=(g:T.BufferGeometry,lift:number)=>g.scale(s.hole[0]*k,s.hole[1]*k,1).rotateY(-slope).rotateZ(a).translate(x,y,depth(ring)+lift)
    parts.add(place(new T.CircleGeometry(1,14),.0016),'void')
    parts.add(place(new T.RingGeometry(1,1.17,14),.0012),'steel')
  }
  for(let i=0;i<s.nuts;i++){
    const a=(i+.5)*2*Math.PI/s.nuts,r=s.nutRing*k,n=style==='coach'||style==='van'?.0125:.0095
    parts.add(new T.CylinderGeometry(n*.86,n,.016,6).rotateX(Math.PI/2).translate(Math.cos(a)*r,Math.sin(a)*r,depth(r)+.007),'steel')
  }
}

// A silver plastic cover with seven broad spokes over a dark steel wheel.
function spokedCover(parts:Fittings,k:number,rim:number,face:number){
  const id=new T.Matrix4(),R=rim/k*.975,spokes=7
  parts.turn('void',[[0,face-.040*k],[rim*.96,face-.030*k]].reverse() as [number,number][],id,36)
  parts.turn('silver',[[.150,-.014],[.153,-.001],[.160,.006],[.170,.009],[R,.012]].map(([r,d])=>[r*k,face+d*k] as const).reverse(),id,56)
  parts.turn('silver',[[0,.002],[.036,.001],[.046,-.004],[.050,-.016]].map(([r,d])=>[r*k,face+d*k] as const).reverse(),id,42)
  // Half width of a spoke and its height at each radius, then the profile across.
  const along=[[.034,.0170,.001],[.060,.0200,.0035],[.090,.0235,.0060],[.120,.0285,.0070],[.142,.0370,.0065],[.157,.0480,.0055]]
  const across=[[-1,-.016],[-.96,-.003],[-.80,0],[-.22,0],[0,-.0022],[.22,0],[.80,0],[.96,-.003],[1,-.016]]
  const at:number[]=[],index:number[]=[],n=across.length
  for(let s=0;s<spokes;s++){
    const turn=Math.PI/2+s*2*Math.PI/spokes,start=at.length/3
    along.forEach(([r,half,lift],i)=>across.forEach(([t,drop],j)=>{
      const a=turn+t*half/r
      at.push(Math.cos(a)*r*k,Math.sin(a)*r*k,face+(lift+drop)*k)
      const q=start+i*n+j
      if(i&&j)index.push(q-n-1,q-1,q,q-n-1,q,q-n)
    }))
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.computeVertexNormals()
  parts.add(g,'silver')
}

// Radius, sideways offset, half width and height of one spoke, then the
// profile across it.
type Spokes={pairs:number;along:number[][];across:number[][]}
const slim:Spokes={
  pairs:10,
  along:[[.066,.0068,.0066,-.0125],[.080,.0078,.0064,-.0105],[.098,.0108,.0058,-.0088],[.130,.0168,.0055,-.0072],[.162,.0226,.0056,-.0062],[.186,.0266,.0062,-.0062],[.198,.0286,.0080,-.0068],[.2065,.0300,.0122,-.0080]],
  across:[[-1,-.026],[-.97,-.0060],[-.72,-.0014],[0,0],[.72,-.0014],[.97,-.0060],[1,-.026]]
}
// Five pairs of broad flat blades with a slot down the middle of each pair.
const broad:Spokes={
  pairs:5,
  along:[[.060,.0165,.0145,-.0115],[.078,.0178,.0148,-.0095],[.100,.0200,.0155,-.0078],[.135,.0240,.0170,-.0062],[.170,.0286,.0188,-.0052],[.200,.0328,.0206,-.0050],[.220,.0358,.0226,-.0054],[.2345,.0385,.0262,-.0068]],
  across:[[-1,-.032],[-.97,-.0075],[-.86,-.0008],[0,0],[.86,-.0008],[.97,-.0075],[1,-.032]]
}

// A forged wheel of spoke pairs: each pair parts from one root at the hub
// and meets the rim almost evenly. The brake disc shows between them.
function twinSpokes(parts:Fittings,s:Spec,k:number,face:number,{pairs,along,across}:Spokes){
  // The turned parts are drawn for the smaller rim and grow with it.
  const id=new T.Matrix4(),wide=s.rim/.232
  const turn=(look:FinishName,p:[number,number][],n=64)=>parts.turn(look,p.map(([r,d])=>[r*wide*k,face+d*k] as const).reverse(),id,n)
  turn('void',[[.160,-.088],[.226,-.088]])
  turn('steel',[[.072,-.066],[.162,-.066],[.1635,-.070],[.1635,-.088]])
  turn('steel',[[0,-.050],[.066,-.050],[.072,-.054],[.072,-.066]],40)
  turn('alloy',[[.2035,-.034],[.2040,-.014],[.2060,-.0085],[.2100,-.0070],[.2150,-.0090],[.2185,-.0140]])
  turn('alloy',[[0,-.0105],[.046,-.0105],[.0505,-.0085],[.070,-.0085],[.0765,-.0105],[.0790,-.0165],[.0795,-.036]],50)
  // Caliper behind the spokes, over the trailing edge of the disc.
  const block=[new T.BoxGeometry(.058,.150,.030).translate(.128*wide,0,-.058)]
  for(const g of block)parts.add(g.scale(k,k,k).translate(0,0,face),'silver')
  // Holes drilled through the brake disc, in short slanted rows.
  for(let i=0;i<s.holes;i++){
    const a=i*2*Math.PI/s.holes,r=s.ring+(i%3-1)*.019
    parts.add(new T.CircleGeometry(s.hole[0]*k,8).translate(Math.cos(a)*r*k,Math.sin(a)*r*k,face-.0652*k),'void')
  }
  const at:number[]=[],index:number[]=[],n=across.length
  for(let p=0;p<pairs;p++)for(const side of [-1,1]){
    const a=Math.PI/2+p*2*Math.PI/pairs,c=Math.cos(a),d=Math.sin(a),start=at.length/3
    along.forEach(([r,aside,half,lift],i)=>across.forEach(([t,drop],j)=>{
      const o=side*aside+t*half,q=start+i*n+j,out=Math.sqrt(r*r-o*o)
      at.push((c*out-d*o)*k,(d*out+c*o)*k,face+(lift+drop)*k)
      if(i&&j)index.push(q-n-1,q-1,q,q-n-1,q,q-n)
    }))
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.computeVertexNormals()
  parts.add(g,'alloy')
  for(let i=0;i<s.nuts;i++){
    const a=Math.PI/2+i*2*Math.PI/s.nuts,x=Math.cos(a)*s.nutRing*k,y=Math.sin(a)*s.nutRing*k
    parts.add(new T.CylinderGeometry(.0105*k,.0105*k,.004*k,20).rotateX(Math.PI/2).translate(x,y,face-.0085*k),'void')
    parts.add(new T.CylinderGeometry(.0078*k,.0082*k,.009*k,6).rotateX(Math.PI/2).translate(x,y,face-.0075*k),'steel')
  }
}

// Five bolts far out on the drum and a wide cone of a hub cap between them.
function wideBolts(parts:Fittings,s:Spec,k:number,rim:number,face:number){
  const id=new T.Matrix4()
  parts.turn(s.disc,[[.09,-.030],[.112,-.030],[.120,-.027],[.128,-.0245],[.144,-.0245],[.150,-.027],[.157,-.036],[.164,-.044],[rim/k*.94,-.046]].map(([r,d])=>[r*k,face+d*k] as const).reverse(),id,48)
  for(let i=0;i<s.nuts;i++){
    const a=Math.PI/2+i*2*Math.PI/s.nuts,x=Math.cos(a)*s.nutRing*k,y=Math.sin(a)*s.nutRing*k
    parts.add(new T.CylinderGeometry(.0085,.0095,.012,6).rotateX(Math.PI/2).translate(x,y,face-.0195),'steel')
  }
}

// The Tavria hangs its wheel on three bolts far from the axle. The pressing
// reaches out to them as ears, and a six-pointed star stiffens the middle.
function threeBolt(parts:Fittings,k:number,rim:number,face:number){
  const step=T.MathUtils.smoothstep,spokes=60,rings=[.024,.036,.047,.058,.079,.090,.100,.113,.122,.130,.138,.148,.161]
  const depth=(r:number,a:number)=>{
    const ear=Math.max(0,Math.cos(3*(a-Math.PI/2)))**3,shoulder=.122+.017*ear
    const star=step(r,.036,.050)*(1-step(r,.086+.010*Math.abs(Math.cos(3*a)),.100+.006*Math.abs(Math.cos(3*a))))
    const fold=Math.abs(Math.sin(3*a))
    return face-.023+.012*star*(1-.8*Math.max(0,1-fold*3.2))-.021*step(r,shoulder,shoulder+.012)+.014*step(r,.150,.161)
  }
  const at:number[]=[],index:number[]=[]
  for(const r of rings)for(let i=0;i<spokes;i++){
    const a=i*2*Math.PI/spokes
    at.push(Math.cos(a)*r*k,Math.sin(a)*r*k,depth(r,a))
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<spokes;i++){
    const a=j*spokes+i,b=j*spokes+(i+1)%spokes,c=a+spokes,d=b+spokes
    index.push(a,c,b,b,c,d)
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.computeVertexNormals()
  parts.add(g,'silver')
  for(let i=0;i<3;i++){
    const a=Math.PI/2+i*2*Math.PI/3,r=.128*k,x=Math.cos(a)*r,y=Math.sin(a)*r
    parts.add(new T.CylinderGeometry(.0135,.015,.004,16).rotateX(Math.PI/2).translate(x,y,face-.021),'silver')
    parts.add(new T.CylinderGeometry(.0092,.0102,.013,6).rotateX(Math.PI/2).translate(x,y,face-.013),'pipe')
  }
}

// The space a source tyre fills. Exporters share one vertex buffer between
// wheels, so only the indexed vertices count.
export function tyreBox(g:T.BufferGeometry,matrix=new T.Matrix4(),box=new T.Box3()){
  const at=g.attributes.position,point=new T.Vector3()
  for(let i=0,n=g.index?.count??at.count;i<n;i++)box.expandByPoint(point.fromBufferAttribute(at,g.index?g.index.getX(i):i).applyMatrix4(matrix))
  return box
}

// Replace everything on a hub with one wheel of the same size. The car must
// stand at the origin. The pivot keeps its frame, so suspension and traffic
// go on turning it as before.
/** Other players' cars are copied from the garage, where this player may have changed the wheels. */
export function stockRims(car:T.Object3D){
  car.traverse(o=>{
    const {tyre,style}=o.userData as {tyre?:[number,number];style?:WheelStyle}
    if(o instanceof T.Mesh&&tyre&&style)o.geometry=wheelGeometry(style,...tyre)
  })
}
export function fitWheel(pivot:T.Object3D,style:WheelStyle,box:T.Box3){
  pivot.updateWorldMatrix(true,true)
  const hub=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
  const radius=Math.round(size.y*500)/1000,width=Math.round(size.x*200)/200
  const wheel=new T.Mesh(wheelGeometry(style,radius,width),fittingMaterial())
  wheel.name='Tyre and rim'
  wheel.userData.tyre=[radius,width];wheel.userData.style=style
  wheel.castShadow=wheel.receiveShadow=true
  pivot.clear()
  const place=new T.Matrix4().makeRotationY(hub.x<0?Math.PI:0).setPosition(hub)
  place.premultiply(pivot.matrixWorld.clone().invert()).decompose(wheel.position,wheel.quaternion,wheel.scale)
  pivot.add(wheel)
}
