import type {Point} from '../../types.ts'
import type {Barrier} from '../plan.ts'

/** 0 weathered boulder, 1 broken stone, 2 flat slab, 3 upright stele. */
export type StoneKind=0|1|2|3
interface Stone {x:number;z:number;w:number;d:number;h:number;yaw:number;kind:StoneKind}
type Wall=[a:Point,b:Point,radius:number]
export interface Setting {name:string;centre:Point;stones:Stone[];walls:Wall[]}

const tau=Math.PI*2
// The same number for the same stone in the mesh, collision and tests.
export const chance=(i:number,salt:number)=>{
  const v=Math.sin(i*127.1+salt*311.7)*43758.5453
  return v-Math.floor(v)
}
class Layout implements Setting {
  name:string
  centre:Point
  stones:Stone[]=[]
  walls:Wall[]=[]
  constructor(name:string,centre:Point){this.name=name;this.centre=centre}
  stone(x:number,z:number,w:number,d:number,h:number,yaw:number,kind:StoneKind){
    this.stones.push({x,z,w,d,h,yaw,kind})
  }
  post(x:number,z:number,r:number){this.walls.push([[x,z],[x,z],r])}
  stele(x:number,z:number,h:number,yaw:number,w=.42){
    this.stone(x,z,w,w*.62,h,yaw,3)
    this.post(x,z,w*.55)
  }
  // An arc of stones. Angles run clockwise from east, like a plan with north up.
  arc(x:number,z:number,r:number,from:number,to:number,step:number,size:number,h:number,kind:StoneKind,salt:number,wide=0){
    const n=Math.max(1,Math.round(r*(to-from)/step)),full=to-from>tau-.01
    for(let i=0;i<n+(full?0:1);i++){
      const a=from+(to-from)*i/n+(chance(i,salt)-.5)*step/r*.24,k=.78+.5*chance(i,salt+1)
      const d=r+(chance(i,salt+2)-.5)*size*.3
      this.stone(x+d*Math.cos(a),z+d*Math.sin(a),size*k,size*(.62+.3*chance(i,salt+3)),h*(.7+.6*chance(i,salt+4)),Math.PI/2-a,kind)
    }
    if(!wide)return
    const parts=Math.max(2,Math.ceil((to-from)/(tau/14)))
    const at=(i:number):Point=>{const a=from+(to-from)*i/parts;return [x+r*Math.cos(a),z+r*Math.sin(a)]}
    for(let i=0;i<parts;i++)this.walls.push([at(i),at(i+1),wide])
  }
  // Fill an area with packed stones on a jittered hexagonal grid.
  fill(x0:number,z0:number,half:number,step:number,kind:StoneKind,salt:number,
    at:(u:number,v:number)=>{size:number;h:number}|undefined){
    let i=0
    for(let v=-half,row=0;v<=half;v+=step*.87,row++)for(let u=-half+(row%2)*step/2;u<=half;u+=step){
      i++
      const a=u+(chance(i,salt)-.5)*step*.42,b=v+(chance(i,salt+1)-.5)*step*.42,spec=at(a,b)
      if(!spec)continue
      const {size,h}=spec
      this.stone(x0+a,z0+b,size*(.8+.55*chance(i,salt+2)),size*(.62+.4*chance(i,salt+3)),
        h*(.7+.6*chance(i,salt+4)),tau*chance(i,salt+5),kind)
    }
  }
}

// 1. Copper Age cromlechs beside the Sich. Positions are traced from the
// museum excavation plan, whose north arrow points 48 degrees left of up.
// It has no scale bar. The metre staff in the dig photograph gives ~108 px/m.
const cromlechCentre:Point=[-2696.7,-826.6]
const scale=108,nx=-.745,ny=-.667
export function cromlechPoint(px:number,py:number):Point{
  const u=(px-1090)/scale,v=(py-465)/scale
  return [cromlechCentre[0]-u*ny+v*nx,cromlechCentre[1]-(u*nx+v*ny)]
}
const planTurn=Math.atan2(-nx,-ny)
/** Rings of the plan: centre and radius in plan pixels. */
export const cromlechRings=[
  {n:1,x:1090,y:465,r:120},{n:2,x:1405,y:455,r:73},{n:3,x:1405,y:205,r:62},{n:4,x:1392,y:705,r:154},
  {n:5,x:1500,y:235,r:92},{n:6,x:1255,y:300,r:72},{n:7,x:1183,y:1190,r:132},{n:8,x:530,y:1762,r:205},{n:9,x:820,y:2245,r:182}
]
function cromlechs(){
  const s=new Layout('cromlechs',cromlechCentre)
  const [r1,r2,r3,r4,r5,r6,r7,r8,r9]=cromlechRings
  // The last ring moves 1.3 m east, clear of the mapped footpath.
  const shift=(n:number)=>n===9?1.3:0
  const arc=(ring:{n:number;x:number;y:number;r:number},from:number,to:number,step:number,size:number,h:number,kind:StoneKind,wide=0)=>{
    const [x,z]=cromlechPoint(ring.x,ring.y)
    s.arc(x+shift(ring.n),z,ring.r/scale,from*tau/360+planTurn,to*tau/360+planTurn,step,size,h,kind,ring.n*9,wide)
  }
  const put=(px:number,py:number,w:number,d:number,h:number,turn:number,kind:StoneKind,solid=true)=>{
    const [x,z]=cromlechPoint(px,py)
    s.stone(x,z,w/scale,d/scale,h,-planTurn-turn*tau/360,kind)
    if(solid&&h>.3)s.post(x,z,Math.min(w,d)/scale*.5)
  }
  arc(r1,0,360,.4,.5,.68,0,.24)
  s.post(...cromlechCentre,.55)
  arc(r1,175,300,.42,.26,.3,1)
  arc(r2,135,410,.17,.2,.27,1,.12)
  put(1382,433,20,14,.25,30,1,false)
  arc(r3,95,280,.22,.24,.36,1)
  for(const [x,y,w,d,a] of [[1395,180,62,58,0],[1422,212,60,44,-25],[1435,245,72,28,-25]])put(x,y,w,d,.3,a,2)
  s.post(...cromlechPoint(1412,205),.42)
  for(const [x,y,z] of [[1470,160,22],[1476,192,30],[1470,240,24],[1512,265,16],[1535,293,18],[1590,316,18],[1605,322,16],[1525,195,12]])put(x,y,z,z*.8,.24,x,1,false)
  // The great slabs of ring 6 and the pile between it and ring 1.
  put(1290,272,96,68,.62,45,0);put(1287,325,72,42,.5,5,0);put(1360,280,46,34,.55,70,0);put(1366,320,46,32,.45,20,0);put(1346,354,50,46,.6,0,0)
  arc(r6,150,300,.3,.38,.5,0,.2)
  arc(r6,60,140,.26,.3,.32,1)
  put(1200,372,46,50,.55,0,0);put(1235,365,38,28,.4,30,1);put(1255,380,30,28,.34,0,1);put(1278,430,30,26,.3,0,1)
  arc(r4,109,228,.24,.24,.32,1,.13)
  arc(r4,268,355,.21,.22,.3,1,.13)
  put(1268,640,24,56,.55,20,3);put(1360,700,30,22,.24,50,1,false)
  // Setting 1 joins rings 2 and 4.
  for(const [x,y,w,d,a] of [[1300,528,48,54,0],[1297,585,40,64,10],[1335,568,60,46,20],[1350,532,60,40,40],[1335,620,38,46,-20],[1292,626,46,30,0]])
    put(x,y,w,d,.52,a,0)
  // Fallen giant west of ring 1, and the lone block above ring 3.
  put(887,495,140,50,.5,88,0);s.walls.push([cromlechPoint(887,455),cromlechPoint(887,540),.22])
  put(1370,68,88,60,.55,-5,0)
  put(910,590,42,38,.45,0,0);put(888,627,28,26,.32,0,1);put(1048,662,48,36,.4,30,0);put(1161,632,24,26,.26,0,1)
  // Setting 2 opens on its left side; setting 3 is one slab in a frame.
  const two={n:12,x:810,y:1022,r:80}
  arc(two,215,322,.24,.3,.36,1,.14)
  put(888,998,68,80,.66,30,0);put(876,1066,58,50,.5,-20,0);put(854,1098,28,58,.55,-10,0);put(820,1092,34,66,.58,-5,0);put(782,1052,26,50,.5,0,0)
  put(762,1352,92,62,.3,42,2);s.post(...cromlechPoint(762,1352),.4)
  arc({n:13,x:762,y:1348,r:58},150,400,.24,.22,.28,1)
  put(816,1370,28,54,.34,15,1);put(717,1412,34,32,.3,0,1)
  // Sparse standing stones of rings 7 and 8.
  arc(r7,215,285,.24,.24,.24,2)
  for(const [x,y] of [[1220,1066],[1268,1100],[1315,1189],[1308,1288],[1304,1358],[1127,1320],[1072,1241],[1082,1208],[1057,1196],[1046,1170],[1178,1010]])
    put(x,y,20,17,.27,x,1,false)
  for(const [x,y,z] of [[565,1540,34],[640,1538,30],[675,1572,30],[640,1608,22],[688,1662,34],[742,1683,28],[715,1767,16],[728,1797,20],[790,1895,36],
    [686,2003,20],[640,2000,26],[552,2010,24],[426,2006,26],[395,1985,22],[258,1857,14],[234,1833,14],[328,1685,30],[350,1665,24],[365,1595,34],[422,1568,20],[488,1540,26],[536,1508,34],[570,1576,42]])
    put(x,y,z*1.15,z,.2+z*.007,x,z>25?0:1)
  put(408,1508,62,58,.5,-25,0);put(325,1928,84,30,.34,25,0)
  for(const [x,y,w,d] of [[648,1940,42,50],[672,1918,26,50],[690,1895,24,30],[670,1888,34,24],[716,1932,24,34],[698,1925,18,28]])put(x,y,w,d,.42,x,0)
  put(486,1755,108,190,.26,-32,2)
  s.walls.push([cromlechPoint(458,1712),cromlechPoint(515,1805),.42])
  for(const [x,y,z] of [[404,1712,38],[408,1760,34],[430,1785,30],[432,1684,28],[465,1662,28],[500,1675,26],[520,1698,24],[556,1722,30],[578,1748,34],[590,1772,40],[602,1808,56],[580,1842,42]])
    put(x,y,z,z*.8,.38,x*3,1)
  arc(r9,207,319,.24,.27,.36,0,.15)
  arc(r9,339,418,.24,.27,.36,0,.15)
  arc({...r9,r:196},72,80,.24,.3,.32,0)
  arc({...r9,r:235},198,203,.26,.26,.3,0)
  arc({...r9,r:70},85,170,.4,.16,.2,1)
  // Single stones scattered above ring 1.
  for(const [x,y,z] of [[962,97,18],[998,82,18],[1030,102,18],[1081,140,18],[1174,108,10],[910,222,36],[1017,208,22],[948,268,20],[972,270,14],[923,300,24],
    [897,358,24],[760,421,18],[787,410,20],[812,443,18],[785,490,28],[812,488,22],[810,598,26],[834,600,20],[787,737,20],[1115,665,18],[1130,700,24],[1112,733,16],[1260,152,28],[1300,130,20]])
    put(x,y,z*1.1,z*.8,.13+z*.006,x*2,1,false)
  return s
}

// 2. The Braharnia observatory. OSM ways give both ring centres and radii;
// the vector between them agrees with the excavation plan at 29.5 px/m
// (its north points right), so other stones use that transform.
export const greatRing={way:1465344336,x:-2696.1,z:-270.3,r:5.35}
export const smallRing={way:1465344335,x:-2681.33,z:-281.25,r:3.7}
const braharniaPoint=(px:number,py:number):Point=>[greatRing.x+(py-220)/29.5,greatRing.z-(px-285)/29.5]
/** The two-metre passage faces north-east, 31 degrees above east on the plan. */
export const passage={from:-.75,to:-.34}
// The plan centre would put the southern edge on the paved walk; it moves 1.2 m in.
const inward=1.2
const roundSetting={p:[braharniaPoint(140,175)[0],braharniaPoint(140,175)[1]-inward] as Point,r:2}
function braharnia(){
  const s=new Layout('braharnia',[-2690,-275])
  const {x,z,r}=greatRing,from=passage.to,to=passage.from+tau
  const open=s.stones.length
  s.arc(x,z,r,from,to,.4,.44,.5,0,1,.27)
  s.stones.slice(open).forEach((stone,i)=>{if(i%8===3){stone.h=.95+.3*chance(i,5);stone.w*=1.18}})
  for(let row=1;row<4;row++)s.arc(x,z,r-.12-row*.33,from,to,.5,.38,.2,1,20*row)
  // One side of the passage is a massive slab.
  const side:Point=[x+4.9*Math.cos(from),z+4.9*Math.sin(from)]
  s.stone(...side,1.15,.36,.8,-from,3);s.post(...side,.3)
  const [a,b]=roundSetting.p
  s.fill(a,b,2,.46,1,71,(u,v)=>Math.hypot(u,v)<1.9?{size:.56,h:.2}:undefined)
  s.fill(a,b,1,.26,1,81,(u,v)=>Math.hypot(u,v)<.8?{size:.2,h:.27}:undefined)
  s.arc(a,b,1.95,0,tau,.42,.42,.33,0,91,.14)
  s.post(a,b,.9)
  for(const [px,py,h] of [[133,116,1.2],[193,142,1.05],[178,217,1.15],[109,219,1],[87,155,1.1]]){
    const [m,n]=braharniaPoint(px,py)
    s.stele(m,n-inward,h,py,.5)
  }
  const [c,d]=braharniaPoint(272,237)
  s.fill(c,d,1.3,.48,1,101,(u,v)=>Math.hypot(u,v)<1.2?{size:.58,h:.14}:undefined)
  s.stele(...braharniaPoint(289,213),1.5,.5,.72);s.stele(...braharniaPoint(254,259),1.15,-.4,.78)
  // The second cromlech is two overlapping rings.
  s.arc(smallRing.x,smallRing.z,smallRing.r-.12,0,tau,.4,.45,.36,0,111,.2)
  s.arc(smallRing.x,smallRing.z,smallRing.r-.45,0,tau,.55,.3,.2,1,121)
  s.arc(smallRing.x-.35,smallRing.z-.55,2.35,-2.4,2.15,.38,.42,.26,1,131)
  s.arc(smallRing.x+3.1,smallRing.z+.7,3.5,2.5,3.9,.34,.42,.22,1,141)
  s.stone(smallRing.x-1.2,smallRing.z-1.1,.95,.7,.42,.4,0);s.post(smallRing.x-1.2,smallRing.z-1.1,.35)
  s.stele(smallRing.x-2.1,smallRing.z-.6,1,.3,.4);s.stele(smallRing.x+.6,smallRing.z-1.3,1.2,.9,.42)
  s.stele(...braharniaPoint(551,594),.9,1.2,.34)
  // Settings and menhirs between the rings.
  for(const [px,py,size,salt] of [[473,416,.95,151],[555,525,.7,161]]){
    const [u,v]=braharniaPoint(px,py)
    s.fill(u,v,1,.36,1,salt,(m,n)=>Math.hypot(m,n)<size?{size:.36,h:.22}:undefined)
    s.post(u,v,size*.8)
  }
  const [u,v]=braharniaPoint(462,500)
  s.fill(u,v,1.1,.44,2,171,(m,n)=>Math.hypot(m/1.1,n/.85)<1?{size:.42,h:.14}:undefined)
  s.stele(u,v,.85,.2,.36)
  s.stele(...braharniaPoint(534,486),.9,.8,.36);s.stele(...braharniaPoint(561,557),.75,1.9,.34)
  return s
}

// 3. The Bronze Age settings south of Velyka Molodniaha.
export const egg={x:-2504.1,z:113.9,length:3.5,width:2.8,yolk:{x:-2504.55,z:113.9,a:.5,b:.65}}
// Blunt end west, point east.
export const eggHalf=(u:number)=>{
  const t=Math.max(-1,Math.min(1,2*u/egg.length))
  return egg.width/2*Math.sqrt(1-t*t)*(1-.17*t)
}
/** Carved oak figure of Mokosh. The height and exact spot are estimates. */
export const mokosh={x:-2500.75,z:111.7,h:2.7,yaw:-1.9}
function eggSetting(){
  const s=new Layout('egg',[egg.x,egg.z])
  const {yolk}=egg
  s.fill(egg.x,egg.z,1.8,.3,0,201,(u,v)=>{
    if(Math.abs(v)>eggHalf(u)-.12||Math.hypot((egg.x+u-yolk.x)/yolk.a,(egg.z+v-yolk.z)/yolk.b)<1.14)return
    const rim=Math.abs(v)>eggHalf(u)-.42
    return {size:rim?.42:.34,h:rim?.24:.3}
  })
  s.walls.push([[egg.x-.75,egg.z],[egg.x+.55,egg.z],.95])
  s.post(mokosh.x,mokosh.z,.26)
  return s
}
export const bronzeRing={x:-2506,z:188.6,outer:2.15,oval:{z:189.15,a:1.15,b:1.5}}
export const bristle={x:-2506,z:183,a:3,b:2.35,hollow:{x:-2506.6,z:183.6,a:1,b:.6}}
function bronze(){
  const s=new Layout('bronze',[-2506,186])
  const {x,z,outer,oval}=bronzeRing
  s.arc(x,z,outer-.18,0,tau,.36,.42,.24,0,211,.2)
  // The eastern half has two rows, the western half one.
  s.arc(x,z,outer-.5,-1.35,1.2,.36,.34,.2,0,221)
  const n=20
  for(let i=0;i<n;i++){
    const a=i*tau/n
    s.stone(x+(oval.a-.17)*Math.cos(a),oval.z+(oval.b-.17)*Math.sin(a),.38*(.8+.5*chance(i,231)),.31,.2,Math.PI/2-a,0)
    if(i%2)s.stone(x+(oval.a-.02)*Math.cos(a+.15),oval.z+(oval.b-.42)*Math.sin(a+.15),.27,.24,.16,i,1)
  }
  s.walls.push([[x,oval.z-.7],[x,oval.z+.7],1])
  // Its neighbour is a bed of split stones set with their edges upward.
  const {hollow}=bristle
  s.fill(bristle.x,bristle.z,3.1,.36,1,241,(u,v)=>{
    const d=Math.hypot(u/bristle.a,v/bristle.b)
    if(d>1||Math.hypot((bristle.x+u-hollow.x)/hollow.a,(bristle.z+v-hollow.z)/hollow.b)<1.12)return
    return d>.86?{size:.46,h:.36}:{size:.36,h:.33}
  })
  s.walls.push([[bristle.x-1.05,bristle.z],[bristle.x+1.05,bristle.z],1.85])
  return s
}

// 4. The Scythian disc in the pine wood: 4.8-4.9 m across, open middle.
export const scythian={x:-3787.27,z:-888.55,outer:2.42,inner:.72}
function scythianDisc(){
  const s=new Layout('scythian',[scythian.x,scythian.z])
  const {x,z,outer,inner}=scythian
  s.fill(x,z,2.5,.27,1,301,(u,v)=>{
    const r=Math.hypot(u,v)
    if(r>outer||r<inner)return
    // Slightly domed, highest on the inner lip.
    return {size:.24+.16*chance(u*57,v*31),h:.13+.13*(outer-r)}
  })
  s.stone(x+.45,z-.3,.42,.26,.66,.4,3)
  s.stone(x-.2,z+.25,.55,.42,.1,1,2);s.stone(x-.1,z-.35,.4,.35,.1,2,2)
  s.post(x,z,outer-.3)
  return s
}

// 5. Karakaika, excavated in 2013. The kerbed gravel round it came in 2017.
export const karakaika={node:6534024185,p:[-3723.57,1678.64] as Point,outer:3.2,inner:2.1,sunset:308}
/** Menhir on the bearing of the midsummer sunset, just outside the outer ring. */
export const menhir:Point=[karakaika.p[0]+3.55*Math.sin(karakaika.sunset*tau/360),karakaika.p[1]-3.55*Math.cos(karakaika.sunset*tau/360)]
function karakaikaRings(){
  const [x,z]=karakaika.p,s=new Layout('karakaika',karakaika.p)
  s.arc(x,z,karakaika.inner,0,tau,.44,.56,.36,2,401,.22)
  // Gaps south-east and beside the menhir.
  s.arc(x,z,karakaika.outer,1.15,3.6,.35,.42,.32,2,411,.2)
  s.arc(x,z,karakaika.outer+.27,1.3,3.4,.5,.3,.2,1,421)
  s.arc(x,z,karakaika.outer,4.15,6.75,.38,.44,.3,2,431,.2)
  s.stone(x-.35,z+.2,.5,.4,.08,1,2)
  s.stele(...menhir,1.2,.65,.46)
  return s
}

const layouts=[cromlechs(),braharnia(),eggSetting(),bronze(),scythianDisc(),karakaikaRings()]
export const settings:readonly Setting[]=layouts
export function settingWalls(line:Barrier){
  for(const s of layouts)for(const [a,b,r] of s.walls)line(a,b,r)
}
