import {glassMotion,trafficGlass} from './trafficGlass.ts'
import type {windowProbes} from './reflections.ts'
import {device} from './deviceProfile.ts'
import {boxProjection} from './boxProjection.ts'
import {lightBody} from './bounceLight.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'

// An invented, period-typical dashboard: black grained plastic, white dials,
// a cassette radio and a beige headliner. It copies no particular trim level.
// Windscreen lines were measured on each model by raycasts from the driver's
// eye; `bow` is how far the glass curves back per square metre of half width.
type Street=ReturnType<typeof windowProbes>['road']
// Lip, trim, hood radius and wheel size are art direction in fleet order.
// Keep the angled instrument card on the driver's side of the plastic.
function cluster(style:string,lip:number,trim:number,radius:number,rim:number,spokes:number){
  const dials:readonly [number,number,number,number]=style==='zaz'?[302,115,500,65]:
    style==='samara'?[440,106,196,106]:style==='tavria'?[230,117,464,83]:
    style==='nexia'?[397,103,182,84]:style==='metal'?[320,117,560,0]:[196,112,444,112]
  return {dials,style,lip,faceZ:lip+.031,trim,radius,rim,spokes}
}
export type Cockpit={
  cluster:ReturnType<typeof cluster>
  eye:readonly [number,number,number]
  // Lower and upper glass edge at the centre line: height and z.
  sill:readonly [number,number];brow:readonly [number,number]
  half:readonly [number,number];bow:number
  roof:number;side:number
  // The Nexia export already has a full interior of its own.
  fitted?:boolean
}
export const cockpits:readonly Cockpit[]=[
  {cluster:cluster('classic',-.56,0x885135,.009,.19,2),eye:[-.34,1.17,.05],sill:[1.02,-.99],brow:[1.36,-.69],half:[.66,.58],bow:.26,roof:1.445,side:.69},
  {cluster:cluster('samara',-.48,0x615d58,.017,.177,3),eye:[-.33,1.06,.13],sill:[.88,-.8],brow:[1.235,-.3],half:[.6,.52],bow:0,roof:1.262,side:.6},
  {cluster:cluster('tavria',-.52,0x605850,.026,.174,2),eye:[-.33,1.145,.13],sill:[.925,-.785],brow:[1.325,-.232],half:[.66,.52],bow:.24,roof:1.378,side:.655},
  {cluster:cluster('nexia',-.59,0x5d6165,.035,.18,4),eye:[-.33,1.08,.065],sill:[.905,-.93],brow:[1.265,-.3],half:[.64,.5],bow:.42,roof:1.262,side:.66,fitted:true},
  {cluster:cluster('zaz',-.50,0x987247,.012,.193,2),eye:[-.33,1.08,.1],sill:[.865,-.84],brow:[1.245,-.53],half:[.56,.52],bow:0,roof:1.345,side:.63},
  // Lines of the ZAZ-965 come from data/zaz965.py itself.
  {cluster:cluster('metal',-.52,0xb9bab4,.03,.196,2),eye:[-.33,1.12,.1],sill:[1.0,-.815],brow:[1.325,-.61],half:[.55,.47],bow:.24,roof:1.432,side:.60}
]
// Seen from the street. The cabin view clears the same panes.
export const paneTint=.48
const wheelTilt=-.42

const box=(w:number,h:number,d:number,x:number,y:number,z:number,r=.012,tilt=0)=>
  new RoundedBoxGeometry(w,h,d,2,Math.min(r,h/2.1,d/2.1,w/2.1)).rotateX(tilt).translate(x,y,z)

function profile(points:[number,number][],width:number){
  // z runs along the shape's x so the section reads as seen from the left.
  const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)))
  return new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false,steps:1}).rotateY(-Math.PI/2).translate(width/2,0,0)
}

// Dials, console and glovebox share one 1024 x 512 sheet.
const sheetWidth=1024,sheetHeight=512
function dial(g:CanvasRenderingContext2D,x:number,y:number,r:number,max:number,step:number,label:string){
  g.fillStyle='#0b0b0c';g.beginPath();g.arc(x,y,r,0,7);g.fill()
  g.strokeStyle='#8b8a84';g.lineWidth=3;g.beginPath();g.arc(x,y,r-2,0,7);g.stroke()
  g.fillStyle=g.strokeStyle='#e9e6da'
  g.textAlign='center';g.textBaseline='middle'
  g.font='600 '+Math.round(r*.2)+'px Arial, sans-serif'
  const ticks=max/step*2
  for(let i=0;i<=ticks;i++){
    const a=dialAngle(i/ticks),major=i%2===0
    g.lineWidth=major?4:2
    g.beginPath()
    g.moveTo(x+Math.sin(a)*r*(major?.76:.82),y-Math.cos(a)*r*(major?.76:.82));g.lineTo(x+Math.sin(a)*r*.91,y-Math.cos(a)*r*.91)
    g.stroke()
    if(major)g.fillText(String(i/2*step),x+Math.sin(a)*r*.58,y-Math.cos(a)*r*.58)
  }
  g.font=Math.round(r*.15)+'px Arial, sans-serif'
  g.fillText(label,x,y+r*.42)
}
// Needle angle clockwise from straight up for a 0..1 reading.
export const dialAngle=(part:number)=>(-.68+1.36*Math.max(0,Math.min(1,part)))*Math.PI

function sheet({dials:[speed,rSpeed,rev,rRev],style}:Cockpit['cluster']){
  const canvas=document.createElement('canvas')
  canvas.width=sheetWidth;canvas.height=sheetHeight
  const g=canvas.getContext('2d')!
  g.fillStyle='#121213';g.fillRect(0,0,sheetWidth,sheetHeight)
  // Cluster, 0..640 x 0..256.
  if(style==='metal'){g.fillStyle='#cdbf9c';g.fillRect(0,0,640,256)}
  else{g.fillStyle='#070708';g.fillRect(6,6,628,244)}
  dial(g,speed,130,rSpeed,160,20,'км/год')
  if(style==='metal'){
    // One round speedometer and two small windows, as in the 965. The figures
    // follow the needle of this game, not the original scale.
    for(const x of [104,536]){
      g.fillStyle='#17181a';g.beginPath();g.roundRect(x-62,62,124,60,10);g.fill()
      g.strokeStyle='#9d9072';g.lineWidth=4;g.stroke()
    }
    g.fillStyle='#d9d5c8';g.font='600 22px Arial, sans-serif';g.textAlign='center'
    g.fillText('0   П   1',104,98);g.fillText('МАСЛО',536,98)
    for(const [x,color] of [[74,'#2f8f45'],[104,'#b8431f'],[134,'#2c5fae']] as const){g.fillStyle=color;g.beginPath();g.arc(x,170,9,0,7);g.fill()}
  }else dial(g,rev,130,rRev,8,1,'×1000 об/хв')
  if(style!=='metal')for(const [x,color] of [[300,'#2f8f45'],[320,'#b8431f'],[340,'#2c5fae']] as const){
    g.fillStyle=color;g.globalAlpha=.55;g.beginPath();g.arc(x,style==='zaz'?15:230,6,0,7);g.fill();g.globalAlpha=1
  }
  if(style!=='metal')for(const [x,mark] of [[50,'П'],[590,'t°']] as const){
    g.fillStyle='#d9d5c8';g.font='22px Arial, sans-serif';g.textAlign='center';g.fillText(mark,x,190)
    g.strokeStyle='#d9d5c8';g.lineWidth=4;g.beginPath();g.arc(x,150,30,Math.PI*1.1,Math.PI*1.9);g.stroke()
    g.strokeStyle='#d8571f';g.lineWidth=4;g.beginPath();g.moveTo(x,152);g.lineTo(x+(x<300?14:-9),126);g.stroke()
  }
  // Console, 640..1024 x 0..512: vents, radio, heater, ashtray.
  const slab=(x:number,y:number,w:number,h:number,fill:string)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)}
  slab(640,0,384,512,'#1b1b1b')
  for(const x of [656,840]){
    slab(x,14,168,112,'#050505')
    for(let i=0;i<7;i++)slab(x+6,22+i*15,156,6,'#2c2c2c')
    slab(x+78,14,10,112,'#262626')
  }
  slab(656,146,352,120,'#0a0a0b')
  g.strokeStyle='#55534d';g.lineWidth=2;g.strokeRect(657,147,350,118)
  slab(730,162,204,38,'#000');g.strokeStyle='#4b4a46';g.strokeRect(730,162,204,38)
  slab(730,212,204,30,'#16351e')
  g.fillStyle='#8fe09a';g.font='600 22px monospace';g.textAlign='center';g.fillText('FM  STEREO',832,228)
  for(const x of [692,972]){
    g.fillStyle='#8a8880';g.beginPath();g.arc(x,206,24,0,7);g.fill()
    g.fillStyle='#1b1b1b';g.beginPath();g.arc(x,206,18,0,7);g.fill()
  }
  slab(656,286,352,86,'#111')
  for(let i=0;i<3;i++){
    slab(676,304+i*22,312,5,'#3b3a37')
    slab(720+i*83,298+i*22,22,16,'#c9c5b8')
  }
  slab(716,392,232,92,'#0e0e0e');slab(802,404,60,10,'#77756d')
  // Glovebox lid, 0..640 x 256..512.
  slab(0,256,640,256,'#1a1a1a')
  g.strokeStyle='#050505';g.lineWidth=8;g.strokeRect(14,270,612,226)
  g.strokeStyle='#34332f';g.lineWidth=2;g.strokeRect(22,278,596,210)
  slab(290,300,60,20,'#6b6a64')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
// A flat card showing one rectangle of the sheet.
function card(w:number,h:number,[u,v,s,t]:readonly number[],x:number,y:number,z:number,tilt:number){
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,(u+uv.getX(i)*s)/sheetWidth,1-(v+(1-uv.getY(i))*t)/sheetHeight)
  return g.rotateX(tilt).translate(x,y,z).toNonIndexed()
}

export type Dash=ReturnType<typeof buildDash>
export function dashParts(street:Street,c:Cockpit){
  // Reuse the street probes so the mirror never renders a second city.
  const mirror=new T.ShaderMaterial({uniforms:{...street,...trafficGlass},vertexShader:`
    varying vec3 ray,glassAt;
    void main(){
      float wing=abs(position.x)>.5?sign(position.x):0.;
      float spread=wing==0.?1.22:.84;
      ray=mat3(modelMatrix)*vec3((uv.x-.5)*spread+.32*wing,(uv.y-.5)*(wing==0.?.32:.48)-.065,1.);
      glassAt=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader:`
    uniform samplerCube streetSky,lastSky;
    uniform float streetMix,streetReady;
    uniform vec3 streetCenter,lastCenter;
    uniform mat3 streetBox,lastBox;
    ${boxProjection}
    ${glassMotion}
    varying vec3 ray,glassAt;
    void main(){
      vec3 view=vec3(.19,.24,.29)+ray.y*.55;
      if(streetReady>.5){
        // Anchor the street behind the driver as the car moves between captures.
        vec3 dir=normalize(ray);
        view=textureLod(streetSky,boxRay(glassAt,dir,streetCenter,streetBox,1.),.35).rgb;
        if(streetMix<1.)view=mix(textureLod(lastSky,boxRay(glassAt,dir,lastCenter,lastBox,1.),.35).rgb,view,streetMix);
      }
      if(glassCount>0)view=inTraffic(view,glassAt,normalize(ray),true);
      gl_FragColor=vec4(view*vec3(.8,.86,.9),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})

  // A repeating grain breaks up broad highlights without another image download.
  const grain=new Uint8Array(128*128)
  for(let i=0;i<grain.length;i++)grain[i]=182+((Math.imul(i,2654435761)>>>24)^i)%72
  const texture=new T.DataTexture(grain,128,128,T.RedFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.repeat.set(7,7)
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  const plastic=new T.MeshStandardMaterial({color:0x383632,roughness:.74,bumpMap:texture,bumpScale:.00012})
  const trim=new T.MeshStandardMaterial({color:0x4a4640,roughness:.8})
  const lining=new T.MeshStandardMaterial({color:0xb7ad98,roughness:.95,side:T.DoubleSide})
  const map=sheet(c.cluster)
  // The dials glow with the street lamps: same clock, no extra light.
  const face=new T.MeshStandardMaterial({map,roughness:.55,emissive:c.cluster.style==='classic'?0xffdd99:0xd4ffed,emissiveMap:map,emissiveIntensity:0})
  const needle=new T.MeshStandardMaterial({color:0xe2521c,roughness:.5,emissive:0xe2521c,emissiveIntensity:.25})

  const fir=new T.MeshStandardMaterial({color:0x2c5230,roughness:.9,side:T.DoubleSide})
  const accent=new T.MeshStandardMaterial({color:c.cluster.trim,roughness:.57})
  // Cream plastic of the sixties: the wheel, the pod and the knobs.
  const cream=new T.MeshStandardMaterial({color:0xd3c5a0,roughness:.42})
  const fabric=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95})
  const all=[fabric,plastic,trim,lining,face,needle,mirror,fir,accent,cream]
  for(const m of all)if(m!==mirror)lightBody(m,'cabin')
  return {fabric,cream,plastic,trim,lining,face,needle,mirror,fir,accent,
    night(power:number){face.emissiveIntensity=.32+.5*power;needle.emissiveIntensity=.12+.7*power},
    dispose(){texture.dispose();map.dispose();all.forEach(m=>m.dispose())}}
}

export function buildDash(c:Cockpit,m:ReturnType<typeof dashParts>){
  // Not a Group: garage.ts spins every Group child of a body as a wheel.
  const group=new T.Object3D(),[ex]=c.eye
  const add=(parts:T.BufferGeometry[],material:T.Material)=>{
    const flat=parts.map(g=>g.index?g.toNonIndexed():g)
    const mesh=new T.Mesh(mergeGeometries(flat),material)
    mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  // The cowl meets the glass just under its lower edge; the lip ends about
  // 45 cm nearer. Everything hangs from these two lines.
  const {lip,faceZ,radius,rim,spokes,style}=c.cluster
  const [sy,sz]=c.sill,top=sy-.062,width=c.side*2-.02
  const section:[number,number][]=[[sz-.03,sy-.03],[sz+.1,top+.012],[lip-.08,top+.004],[lip-.02,top-.012],[lip,top-.05],[lip-.05,top-.14],[lip-.03,top-.34],[lip-.2,top-.4],[sz,top-.4]]
  const cx=ex
  const accent=m.accent
  const classic=style==='classic'||style==='zaz',metal=style==='metal'
  if(metal){
    // A plain sheet of painted steel, rolled over at the top, with a cream
    // pod of instruments, a row of switches and an open shelf below.
    const face:[number,number][]=[[sz-.03,sy-.03],[sz+.1,top+.014],[lip-.12,top+.008],[lip-.08,top],[lip-.045,top-.014],[lip-.02,top-.036],[lip-.006,top-.066],[lip,top-.10],[lip-.002,top-.15],[lip-.012,top-.172],[lip-.03,top-.18],[lip-.05,top-.172],[sz,top-.15]]
    add([toCreasedNormals(profile(face,width),.6)],accent)
    add([box(width-.02,.012,.2,0,top-.33,lip-.09,.005),box(width,.30,.02,0,top-.31,sz+.02),box(width,.025,.91,0,.37,-.29)],m.plastic)
    add([box(.426,.194,.12,cx,top+.018,faceZ-.067,.040,-.3),
      ...[.02,.27].map(x=>new T.CylinderGeometry(.0085,.0065,.028,14).rotateX(Math.PI/2).translate(x,top-.10,lip+.016))],m.cream)
    add([...[-.05,.09,.16].flatMap(x=>[new T.CylinderGeometry(.0095,.0095,.005,6).rotateX(Math.PI/2).translate(x,top-.10,lip+.003),new T.CylinderGeometry(.0028,.0038,.022,8).rotateX(1.1).translate(x,top-.097,lip+.014)]),
      box(.02,.012,.02,.38,top-.155,lip+.006,.004)],m.trim)
  }else if(!c.fitted){
    add([box(width-.03,classic?.068:.024,.021,0,top-.057,lip+.003,.006),
      box(.28,.014,.02,.36,top-.113,lip,.004)],accent)
    add([profile(section,width),box(width,.025,.91,0,.37,-.29)],m.plastic)
  }
  if(!metal)add([
    // Binnacle hood over the dials and its cheeks.
    box(.423,.192,.119,cx,top+.018,faceZ-.069,radius,-.3),
    box(.417,.019,.139,cx,top+.113,faceZ-.045,.009,.10),
    ...[-1,1].map(side=>box(.017,.171,.1,cx+side*.198,top+.019,faceZ-.035,.008,-.3))],m.plastic)
  if(!c.fitted){
    add([metal?new T.CylinderGeometry(.024,.028,.20,16).rotateX(Math.PI/2+wheelTilt).translate(cx,top-.168,lip+.045):box(.11,.1,.21,cx,top-.195,lip+.057,.03,wheelTilt*.6),
      ...[-1,1].map(side=>box(.14,.014,.015,cx+side*.137,top-.144,lip+.07,.006))],m.plastic)
    add([...(metal?[]:[box(width-.02,.008,.014,0,top-.092,lip+.014,.003)]),
    // Door cards with a padded rail and a window winder on each side.
    ...[-1,1].flatMap(s=>[box(.035,.34,1.25,s*(c.side+.005),sy-.36,.1,.015),box(.06,.05,1.1,s*(c.side-.012),sy-.17,.1,.02),
      box(.02,.02,.12,s*(c.side-.04),sy-.3,-.16,.008),box(.045,.02,.02,s*(c.side-.06),sy-.3,-.1,.008)])],m.trim)
    if(!metal)add([
    card(.27,.33,[640,0,384,512],.045,top-.21,lip+.012,-.06),
    card(Math.max(.3,c.side-.24),.2,[0,256,640,256],c.side/2+.1,top-.19,lip+.012,-.06)],m.face)
  }
  add([card(.376,.15,[0,0,640,256],cx,top+.018,faceZ,-.3)],m.face)
  // Align the needle axes and raised bezels with the centres on this car's sheet.
  const [sx,sr,rx,rr]=c.cluster.dials
  const needles=[[sx,sr],[rx,rr]].map(([center,size])=>{
    const x=(center-320)*.376/640,r=size*.376/640
    if(classic)add([new T.TorusGeometry(r,.0025,8,48).rotateX(-.3).translate(cx+x,top+.017,faceZ+.004)],accent)
    const pivot=new T.Group()
    pivot.position.set(cx+x,top+.0166,faceZ+.005);pivot.rotation.order='XYZ';pivot.rotation.x=-.3
    // Cars without a second dial keep its axis for the caller.
    if(size)pivot.add(new T.Mesh(new T.BoxGeometry(.003,r*.82,.002).translate(0,r*.36,0),m.needle),new T.Mesh(new T.CylinderGeometry(.007,.007,.005,14).rotateX(Math.PI/2),m.plastic))
    group.add(pivot)
    return pivot
  })
  // Measured lens centres in body coordinates. Offset the new glass
  // slightly towards the seat to clear the model's original flat lens.
  const wings:T.BufferGeometry[]=[],cases:T.BufferGeometry[]=[]
  for(const sign of [-1,1]){
    const extra=sign>0&&(style==='metal'||style==='zaz')
    const [x,y,z,width,height,angle]=style==='classic'?[.82,1.059,-.748,.105,.081,.18]:
      style==='samara'?[.785,.934,-.536,.141,.079,.21]:
      style==='tavria'?[.819,.963,-.408,.138,.075,.16]:
      style==='nexia'?[.866,.897,-.534,.136,.082,.29]:
      style==='metal'?[.724,.985,-.637,.096,.096,.16]:[.793,.945,-.657,.101,.069,0]
    const round=style==='metal'
    if(extra){
      const shell=round?new T.CylinderGeometry(.052,.052,.032,20).rotateX(Math.PI/2):
        new RoundedBoxGeometry(width+.014,height+.014,.032,1,.006)
      cases.push(shell.rotateY(-angle).translate(x+.017*Math.sin(angle),y,z-.019),
        new T.BoxGeometry(x-c.side+.02,.015,.021).translate((x+c.side)*.5,y-.027,z-.02))
    }
    const pane=round?new T.CircleGeometry(.048,24).rotateX(-.02):new T.PlaneGeometry(width,height)
    wings.push(pane.rotateY(-sign*angle).translate(sign*x,y,z))
  }
  if(c.fitted){
    // The Nexia wheel and mirror housing are baked into the body mesh.
    add([...wings,new T.PlaneGeometry(.144,.036).rotateY(-.17).rotateZ(.027).translate(.006,1.176,-.212)],m.mirror)
    // The exported rim and centre spoke end at the old cover. Join their
    // measured cut ends and shade the now visible transmission tunnel.
    add([...cases,new T.TorusGeometry(.18,.013,12,32,1.48).rotateZ(Math.PI*1.5-.74).rotateX(-.31).translate(-.371,.828,-.483),
      box(.057,.054,.025,-.371,.675,-.431,.009,-.31),
      box(1.35,.03,.91,0,.405,-.39),box(1.28,.29,.08,0,.55,-.747,.022,-.27),
      box(.22,.16,.88,0,.485,-.39,.038)],m.plastic)
    return {group,needles}
  }
  const wheel=new T.Group()
  wheel.position.set(cx,top-.205,lip+.16);wheel.rotation.x=wheelTilt
  const turn=new T.Group();wheel.add(turn);group.add(wheel)
  if(metal){
    turn.add(new T.Mesh(mergeGeometries([new T.TorusGeometry(rim,.0105,14,64),
      ...[-1,1].map(side=>new T.CylinderGeometry(.0095,.0125,rim-.05,12).rotateZ(-side*Math.PI/2).translate(side*(rim+.05)/2,0,-.012))].map(g=>g.toNonIndexed())),m.cream))
    turn.add(new T.Mesh(mergeGeometries([new T.CylinderGeometry(.040,.046,.03,28).rotateX(Math.PI/2).translate(0,0,-.010),
      new T.TorusGeometry(.036,.004,8,32).translate(0,0,.006),
      ...[-1,1].map(side=>new T.CylinderGeometry(.0145,.0165,.024,14).rotateZ(-side*Math.PI/2).translate(side*.054,0,-.012))].map(g=>g.toNonIndexed())),accent))
    turn.add(new T.Mesh(new T.SphereGeometry(.031,24,8,0,Math.PI*2,0,Math.PI/2).scale(1,.3,1).rotateX(Math.PI/2).translate(0,0,.005),m.trim))
  }
  const rimParts=metal?[]:[new T.TorusGeometry(rim,classic?.011:.015,12,56),
    ...[-1,1].map(side=>box(rim*.73,.037,.022,side*rim*.56,-.016,-.014,.009).rotateZ(side*.17)),
    box(style==='zaz'?.085:.139,classic?.06:.09,.04,0,-.014,-.012,.017)]
  if(spokes===3)rimParts.push(box(.048,rim,.023,0,-rim*.5,-.012,.011))
  if(!metal)turn.add(new T.Mesh(mergeGeometries(rimParts.map(g=>g.index?g.toNonIndexed():g)),m.plastic),new T.Mesh(box(.058,.009,.004,0,-.013,.009,.002),accent))
  // Headliner under the painted roof, two folded visors, mirror on its stalk.
  const [by,bz]=c.brow,ceiling=c.roof-.012
  const lining=new T.PlaneGeometry(c.half[1]*2+(metal?-.06:.16),.95-bz,8,8).rotateX(Math.PI/2).translate(0,ceiling,(.95+bz)/2+.02)
  const edge=lining.attributes.position
  for(let i=0;i<edge.count;i++)edge.setY(i,Math.min(ceiling,by+.004+(edge.getZ(i)-bz)*.35)-.12*edge.getX(i)**2)
  lining.computeVertexNormals()
  const visor=(x:number)=>box(.36,.012,.13,x,Math.min(ceiling,by+.02)-.022,bz+.1,.006,-.16)
  add([lining,visor(-.29),visor(.29)],m.lining)
  const glass=new T.Vector3(-.026,by-.055,bz+.016)
  add([...cases,box(.2,.058,.018,glass.x,glass.y,glass.z-.006,.008),box(.012,.07,.012,glass.x,by-.02,glass.z-.02,.005)],m.plastic)
  add([...wings,new T.PlaneGeometry(.186,.046).translate(glass.x,glass.y,glass.z+.005)],m.mirror)
  if(style==='tavria'){
    // Small fabric flag on a suction stand at the passenger end of the dash.
    const x=.108,z=lip-.115,y=top+.006
    add([new T.CylinderGeometry(.019,.028,.011,20).translate(x,y,z),
      new T.CylinderGeometry(.0016,.002,.153,8).translate(x,y+.079,z)],m.plastic)
    const fabric=new T.PlaneGeometry(.102,.065,12,2),pos=fabric.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=pos.getX(i)/.102+.5
      pos.setXYZ(i,x+t*.102,y+.116+pos.getY(i)-.019*t*t,z+.009*Math.sin(t*8))
    }
    fabric.computeVertexNormals()
    const flat=fabric.toNonIndexed(),bands=new Float32Array(flat.attributes.position.count*3)
    for(let i=0;i<bands.length;i+=3)new T.Color(i<bands.length/2?0x1769bf:0xfcd449).toArray(bands,i)
    flat.setAttribute('color',new T.BufferAttribute(bands,3))
    add([flat],m.fabric)
  }
  // A cardboard fir on a thread, the smell of every taxi of those years.
  const swing=new T.Group()
  swing.position.set(glass.x+.02,glass.y-.026,glass.z+.004)
  if(style==='classic'){
    // Wooden rosary hanging from the mirror on the 2107.
    const beads:T.BufferGeometry[]=Array.from({length:18},(_,i)=>new T.SphereGeometry(.004,8,6)
      .translate((i%2?1:-1)*(.014-.0015*Math.floor(i/2)),-.008*Math.floor(i/2),0))
    beads.push(new T.BoxGeometry(.008,.047,.006).translate(0,-.091,0),
      new T.BoxGeometry(.03,.007,.006).translate(0,-.083,0))
    swing.add(new T.Mesh(mergeGeometries(beads),m.accent))
    group.add(swing)
    return {group,needles,turn,swing}
  }
  const tree=new T.Shape([[-.004,-.115],[-.004,-.1],[-.026,-.1],[-.011,-.082],[-.02,-.082],[-.007,-.064],[-.013,-.064],[0,-.04],[.013,-.064],[.007,-.064],[.02,-.082],[.011,-.082],[.026,-.1],[.004,-.1],[.004,-.115]].map(([x,y])=>new T.Vector2(x,y)))
  swing.add(new T.Mesh(new T.ShapeGeometry(tree),m.fir),new T.Mesh(new T.BoxGeometry(.0008,.042,.0008).translate(0,-.021,0),m.lining))
  group.add(swing)
  return {group,needles,turn,swing}
}

// The Nexia export hides the footwell with a flat cover across both seats.
// Only the player's interior gets a lowered copy. Traffic shares the source.
export function footwell(source:T.BufferGeometry){
  const pos=source.attributes.position,cover:number[]=[]
  for(let i=0;i<pos.count;i++){
    const z=pos.getZ(i)
    if(Math.abs(pos.getY(i)-.7014)<.001&&Math.abs(Math.abs(pos.getX(i))-.7645)<.001&&
      (Math.abs(z+.8494)<.001||Math.abs(z-1.5732)<.001))cover.push(i)
  }
  if(cover.length!==4)return
  const inside=source.clone()
  for(const i of cover)inside.attributes.position.setY(i,.36)
  return inside
}
