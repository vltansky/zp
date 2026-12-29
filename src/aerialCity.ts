import {winter} from './season.ts'
import {openYard} from './khortytsia/plans/horseTheatre.ts'
import {atWorks} from './works/plan.ts'
import * as T from 'three'
import {skyDay} from './skyLighting.ts'
import {bankDepth,directionalHaze,highAir} from './horizonShader.ts'
import {farLamplight} from './farLamplight.ts'
import {hash,sheetTone} from './buildingStyle.ts'
import {roofTop} from './roofTops.ts'
import {surveyedHome} from './surveyedHome.ts'
import {size} from './grid.ts'
import type {World} from './geography.ts'
import type {Building,Point} from './types.ts'

// The whole city as plain walls and roofs, for the view from the helicopter.
// Streamed pages cover the few hundred metres around the viewer; everything
// beyond comes from here in one draw per chunk. A page mask hides a building
// as soon as its detailed page is on screen, so the two never overlap.
// A 12 × 12 block stays inside the owner byte and keeps more 16-bit indices.
const chunkCells=12
// Added to the packed owner cell of a surveyed home.
const homeSlot=256
// A one-storey home past this distance is a pixel or two.
const homeRange=4200
// Positions are stored in 16 bits on a 5 cm grid inside a chunk.
const grain=.05
const roofs=[0x7b5140,0x8a5b46,0x6b6660,0x77706a,0x8d5038,0x5f6468]
const slabs=[0x77736c,0x6a6864,0x85807a,0x5f5d5a]

type Sink={xyz:number[];look:number[];wall:number[];index:number[];ox:number;oz:number;low:number;high:number}
const rgb=(hex:number)=>[hex>>16&255,hex>>8&255,hex&255] as const

// The four corners around an outline, along its longest wall, long side first.
function box(p:Point[]):Point[]{
  let best=0,u=1,v=0
  for(const [k,[x,z]] of p.entries()){
    const [a,c]=p[(k+1)%p.length],l=Math.hypot(a-x,c-z)
    if(l>best){best=l;u=(a-x)/l;v=(c-z)/l}
  }
  const s=p.map(([x,z])=>x*u+z*v),t=p.map(([x,z])=>z*u-x*v)
  const [a,b,c,d]=[Math.min(...s),Math.max(...s),Math.min(...t),Math.max(...t)]
  const at=(s:number,t:number):Point=>[s*u-t*v,s*v+t*u]
  const ring=[at(a,c),at(b,c),at(b,d),at(a,d)]
  return b-a<d-c?[...ring.slice(1),ring[0]]:ring
}

function emit(w:World,b:Building,sink:Sink,i:number,j:number){
  if(openYard(b.id)||atWorks(b.id))return
  const {base,eaves,top,pitched,style}=roofTop(w,b),{ox,oz}=sink
  const n=b.p.length
  if(n<3)return
  if(surveyedHome(b.id)){
    // The outlying homes outnumber the rest of the city, so each is one box
    // with shared corners: 18 vertices with a gable, 14 without.
    const p=box(b.p),ends:number[]=[],start=sink.xyz.length/4
    const put=(p:Point,y:number,color:number,along:number,up:number)=>{
      sink.xyz.push(Math.round((p[0]-ox)/grain),Math.round(y/grain),Math.round((p[1]-oz)/grain),i*16+j+homeSlot)
      const [r,g,l]=rgb(color)
      sink.look.push(r,g,l,style.levels);sink.wall.push(Math.round(along/grain),Math.round(up/grain))
      return sink.xyz.length/4-1
    }
    sink.low=Math.min(sink.low,base);sink.high=Math.max(sink.high,top)
    const up=style.small?-1:style.levels*10,seed=Math.abs(b.id)|0
    let along=0
    for(let k=0;k<5;k++){
      const q=p[k%4]
      put(q,base-1,style.tint,along,Math.min(up,0));put(q,eaves,style.tint,along,up)
      along+=Math.hypot(p[(k+1)%4][0]-q[0],p[(k+1)%4][1]-q[1])
      if(k<4)sink.index.push(start+2*k,start+2*k+1,start+2*k+2,start+2*k+2,start+2*k+1,start+2*k+3)
    }
    const tone=pitched?sheetTone(b.id):slabs[Math.floor(hash(seed)*slabs.length)]
    const roof=p.map(q=>put(q,eaves,tone,0,-1))
    if(!pitched){sink.index.push(roof[0],roof[2],roof[1],roof[0],roof[3],roof[2]);return}
    const ridge=eaves+Math.min(2.9,Math.hypot(p[1][0]-p[2][0],p[1][1]-p[2][1])*.33)
    for(const [c,d] of [[p[1],p[2]],[p[3],p[0]]]){
      const mid:Point=[(c[0]+d[0])/2,(c[1]+d[1])/2]
      ends.push(put(mid,ridge,tone,0,-1))
      put(mid,ridge,style.tint,0,up)
    }
    const [r,l]=ends
    sink.index.push(roof[0],l,r,roof[0],r,roof[1],roof[2],r,l,roof[2],l,roof[3])
    sink.index.push(start+3,r+1,start+5,start+7,l+1,start+9)
    return
  }
  let area=0
  for(let k=0;k<n;k++){const [x,z]=b.p[k],[u,v]=b.p[(k+1)%n];area+=x*v-u*z}
  const ring=area>0?b.p:b.p.slice().reverse()
  const vertex=(x:number,y:number,z:number,color:number,shade:number,along:number,up:number)=>{
    const id=sink.xyz.length/4
    sink.xyz.push(Math.round((x-ox)/grain),Math.round(y/grain),Math.round((z-oz)/grain),i*16+j)
    const [r,g,l]=rgb(color)
    sink.look.push(r*shade,g*shade,l*shade,Math.min(255,style.levels))
    sink.wall.push(Math.round(along/grain),Math.round(up/grain))
    return id
  }
  sink.low=Math.min(sink.low,base);sink.high=Math.max(sink.high,top)
  // A negative height above the floor marks a roof, which has no windows.
  const seed=Math.abs(b.id)|0,storey=(eaves-base)/Math.max(1,style.levels)
  for(let k=0;k<n;k++){
    const [x,z]=ring[k],[u,v]=ring[(k+1)%n],len=Math.hypot(u-x,v-z)
    if(len<.3)continue
    // Windows repeat in local units: metres along, storeys up times ten.
    const s=Math.max(1,(eaves-base)/storey)*10,windows=style.small?-1:1
    const a=vertex(x,base-1,z,style.tint,1,0,windows>0?0:-1),c=vertex(u,base-1,v,style.tint,1,len,windows>0?0:-1)
    const d=vertex(u,eaves,v,style.tint,1,len,windows>0?s:-1),e=vertex(x,eaves,z,style.tint,1,0,windows>0?s:-1)
    sink.index.push(a,e,c,c,e,d)
  }
  if(pitched&&n===4){
    // A gable along the longer side. The ends keep the wall colour.
    const long=Math.hypot(ring[1][0]-ring[0][0],ring[1][1]-ring[0][1])>=Math.hypot(ring[2][0]-ring[1][0],ring[2][1]-ring[1][1])?0:1
    const q=[0,1,2,3].map(k=>ring[(k+long)%4]),mid=(a:Point,c:Point):Point=>[(a[0]+c[0])/2,(a[1]+c[1])/2]
    const l=mid(q[0],q[3]),r=mid(q[1],q[2]),width=Math.hypot(q[1][0]-q[2][0],q[1][1]-q[2][1])
    const ridge=eaves+Math.min(3,width*.3),color=roofs[Math.floor(hash(seed)*roofs.length)]
    const put=(p:Point,y:number,c:number,shade=1)=>vertex(p[0],y,p[1],c,shade,0,-1)
    for(const [a,c,d,e] of [[q[0],q[1],r,l],[q[2],q[3],l,r]]){
      const m=put(a,eaves,color),o=put(c,eaves,color),s=put(d,ridge,color),t=put(e,ridge,color)
      sink.index.push(m,s,o,m,t,s)
    }
    for(const [a,c,d] of [[q[1],q[2],r],[q[3],q[0],l]])sink.index.push(put(a,eaves,style.tint),put(d,ridge,style.tint),put(c,eaves,style.tint))
    return
  }
  const flat=ring.map(([x,z])=>new T.Vector2(x,z)),color=pitched?roofs[Math.floor(hash(seed)*roofs.length)]:slabs[Math.floor(hash(seed)*slabs.length)]
  const first=sink.xyz.length/4
  for(const [x,z] of ring)vertex(x,eaves,z,color,1,0,-1)
  for(const [a,c,d] of T.ShapeUtils.triangulateShape(flat,[]))sink.index.push(first+a,first+d,first+c)
}

const vertexShader=bankDepth+`
uniform float reach;
varying float shown;
attribute vec4 look;
attribute vec2 wall;
uniform sampler2D pages;
uniform vec4 origin;
uniform vec2 corner;
varying vec3 location,paint;
varying vec3 bay;
void main(){
  vec4 world=modelMatrix*vec4(position*${grain},1.);
  // The owner cell inside the chunk is packed next to the position.
  float home=step(255.5,slot),owner=slot-home*256.;
  vec2 cell=corner+vec2(floor(owner/16.),mod(owner,16.));
  float paged=texelFetch(pages,ivec2(cell-origin.xy),0).r;
  location=world.xyz;
  paint=look.rgb/255.;
  bay=vec3(wall*vec2(${grain},${grain}*.1),look.a);
  float range=length(world.xz-cameraPosition.xz);
  gl_Position=projectionMatrix*viewMatrix*world;
  // The same reserved depth slice as horizonShader.ts, behind every page.
  gl_Position.z=gl_Position.w*bankDepth(range);
  float limit=mix(reach,min(reach,${homeRange.toFixed(1)}),home);
  shown=1.-smoothstep(.79*limit,limit,range);
  if(paged>.5||range>limit)gl_Position=vec4(2.,2.,2.,1.);
}`
const fragmentShader='uniform vec3 haze;\nuniform float rain;\n'+directionalHaze+highAir+farLamplight+`
uniform float skyDay,strength,aloft;
varying float shown;
varying vec3 location,paint,bay;
float strip(float x,float width,float centre,float px){
  float offset=abs(fract(x)-centre);
  float area=clamp((.5*(width+px)-offset)/px,0.,min(width/px,1.));
  return mix(area,width,smoothstep(.42,1.,px));
}
void main(){
  vec3 n=normalize(cross(dFdx(location),dFdy(location)));
  float d=length(cameraPosition-location);
  vec3 base=pow(paint,vec3(2.2));
  // Bitumen and old slate are darker than the lit walls around them.
  if(n.y>.5)${winter?'base=vec3(.7,.745,.81);':'base*=.8;'}
  float facing=max(dot(n,sunVector),0.)*(1.-.75*rain);
  float side=.5+.62*facing+.12*n.y;
  vec3 lit=vec3(0.);
  if(bay.y>=0.&&abs(n.y)<.5){
    vec2 grid=vec2(bay.x/3.2,bay.y),span=max(fwidth(grid),vec2(.0001));
    float pane=strip(grid.x,.5,.5,span.x)*strip(grid.y,.46,.56,span.y)*step(grid.y,bay.z);
    base=mix(base,vec3(.05,.075,.1),pane*.82);
    vec2 cell=floor(grid);
    float on=mix(step(.62,fract(sin(dot(cell+floor(location.xz/9.),vec2(12.99,78.23)))*4375.5)),.38,smoothstep(.4,1.,max(span.x,span.y)));
    lit=vec3(1.,.62,.27)*pane*on*.55*(1.-skyDay);
  }
  // Fitted to the map blocks in front of them under the midday sun.
  vec3 color=base*side*vec3(.96,.8,.68)/(1.+.9*base);
  color=color*mix(.05,1.,skyDay)*(1.-.3*rain)+lit;
  // Lamps stand lower than the third floor and throw their light down.
  if(lampShare*nightPower>.001&&abs(n.y)<.5){
    float up=max(bay.y,0.)*3.;
    color+=farLamplight(base*.7*exp(-up*up/70.),location.xz+n.xz*5.,0.);
  }
  vec3 veil=horizonHaze(haze,location,d);
  vec3 low=mix(color,veil*vec3(.93,.92,.9),1.-exp(-.00022*d));
  color=mix(low,highAir(color,veil,rain,d),aloft);
  gl_FragColor=vec4(color,strength*shown);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export type AerialStats={buildings:number;triangles:number;far:number;vertices:number;bytes:number;chunks:number}
export class AerialCity{
  readonly group=new T.Group()
  readonly stats:AerialStats={buildings:0,triangles:0,far:0,vertices:0,bytes:0,chunks:0}
  ready=false
  private chunks:{mesh:T.Mesh;x:number;z:number;core:number}[]=[]
  private mask:T.DataTexture
  private origin:[number,number]
  private revision=-1
  readonly uniforms
  private material:T.ShaderMaterial
  private work?:Generator<void>
  private world:World
  // `air` holds the light and haze uniforms of riverHorizon.ts.
  constructor(world:World,air:Record<string,T.IUniform>={}){
    this.world=world
    const [l,t,r,b]=world.city.bounds
    this.origin=[Math.floor(l/size)-1,Math.floor(t/size)-1]
    const nx=Math.floor(r/size)-this.origin[0]+2,nz=Math.floor(b/size)-this.origin[1]+2
    this.mask=new T.DataTexture(new Uint8Array(nx*nz),nx,nz,T.RedFormat)
    this.mask.unpackAlignment=1
    this.mask.needsUpdate=true
    this.uniforms={pages:{value:this.mask},origin:{value:new T.Vector4(this.origin[0],this.origin[1],nx,nz)},
      ...air,skyDay,strength:{value:1},reach:{value:0}}
    this.material=new T.ShaderMaterial({uniforms:{...this.uniforms,corner:{value:new T.Vector2()}},vertexShader:'attribute float slot;\n'+vertexShader,fragmentShader,transparent:true})
    this.group.name='aerial-city';this.group.visible=false
    this.work=this.build()
  }
  // Build for up to `budget` ms. Call once a frame from the first take-off.
  load(budget:number){
    if(!this.work)return
    const stop=performance.now()+budget
    do{
      if(this.work.next().done){this.work=undefined;this.ready=true;return}
    }while(performance.now()<stop)
  }
  private *build():Generator<void>{
    // Group by chunk, then by the page that owns each building.
    const groups=new Map<string,{i:number;j:number;cells:[number,number,Building[]][]}>()
    for(const c of this.world.cells.values())if(c.buildings.length){
      const i=Math.floor(c.i/chunkCells),j=Math.floor(c.j/chunkCells),id=i+','+j
      let g=groups.get(id)
      if(!g)groups.set(id,g={i,j,cells:[]})
      g.cells.push([c.i-i*chunkCells,c.j-j*chunkCells,c.buildings])
    }
    yield
    for(const {i,j,cells} of groups.values()){
      const sink:Sink={xyz:[],look:[],wall:[],index:[],ox:(i+.5)*chunkCells*size,oz:(j+.5)*chunkCells*size,low:Infinity,high:-Infinity}
      // Homes go last, so a draw range can leave the distant ones out.
      let core=0
      for(const homes of [false,true])for(const [a,b,all] of cells){
        const list=all.filter(o=>surveyedHome(o.id)===homes)
        for(let k=0;k<list.length;k++){
          emit(this.world,list[k],sink,a,b)
          this.stats.buildings++
          if(k%24===23)yield
        }
        if(!homes)core=sink.index.length
        yield
      }
      if(!sink.index.length)continue
      this.add(sink,i,j,core)
      yield
    }
  }
  private add(s:Sink,i:number,j:number,core:number){
    const g=new T.BufferGeometry(),count=s.xyz.length/4
    const xyz=new T.InterleavedBuffer(Int16Array.from(s.xyz),4)
    g.setAttribute('position',new T.InterleavedBufferAttribute(xyz,3,0))
    g.setAttribute('slot',new T.InterleavedBufferAttribute(xyz,1,3))
    g.setAttribute('look',new T.BufferAttribute(Uint8Array.from(s.look),4))
    g.setAttribute('wall',new T.BufferAttribute(Int16Array.from(s.wall),2))
    const index=count>65535?Uint32Array.from(s.index):Uint16Array.from(s.index)
    g.setIndex(new T.BufferAttribute(index,1))
    // The stored units are not metres, so state the bounds explicitly.
    const half=chunkCells*size/2,mid=(s.low+s.high)/2
    g.boundingSphere=new T.Sphere(new T.Vector3(0,mid/grain,0),Math.hypot(half+60,half+60,(s.high-s.low)/2)/grain)
    const mesh=new T.Mesh(g,this.material)
    mesh.position.set(s.ox,0,s.oz)
    // The bounding sphere is in grid units; scale it with the matrix instead
    // of the shader, which already multiplies by the grid size.
    mesh.frustumCulled=false
    mesh.renderOrder=-198
    const corner=new T.Vector2(i*chunkCells,j*chunkCells)
    mesh.onBeforeRender=()=>{this.material.uniforms.corner.value.copy(corner);this.material.uniformsNeedUpdate=true}
    this.chunks.push({mesh,x:s.ox,z:s.oz,core})
    this.group.add(mesh)
    this.stats.chunks++;this.stats.vertices+=count;this.stats.triangles+=s.index.length/3;this.stats.far+=core/3
    this.stats.bytes+=count*16+index.byteLength
  }
  private sphere=new T.Sphere()
  private frustum=new T.Frustum()
  private view=new T.Matrix4()
  frame(camera:T.PerspectiveCamera,cells:()=>Iterable<number>,street:(k:number)=>boolean,revision:number,strength:number,range:number){
    this.group.visible=strength>.004
    if(!this.group.visible)return
    if(revision!==this.revision){
      // Both values hide the plain homes. cityLamps.ts tells a street page,
      // which has lamps of its own, from a map block, which has none.
      this.revision=revision
      const data=this.mask.image.data as Uint8Array,nx=this.mask.image.width
      data.fill(0)
      for(const k of cells()){
        // grid.ts packs a cell as i*65536+j.
        const i=Math.round(k/65536),j=k-i*65536,u=i-this.origin[0],v=j-this.origin[1]
        if(u>=0&&v>=0&&u<nx&&v<this.mask.image.height)data[v*nx+u]=street(k)?255:160
      }
      this.mask.needsUpdate=true
    }
    const u=this.uniforms,half=chunkCells*size*.72
    u.strength.value=strength;u.reach.value=range
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    // The horizon lies past the camera's far plane, so test the sides only.
    this.frustum.planes[4].constant=1e6;this.frustum.planes[5].constant=1e6
    const {x,z}=camera.position
    for(const c of this.chunks){
      this.sphere.center.set(c.x,60,c.z);this.sphere.radius=half+70
      const away=Math.hypot(c.x-x,c.z-z)
      c.mesh.geometry.setDrawRange(0,away<homeRange+half?Infinity:c.core)
      c.mesh.visible=away<range+half&&this.frustum.intersectsSphere(this.sphere)
    }
  }
  dispose(){
    this.work=undefined;this.ready=false
    for(const {mesh} of this.chunks)mesh.geometry.dispose()
    this.chunks=[]
    this.material.dispose();this.mask.dispose()
    this.group.clear();this.group.removeFromParent()
  }
}
