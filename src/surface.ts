import {mallCourt} from './civicPlan.ts'
import {walkIn,beds as restaurantBeds} from './restaurantCourt.ts'
import {apron} from './platforms.ts'
import {avenuePaving} from './sobornyiPlan.ts'
import {institutePaving} from './institutePlan.ts'
import {porchShader} from './porchShader.ts'
import {poolGrid} from './lampField.ts'
import {nightPower} from './lampGlow.ts'
import {festivalXY,gardenType} from './plantingPlan.ts'
import {festivalPaving} from './festivalPaving.ts'
import {paintBands,pavement} from './pavement.ts'
import {pavedRuns} from './retail.ts'
import {looseRoad,pavementInk} from './roadFinish.ts'
import {paintLanes} from './laneMarkings.ts'
import {blankWear,roadWear} from './wear.ts'
import {roadShader,roadNormals,scanSampling} from './roadShader.ts'
import {imprint} from './groundShade.ts'
import {square,island} from './islandCourt.ts'
import {pairedStairs} from './residential.ts'
import {promenade} from './boulevard.ts'
import {paintCrossing} from './crossings.ts'
import {kioskSize} from './mapDetail.ts'
import {plaza,beds,pavedAtPoliak,westApron,aprilKioskApron} from './aprilPlan.ts'
import {paths,closeRoads,unlined,blockSidewalk} from './paths.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import {shopfronts} from './storefronts.ts'
import * as T from 'three'
import type {Cell} from './geography.ts'
import {World,size,isDrive,isRail,random,key,inside} from './geography.ts'
import type {Point} from './types.ts'
import grass from '../assets/grass_diffuse.png'
import tarmac from '../assets/asphalt_diffuse.png'
import normal from '../assets/asphalt_normal.png'
import stone from '../assets/pavement_diffuse.png'
import dirt from '../assets/dirt_road_diffuse.png'
import pavers from '../assets/herringbone_diffuse.png'
import {terrainStep} from './lawnField.ts'
import {aerial} from './aerial.ts'
import {lawnTone,lawnDetail,lawnRelief} from './lawnShader.ts'
import waves from '../assets/water_normal.png'
const loader=new T.TextureLoader()
export function texture(path:string,srgb=true){
  const map=loader.load(path)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
const diffuse=[texture(grass),texture(tarmac),texture(stone),texture(dirt),texture(normal,false),texture(waves,false),texture(pavers),aerial]
export const damp={value:0},time={value:0}
const scale=terrainStep
const squares=[...avenuePaving,[956,205,74,24,.675],[5763,6104,122,54,1.3],...institutePaving,
  [953.4,1019.7,5.2,16,-.91],[959.9,1025,36,3.8,-.91],[471,-108,17,27,.68]]
export function paved(px:number,pz:number){
  return inside(px,pz,promenade)||inside(px,pz,aprilKioskApron)||pavedAtPoliak(px,pz)||squares.some(([x,z,a,b,angle])=>{
    const dx=px-x,dz=pz-z
    return Math.abs(dx*Math.cos(angle)+dz*Math.sin(angle))<a/2+.5&&Math.abs(-dx*Math.sin(angle)+dz*Math.cos(angle))<b/2+.5
  })
}
const pointPath=(c:CanvasRenderingContext2D,p:Point[],closed=false)=>{
  c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);if(closed)c.closePath()
}
function paint(w:World,cell:Cell,lod:number){
  const c=document.createElement('canvas'),res=[8,3,1][lod]
  const s=res*size
  // A one metre border preserves linear filtering across neighbouring pages.
  c.width=c.height=s+res*2
  const g=c.getContext('2d',{alpha:true})!,x=cell.i*size,z=cell.j*size
  g.scale(res,res);g.translate(1-x,1-z)
  g.fillStyle='#ea0000';g.fillRect(x-1,z-1,size+2,size+2)
  const rnd=random(key(cell.i,cell.j))
  for(let i=0;i<135;i++){
    const px=x+rnd()*size,pz=z+rnd()*size,r=1+rnd()*10
    const grad=g.createRadialGradient(px,pz,0,px,pz,r);grad.addColorStop(0,'#2800008c');grad.addColorStop(1,'#28000000')
    g.fillStyle=grad;g.fillRect(px-r,pz-r,2*r,2*r)
  }
  for(const a of cell.areas){
    const col=new Map([['parking','#003caa'],['pedestrian','#0000e4'],['pitch','#b80000'],['sand','#1d0000'],['wood','#950000'],['forest','#990000'],['water','#ff00ff'],['square','#0000ff']]).get(a.type)
    if(!col)continue
    const surface=a.parking?.surface
    g.fillStyle=surface==='gravel'?'#200000':a.parking&&surface!=='paving_stones'?'#00d01b':col
    g.beginPath();pointPath(g,a.p,true)
    a.holes?.forEach(h=>pointPath(g,h,true));g.fill('evenodd')
  }
  if(x<=1660&&x+size>=1533&&z<=843&&z+size>=732){
    g.beginPath();pointPath(g,mallCourt,true)
    g.fillStyle='#0015de';g.fill()
  }
  // The pedestrian polygon stops short of both stairways. Bridge that
  // measured gap and preserve the planted crescent between the two ramps.
  if(cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9){
    g.beginPath()
    pointPath(g,[[-32,0],[32,0],[32,19],[14,19],[7,23],[-7,23],[-23,19],[-32,19]].map(([u,v])=>festivalXY(u,v)),true)
    g.fillStyle='#0000fa';g.fill()
    g.save();g.translate(...festivalXY(0,12));g.rotate(Math.atan2(.629,.777))
    g.beginPath();g.ellipse(0,0,12.8,6.4,0,0,Math.PI*2)
    g.fillStyle='#e40000';g.fill()
    g.strokeStyle='#0000c8';g.lineWidth=.24;g.stroke()
    g.restore()
  }
  // Beds cut into plazas even when the plaza is encoded without inner
  // rings. Draw the soil before paths so mapped crossings remain intact.
  for(const a of cell.areas){
    const kind=gardenType(a)
    if(!kind)continue
    g.beginPath();pointPath(g,a.p,true)
    a.holes?.forEach(h=>pointPath(g,h,true))
    g.save()
    g.clip('evenodd')
    g.fillStyle=kind==='civic'?'#fc0000':'#cc0000'
    g.fill('evenodd')
    g.lineWidth=kind==='civic'?3.94:2.31
    g.strokeStyle='#320000';g.stroke()
    g.restore()
  }
  // Paint before kerbs and roads. Edge tiles share the same coordinates so
  // the apron meets the ground even when only one page owns the model.
  for(const r of cell.covers){
    if(r.kind==='signal'||r.kind==='gate')continue
    if(r.kind==='pitch'||r.kind==='playground'){
      g.beginPath();pointPath(g,r.p,true)
      const hard=r.surface==='asphalt'||r.surface==='concrete'||(!r.surface&&r.sport==='basketball')
      g.fillStyle=hard?'#00cc08':r.surface==='grass'||r.sport==='soccer'?'#d50000':'#530000'
      g.fill()
      continue
    }
    const [px,pz]=r.p[0],a=r.angle??0
    const {width,depth}=r.kind==='bus_stop'||r.portal?apron(r):r.kind==='shelter'?{width:4.8,depth:2.15}:r.kind==='kiosk'?kioskSize(r):{width:1.8,depth:1.45}
    g.save();g.translate(px,pz);g.rotate(a)
    g.fillStyle='#003cae';g.fillRect(-width/2-.4,-depth/2-.35,width+.8,depth+1.9)
    const {d,edge}=w.street(px,pz,false,true)
    const gap=d-(edge?.r.w??0)/2
    if(!r.portal&&gap>depth/2&&gap<8&&r.kind!=='waste_disposal'){
      g.fillStyle='#0028c1';g.fillRect(-width*.48,0,width*.96,gap)
    }
    g.restore()
  }
  g.lineCap='round';g.lineJoin='round'
  const line=(width:number,stroke:string)=>{
    g.strokeStyle=stroke;g.lineWidth=width;g.stroke()
  }
  // Paved approach between the restaurant doors and the avenue crossing.
  if(cell.walls.some(b=>b.id===428980449)){
    g.beginPath();pointPath(g,walkIn,true)
    g.fillStyle='#003cae';g.fill()
    for(const bed of restaurantBeds){
      g.beginPath();pointPath(g,bed,true)
      g.fillStyle='#210000';g.fill();line(.14,'#0000bb')
    }
  }
  for(const b of cell.walls){
    g.beginPath();pointPath(g,b.p,true)
    line(2.25,'#000082');line(1.7,'#0000c0')
    // Connect the reconstructed stair pair to the same mapped lane as the
    // neighbouring entrances. Other branches of the road repaint their own edges.
    if(b.type==='apartments'&&b.p.length===4)for(const [i,a] of b.p.entries()){
      const end=b.p[(i+1)%b.p.length]
      for(const offset of pairedStairs(b,a,end)??[]){
        const t=offset/Math.hypot(end[0]-a[0],end[1]-a[1])
        const u=a[0]+t*(end[0]-a[0]),v=a[1]+t*(end[1]-a[1])
        const lane=w.street(u,v,false,true)
        if(lane.d>8||lane.edge?.r.type!=='service')continue
        g.beginPath();g.moveTo(u,v);g.lineTo(...lane.q)
        line(2.29,'#000090');line(2.13,'#0019c5')
      }
    }
    // Entrance aprons follow the selected shop bay, not the centre of the building.
    const fronts=shopfronts.get(b)
    if(fronts){
      const v=b.p.map(([x,z])=>new T.Vector2(x,z))
      const ring=T.ShapeUtils.isClockWise(v)?b.p:b.p.slice().reverse()
      for(const [a,stores] of fronts){
        const j=ring.indexOf(a),end=ring[(j+1)%ring.length]
        const angle=Math.atan2(end[1]-a[1],end[0]-a[0])
        if(stores.length>1){
          g.save();g.translate(...a);g.rotate(angle);g.fillStyle='#0000da'
          for(const [start,end] of pavedRuns(stores))g.fillRect(start,0,end-start,2.73)
          if(b.id===47497952&&a===b.p[0])g.fillRect(0,0,Math.hypot(end[0]-a[0],end[1]-a[1]),5.6)
          g.restore()
        }
        for(const shop of stores){
          const width=shop.width+.45
          g.save();g.translate(...a);g.rotate(angle);g.fillStyle='#0000da'
          g.fillRect(shop.center-width*.5,0,width,2.73)
          const u=shop.center-shop.width/2+.816
          const px=a[0]+u*Math.cos(angle),pz=a[1]+u*Math.sin(angle)
          const h=w.street(px,pz)
          if(h.edge&&h.d<11)g.fillRect(u-.8,0,1.53,h.d)
          g.restore()
        }
      }
    }
  }
  const plan=pavement(w,cell)
  paintBands(g,plan.margins)
  paintBands(g,plan.walks)
  for(const {p,to} of cell.walks){
    if(!to)continue
    g.beginPath();g.moveTo(...p);g.lineTo(...to)
    line(2.52,'#490010');line(2.22,'#23002f');line(2.05,'#000072');line(1.94,'#001acb')
    // Align slab joints with the path, independent of the terrain tile grid.
    const length=Math.hypot(to[0]-p[0],to[1]-p[1])
    g.save();g.translate(...p);g.rotate(Math.atan2(to[1]-p[1],to[0]-p[0]))
    g.fillStyle='#0015c0';g.fillRect(0,-1.28,Math.min(1.81,length),2.56)
    if(lod===0)for(let t=1.8;t<length-.75;t+=1.56){
      g.fillStyle='#001074';g.fillRect(t,-.97,.086,1.94)
      g.fillStyle='#0022c0';g.fillRect(t+.087,-.96,.12,1.92)
    }
    g.restore()
  }
  if(cell.i>=-1&&cell.i<=0&&cell.j>=-2&&cell.j<=-1)paths(g,w)
  // Public forecourts are photo-based estimates between the mapped wings and kerb.
  g.fillStyle="#0000f3"
  for(const [x,z,a,b,angle] of squares){
    if(Math.abs(x-cell.i*size-size/2)>145||Math.abs(z-cell.j*size-size/2)>145)continue
    g.save();g.translate(x,z);g.rotate(angle);g.fillRect(-a/2,-b/2,a,b);g.restore()
  }
  if(cell.i>=0&&cell.i<=1&&cell.j>=-4&&cell.j<=-3){
    for(const p of [...plaza,westApron]){g.beginPath();pointPath(g,p,true);g.fill()}
    g.fillStyle='#b50000'
    for(const p of beds){g.beginPath();pointPath(g,p,true);g.fill();line(.15,'#0000b1')}
  }
  if(cell.i===0&&cell.j===-3){
    g.fillStyle='#0000c9';g.beginPath();pointPath(g,aprilKioskApron,true);g.fill()
  }
  for(const r of cell.roads) {
    if(r.bridge||r.footway)continue
    const width=r.w
    g.beginPath();pointPath(g,r.p)
    if(isRail(r)){line(3.5,'#003333');continue}
    if(!isDrive(r)){
      line(width+.28,'#390020')
      line(width,pavementInk(r))
    }else if(closeRoads.has(r.id)){
      line(width+2.3,'#460002');line(width+.84,'#0f0019')
      if(unlined.has(r.id))for(const dir of [-1,1]){
        g.beginPath()
        pointPath(g,blockSidewalk(r,dir))
        line(2.19,'#460011');line(1.56,'#0a00a7')
      }
    }else if(width>4&&r.type!=='service'&&!looseRoad(r)){
      line(width+.56,'#000077');line(width+.35,'#0000f8')
    }
  }
  // Rejoin the narrow OSM path strokes across the shared pedestrian area.
  // Draw before the vehicle pass, retaining the mapped basins and parking.
  if(cell.i>=2&&cell.i<=3&&cell.j>=-1&&cell.j<=0){
    g.beginPath();pointPath(g,promenade,true)
    for(const a of cell.areas)if(a.type==='water'||a.parking)pointPath(g,a.p,true)
    g.save()
    g.clip('evenodd')
    g.beginPath();pointPath(g,promenade,true);g.fillStyle='#0000ed';g.fill()
    g.restore()
  }
  for(const r of cell.roads) {
    if(r.bridge||!isDrive(r))continue
    g.beginPath();pointPath(g,r.p)
    if(closeRoads.has(r.id)){
      line(r.w+.32,'#00272b');line(r.w+.09,'#00690d')
      line(r.w-.12,unlined.has(r.id)?'#00ee00':'#008145')
      continue
    }
    if(looseRoad(r))line(r.w+.38,'#3e0000')
    else line(r.w+.08,'#007300')
    line(r.w,pavementInk(r))
  }
  if(cell.i===1&&cell.j===-2){
    // The paved square runs across both branches of the service drive.
    // Cut out the island after the asphalt pass so its lawn survives at every LOD.
    g.beginPath();pointPath(g,square,true);g.fillStyle='#002db8';g.fill()
    line(.31,'#003c83')
    g.beginPath();pointPath(g,island,true);g.fillStyle='#c60000';g.fill()
    line(.45,'#320035');line(.19,'#0000dd')
  }
  if(lod<2)paintLanes(g,cell)
  for(const c of cell.crossings)paintCrossing(g,c)
  imprint(g,cell.casters,lod)
  const t=new T.CanvasTexture(c);t.anisotropy=4
  return t
}
const vert='varying vec3 terrainPosition; varying float lightingPool;\n'
export function terrain(w:World,cell:Cell,lod:number){
  const s=size/scale,x0=size*cell.i,z0=size*cell.j
  const geo=new T.PlaneGeometry(size,size,s,s).rotateX(-Math.PI/2)
  const p=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+size/2,z=p.getZ(i)+size/2
    p.setXYZ(i,x+x0,w.height(x+x0,z+z0),z+z0);uv.setXY(i,(x+1)/(size+2),1-(z+1)/(size+2))
  }
  geo.setAttribute('pool',new T.BufferAttribute(poolGrid(cell,s),1))
  geo.computeVertexNormals()
  const m=new T.MeshStandardMaterial({map:paint(w,cell,lod),roughness:.88})
  m.userData.page=true
  // The stream releases the page material and its base mask on eviction.
  // Generated wear masks follow their page. The blank and scans stay shared.
  const wear=roadWear(w,cell,lod)
  if(wear&&wear!==blankWear)m.addEventListener('dispose',()=>wear.dispose())
  // Cache each combination separately. Texture arrays keep the variant
  // with the home override and wear within WebGL2's 16 sampler minimum.
  const near=cell.i>=-2&&cell.i<=1&&cell.j>=-3&&cell.j<=0
  const festival=cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9
  m.customProgramCacheKey=()=>`ground-${+near}-${Number(!!wear)}-${+festival}`
  m.onBeforeCompile=shader=>{
    const names=['sod','asphalt','paver','soil','grit','waves','stonePath','aerial']
    if(wear)shader.uniforms.streetWear={value:wear}
    if(near||wear){
      shader.uniforms.scans={value:localColor.map}
      shader.uniforms.normals={value:localNormal.map}
    }
    names.forEach((name,i)=>shader.uniforms[name]={value:diffuse[i]})
    shader.uniforms.damp=damp;shader.uniforms.clockSec=time
    shader.uniforms.nightPower=nightPower
    shader.vertexShader='attribute float pool;\n'+vert+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPosition = position; lightingPool = pool;')
    shader.fragmentShader=vert+names.map(n=>'uniform sampler2D '+n+';').join('\n')+`
${wear?scanSampling:near?'uniform highp sampler2DArray scans, normals;':''}
uniform float damp;
uniform float clockSec;
uniform float nightPower;
`+shader.fragmentShader.replace('#include <map_fragment>',`
 vec4 groundMask=texture2D(map,vMapUv);
 vec3 m=groundMask.rgb;
 vec2 st=terrainPosition.xz;
 float marking=smoothstep(.22,.81,min(min(m.r,m.g),m.b));
 float water=smoothstep(.42,.85,min(m.r,m.b)-m.g);
 vec3 noiseVal=texture2D(soil,st*.065).rgb;
 vec3 ground=texture2D(sod,st*.18).rgb*vec3(1.85,1.33,1.5);
 vec3 road=texture2D(asphalt,st*.21).rgb*3.48;
 road*=.82+.4*texture2D(grit,st*.061).r;

 vec3 foot=texture2D(paver,st*.26).rgb*.88;
 vec2 camber=vec2(.78*st.x+.626*st.y,-.626*st.x+.78*st.y);
 vec3 tile=texture2D(stonePath,camber/4.).rgb;
 vec2 address=(st-vec2(-4114.,-3336.))/vec2(11445.,10563.);
 vec4 sceneColor=texture2D(aerial,vec2(address.x,1.-address.y));
 vec3 base=sceneColor.rgb;
 ground=mix(ground,base*.9,.36);
 float plaza=1.-smoothstep(26.,32.,length(st-vec2(474.,-111.)));
 plaza=max(plaza,1.-smoothstep(25.,28.,length(st-vec2(956.,205.))));
 float institute=1.-smoothstep(22.,24.,length(st-vec2(-3163.,-2445.)));
 foot=mix(foot,tile*vec3(1.14,.87,.76),plaza);
 // Pale interlocking pavers run all the way across the lawn to the entrance.
 foot=mix(foot,foot*vec3(1.68,1.46,1.29),institute);
 // Weathered light pavers on the clock apron and bare earth on the Sich square.
 vec2 grout=abs(fract(camber/.448)-.5);
 float loop=1.-smoothstep(.012,.036,abs(length(grout)-.446));
 vec3 clockApron=texture2D(paver,camber*.394).rgb*vec3(1.48,1.37,1.24);
 clockApron*=1.-.31*loop-.26*smoothstep(.46,.494,max(grout.x,grout.y));
 foot=mix(foot,clockApron,1.-smoothstep(13.,16.,length(st-vec2(474.,-111.))));
 float sich=1.-smoothstep(14.,19.,length((st-vec2(-2621.,-808.))*vec2(.83,1.)));
 vec3 sand=texture2D(soil,st*.31).rgb*vec3(3.51,3.84,3.93);
 ground=mix(ground,mix(sand,texture2D(paver,st*.19).rgb*vec3(2.47,2.36,2.12),.65),sich);
 float poliak=1.-smoothstep(60.,85.,length(st-vec2(123.,-440.)));
 foot=mix(foot,tile*vec3(1.14,1.24,1.31),poliak*.58);
 float school=1.-smoothstep(16.,17.,length(st-vec2(955.,1023.)));
 float band=fract((st.x+.14*st.y)/2.9);
 foot=mix(foot,tile*(band<.27?vec3(.19,.71,1.98):band<.68?vec3(1.3,1.21,.83):vec3(1.32,1.85,2.27)),school);
 vec2 joint=abs(fract(camber/.64)-.5);
 foot*=1.-.24*smoothstep(.466,.5,max(joint.x,joint.y));

 vec2 walk=camber-vec2(300.23,-383.7);
 float boulevard=(1.-smoothstep(9.,11.,abs(walk.x)))*smoothstep(11.,19.,walk.y)*(1.-smoothstep(173.,176.,walk.y));
 vec3 rose=mix(tile,vec3(dot(tile,vec3(.3,.59,.11))),.64)*vec3(1.01,.95,.96);
 foot=mix(foot,rose,boulevard);
 vec3 dry=texture2D(soil,st*.19).rgb*.65;
 float customBlock=0.;
 float shade=clamp(.53+noiseVal.g*1.7,.6,1.38);
 ${near?`
 float block=1.-smoothstep(99.,134.,length(st-vec2(0.,-144.)));
 vec2 relative=st-vec2(171.575,-220.3);
 vec2 inner=abs(vec2(dot(relative,vec2(.78,.626)),dot(relative,vec2(-.626,.78))));
 float court=1.-smoothstep(0.,9.,max(inner.x-34.,inner.y-49.));
 block=max(block,court);
 customBlock=block;
 vec2 ruv=camber/3.24;
 vec3 gritColor=mix(vec3(.163,.156,.15),texture(scans,vec3(ruv,0.)).rgb*vec3(2.69,3.74,4.95),.47);
 vec3 concrete=texture(scans,vec3(camber/3.94,1.)).rgb*vec3(.86,1.03,1.26);
 vec3 soilColor=texture(scans,vec3(st*.327,2.)).rgb*vec3(.81,.92,1.37);
 vec3 litter=texture(scans,vec3(st*.47,3.)).rgb*vec3(.48,.64,.49);
 ground=mix(ground,mix(litter,ground*vec3(1.33,1.52,1.12),.34),block);
 dry=mix(dry,soilColor,block);
 // Do not brighten the entire city to imitate the pale worn asphalt.
 // Blend at the measured verge and across the stamped paths in the yard.
 vec2 fromEnd=st-vec2(-2.89,-114.88);
 vec2 wing=vec2(dot(fromEnd,vec2(.62429,-.78119)),dot(fromEnd,vec2(.78119,.62429)));
 float onWing=smoothstep(-8.,2.,wing.x)*(1.-smoothstep(46.,58.,wing.x));
 float lane=onWing*(1.-smoothstep(2.16,2.79,abs(wing.y-6.03)));
 float inYard=onWing*smoothstep(-39.,-34.,wing.y)*(1.-smoothstep(-14.,-10.,wing.y));
 vec3 pathTone=vec3(1.24,1.27,1.36)*(1.+.26*inYard);
 foot=mix(foot,concrete*mix(vec3(1.),pathTone,max(lane,inYard)),block);
 // Keep wear on the main axis without washing out the grass on the island.
 float wheel=1.-smoothstep(.13,.61,abs(abs(inner.x-6.)-.79));
 float yardLane=1.-smoothstep(13.,18.,inner.y);
 foot=mix(foot,mix(concrete*1.22,gritColor,.13+.27*wheel*yardLane),court);
 ground*=1.-court*.28*(1.-smoothstep(.0,2.5,abs(inner.x-33.)));
 float repairMix=smoothstep(.135,.26,noiseVal.r)*.64;
 road=mix(road,mix(gritColor,concrete*.79,repairMix),block);
 road=mix(road,road*vec3(1.84,1.98,2.25),lane*.88);
 float contact=min(abs(wing.y+11.92),abs(wing.x-36.27));

 // Silty abrasion follows the inside long wing at No. 6. The narrow
 // mask leaves the school-side asphalt and internal drive independent.
 float fromPlinth=-11.91-wing.y;
 float yardWalk=smoothstep(.0,.14,fromPlinth)*(1.-smoothstep(1.56,3.08,fromPlinth));
 yardWalk*=smoothstep(1.15,3.81,wing.x)*(1.-smoothstep(35.76,36.28,wing.x));
 float abrasion=smoothstep(.12,.38,noiseVal.g*.74+noiseVal.r*.45);
 vec3 weatheredWalk=mix(foot*vec3(1.14,1.045,.957),gritColor*vec3(1.09,.94,.79),abrasion*.58);
 weatheredWalk*=1.+.17*(1.-smoothstep(.04,.35,fromPlinth));
 foot=mix(foot,weatheredWalk,yardWalk*.82);

 float erosion=(noiseVal.g-.14)*.29+(soilColor.g-.14)*.24;
 m.rgb=clamp(m+vec3(erosion,-erosion,-erosion)*block,0.,1.);
 shade=mix(shade,clamp(.65+noiseVal.g*1.72,.62,1.12),block);
 shade*=1.-.42*inYard*(1.-smoothstep(.02,.46,contact));
 `:''}
 float lawn=1.-smoothstep(18.,26.,length(st-vec2(-3161.,-2438.)));
 ground=mix(ground,ground*vec3(1.53,2.04,.95),lawn);
 ${wear?roadShader:''}
 ${lawnTone}
 ${wear?lawnDetail:''}
 ${festival?festivalPaving:''}
 vec3 surf=m.r*ground+m.g*road+m.b*foot+dry*max(0.,1.-m.r-m.b-m.g);
 surf=mix(surf,vec3(.56,.53,.45),marking*.9);
 diffuseColor.rgb=mix(surf*shade*(1.-damp*.3),mix(vec3(.026,.115,.147),vec3(.021,.045,.041),boulevard),water);
 `).replace('#include <aomap_fragment>',`
 #include <aomap_fragment>
 float exposure=mix(groundMask.a,1.,water);
 // Fade the terrain contribution under the four live point lights.
 float distant=smoothstep(8.,33.,distance(cameraPosition,terrainPosition));
 float lamps=lightingPool*nightPower*(.3+.7*distant)*(1.-water);
 reflectedLight.indirectDiffuse+=lamps*diffuseColor.rgb*vec3(1.26,.59,.21);
 reflectedLight.indirectDiffuse*=exposure;
 reflectedLight.indirectSpecular*=mix(1.,exposure,.54);
 `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.91-damp*.57,.12,water);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 ripple=(texture2D(waves,st/17.+clockSec*vec2(.008,.013)).rg+texture2D(waves,st/6.-clockSec*.014).rg)-1.;
 vec2 grain=(texture2D(grit,st*.21).rg-.5)*.39;
 ${near?`
 vec2 nTar=texture(normals,vec3(ruv,0.)).rg-.5;
 vec2 nPath=texture(normals,vec3(camber/3.94,1.)).rg-.5;
 grain=mix(grain,mix(nTar*.214,nPath*1.35,m.b),block);
 `:''}
 ${wear?roadNormals+lawnRelief:''}
 vec2 bump=mix(grain,ripple*.48,water);
 normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y));`)
    porchShader(shader)
  }
  const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true
  return mesh
}
