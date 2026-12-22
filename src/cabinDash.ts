import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// An invented, period-typical dashboard: black grained plastic, white dials,
// a cassette radio and a beige headliner. It copies no particular trim level.
// Windscreen lines were measured on each model by raycasts from the driver's
// eye; `bow` is how far the glass curves back per square metre of half width.
export type Cockpit={
  eye:readonly [number,number,number]
  // Lower and upper glass edge at the centre line: height and z.
  sill:readonly [number,number];brow:readonly [number,number]
  half:readonly [number,number];bow:number
  roof:number;side:number
  // The Nexia export already has a full interior of its own.
  fitted?:boolean
}
export const cockpits:readonly Cockpit[]=[
  {eye:[-.34,1.17,.05],sill:[1.02,-.99],brow:[1.36,-.69],half:[.66,.58],bow:.26,roof:1.445,side:.69},
  {eye:[-.33,1.06,.13],sill:[.88,-.8],brow:[1.235,-.3],half:[.6,.52],bow:0,roof:1.262,side:.6},
  {eye:[-.33,1.17,.13],sill:[.965,-.79],brow:[1.35,-.28],half:[.62,.54],bow:.3,roof:1.372,side:.68},
  {eye:[-.33,1.07,.15],sill:[.905,-.93],brow:[1.265,-.3],half:[.64,.5],bow:.42,roof:1.262,side:.66,fitted:true},
  {eye:[-.33,1.08,.1],sill:[.865,-.84],brow:[1.245,-.53],half:[.56,.52],bow:0,roof:1.345,side:.63}
]
// Seen from the street. The cabin view clears the same panes.
export const paneTint=.48
const wheelTilt=-.42

const box=(w:number,h:number,d:number,x:number,y:number,z:number,r=.012,tilt=0)=>
  new RoundedBoxGeometry(w,h,d,2,Math.min(r,h/2.1,d/2.1,w/2.1)).rotateX(tilt).translate(x,y,z)

function profile(points:[number,number][],width:number){
  // z runs along the shape's x so the section reads as seen from the left.
  const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)))
  return new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false,steps:1}).rotateY(-Math.PI/2).translate(width/2,0,0).toNonIndexed()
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

function sheet(){
  const canvas=document.createElement('canvas')
  canvas.width=sheetWidth;canvas.height=sheetHeight
  const g=canvas.getContext('2d')!
  g.fillStyle='#121213';g.fillRect(0,0,sheetWidth,sheetHeight)
  // Cluster, 0..640 x 0..256.
  g.fillStyle='#070708';g.fillRect(6,6,628,244)
  dial(g,196,130,112,160,20,'км/год')
  dial(g,444,130,112,8,1,'×1000 об/хв')
  for(const [x,color] of [[300,'#2f8f45'],[320,'#b8431f'],[340,'#2c5fae']] as const){
    g.fillStyle=color;g.globalAlpha=.55;g.beginPath();g.arc(x,222,6,0,7);g.fill();g.globalAlpha=1
  }
  for(const [x,mark] of [[50,'П'],[590,'t°']] as const){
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
  g.fillStyle='#8fe09a';g.font='600 22px monospace';g.textAlign='center';g.fillText('FM 101.8',832,228)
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
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
// A flat card showing one rectangle of the sheet.
function card(w:number,h:number,[u,v,s,t]:readonly number[],x:number,y:number,z:number,tilt:number){
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,(u+uv.getX(i)*s)/sheetWidth,1-(v+(1-uv.getY(i))*t)/sheetHeight)
  return g.rotateX(tilt).translate(x,y,z).toNonIndexed()
}

export type Dash=ReturnType<typeof buildDash>
export function dashParts(){
  const plastic=new T.MeshStandardMaterial({color:0x272523,roughness:.74})
  const trim=new T.MeshStandardMaterial({color:0x4a4640,roughness:.8})
  const lining=new T.MeshStandardMaterial({color:0xb7ad98,roughness:.95,side:T.DoubleSide})
  const map=sheet()
  // The dials glow with the street lamps: same clock, no extra light.
  const face=new T.MeshStandardMaterial({map,roughness:.55,emissive:0xb9ffc4,emissiveMap:map,emissiveIntensity:0})
  const needle=new T.MeshStandardMaterial({color:0xe2521c,roughness:.5,emissive:0xe2521c,emissiveIntensity:.25})
  const mirror=new T.MeshStandardMaterial({color:0x8d979c,roughness:.08,metalness:.95})
  const fir=new T.MeshStandardMaterial({color:0x2c5230,roughness:.9,side:T.DoubleSide})
  const all=[plastic,trim,lining,face,needle,mirror,fir]
  return {plastic,trim,lining,face,needle,mirror,fir,
    night(power:number){face.emissiveIntensity=.62*power;needle.emissiveIntensity=.12+.7*power},
    dispose(){map.dispose();all.forEach(m=>m.dispose())}}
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
  const [sy,sz]=c.sill,lip=Math.max(sz+.36,-.5),top=sy-.045,width=c.side*2-.02
  const section:[number,number][]=[[sz-.03,sy-.03],[sz+.1,top+.012],[lip-.08,top+.004],[lip-.02,top-.012],[lip,top-.05],[lip-.05,top-.14],[lip-.03,top-.34],[lip-.2,top-.4],[sz,top-.4]]
  const cx=ex,hood=lip-.06
  add([profile(section,width),
    // Binnacle hood over the dials and its cheeks.
    box(.42,.02,.17,cx,top+.1,hood-.055,.009,.12),box(.018,.15,.15,cx-.202,top+.03,hood-.055),box(.018,.15,.15,cx+.202,top+.03,hood-.055),
    box(.42,.17,.05,cx,top+.02,hood-.085,.01,-.3),
    // Defroster slot surround, column shroud and stalks.
    box(.34,.012,.04,-.32,top+.016,sz+.13,.004),box(.34,.012,.04,.32,top+.016,sz+.13,.004),
    box(.1,.09,.24,cx,top-.13,lip+.08,.03,wheelTilt*.6),
    box(.13,.012,.014,cx-.13,top-.1,lip+.13,.006),box(.13,.012,.014,cx+.13,top-.1,lip+.13,.006)],m.plastic)
  add([box(width-.02,.012,.014,0,top-.052,lip+.004,.005),
    // Door cards with a padded rail and a window winder on each side.
    ...[-1,1].flatMap(s=>[box(.035,.34,1.25,s*(c.side+.005),sy-.36,.1,.015),box(.06,.05,1.1,s*(c.side-.012),sy-.17,.1,.02),
      box(.02,.02,.12,s*(c.side-.04),sy-.3,-.16,.008),box(.045,.02,.02,s*(c.side-.06),sy-.3,-.1,.008)])],m.trim)
  add([card(.376,.15,[0,0,640,256],cx,top+.018,hood-.05,-.3),
    card(.27,.33,[640,0,384,512],.045,top-.21,lip+.012,-.06),
    card(Math.max(.3,c.side-.24),.2,[0,256,640,256],c.side/2+.1,top-.19,lip+.012,-.06)],m.face)
  const needles=[-.0729,.0729].map(x=>{
    const pivot=new T.Group()
    pivot.position.set(cx+x,top+.0166,hood-.045);pivot.rotation.order='XYZ';pivot.rotation.x=-.3
    pivot.add(new T.Mesh(new T.BoxGeometry(.003,.052,.002).translate(0,.022,0),m.needle),new T.Mesh(new T.CylinderGeometry(.007,.007,.005,14).rotateX(Math.PI/2),m.plastic))
    group.add(pivot)
    return pivot
  })
  // Steering wheel: a thin rim, two drooping spokes and a square pad.
  const wheel=new T.Group(),rim=.182
  wheel.position.set(cx,top-.15,lip+.2);wheel.rotation.x=wheelTilt
  const turn=new T.Group();wheel.add(turn);group.add(wheel)
  const rimParts=[new T.TorusGeometry(rim,.0125,12,56),
    ...[-1,1].flatMap(s=>[box(.12,.03,.014,s*.105,-.02,-.012,.006).rotateZ(s*-.16)]),
    box(.12,.085,.035,0,-.012,-.012,.014),new T.CylinderGeometry(.035,.045,.08,16).rotateX(Math.PI/2).translate(0,0,-.05)]
  turn.add(new T.Mesh(mergeGeometries(rimParts.map(g=>g.index?g.toNonIndexed():g)),m.plastic))
  // Headliner under the painted roof, two folded visors, mirror on its stalk.
  const [by,bz]=c.brow,ceiling=c.roof-.012
  const lining=new T.PlaneGeometry(c.half[1]*2+.16,.95-bz,8,8).rotateX(Math.PI/2).translate(0,ceiling,(.95+bz)/2+.02)
  const edge=lining.attributes.position
  for(let i=0;i<edge.count;i++)edge.setY(i,Math.min(ceiling,by+.004+(edge.getZ(i)-bz)*.35)-.12*edge.getX(i)**2)
  lining.computeVertexNormals()
  const visor=(x:number)=>box(.36,.012,.13,x,Math.min(ceiling,by+.02)-.022,bz+.1,.006,-.16)
  add([lining,visor(-.29),visor(.29)],m.lining)
  const glass=new T.Vector3(.02,by-.055,bz+.04)
  add([box(.2,.058,.018,glass.x,glass.y,glass.z-.006,.008),box(.012,.07,.012,glass.x,by-.02,glass.z-.02,.005)],m.plastic)
  add([box(.186,.046,.004,glass.x,glass.y,glass.z+.005,.0015)],m.mirror)
  // A cardboard fir on a thread, the smell of every taxi of those years.
  const swing=new T.Group()
  swing.position.set(glass.x+.02,glass.y-.026,glass.z+.004)
  const tree=new T.Shape([[-.004,-.115],[-.004,-.1],[-.026,-.1],[-.011,-.082],[-.02,-.082],[-.007,-.064],[-.013,-.064],[0,-.04],[.013,-.064],[.007,-.064],[.02,-.082],[.011,-.082],[.026,-.1],[.004,-.1],[.004,-.115]].map(([x,y])=>new T.Vector2(x,y)))
  swing.add(new T.Mesh(new T.ShapeGeometry(tree),m.fir),new T.Mesh(new T.BoxGeometry(.0008,.042,.0008).translate(0,-.021,0),m.lining))
  group.add(swing)
  return {group,needles,turn,swing}
}
