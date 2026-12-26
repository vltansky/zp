import * as T from 'three'
import {device} from './deviceProfile.ts'
import {inCrossing} from './crossings.ts'
import {footPaths,publicPath,type FootEdge} from './footPaths.ts'
import {distance,isDrive,isRail,key,nearest,size,type Edge,type World} from './geography.ts'
import {kerbRun} from './kerbRun.ts'
import {terrainStep,terrainY} from './lawnField.ts'
import {frame,kioskSize} from './mapDetail.ts'
import {ownSnow} from './snowCover.ts'
import {runFor} from './startupWork.ts'
import type {Point} from './types.ts'

// Snowdrifts with a body: the bank a plough leaves along the kerb, the lower
// ones beside a shovelled path and heaps in the yards. The places follow the
// mapped streets and paths. Heights are invented, see docs/winter.md.
// Everything is soft: a walker wades and a car is slowed, nobody gets stuck.
const pitch=1,ribs=device.mobile?[-1,-.62,-.08,.55,1]:[-1,-.72,-.4,-.05,.32,.68,1]
const reach=device.mobile?70:112
type Bank={x:number;z:number;half:number;high:number}
type Tile={id:number;x:number;z:number;mesh?:T.Mesh;grid:Map<number,Bank[]>}
type Clear=(x:number,z:number,half:number)=>boolean

const lattice=(i:number,j:number)=>{
  let n=Math.imul(i,374761393)^Math.imul(j,668265263)
  n=Math.imul(n^n>>>13,1274126177)
  return ((n^n>>>16)>>>0)/4294967296
}
export function lump(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v)
  return (lattice(i,j)*(1-a)+lattice(i+1,j)*a)*(1-b)+(lattice(i,j+1)*(1-a)+lattice(i+1,j+1)*a)*b
}
const smooth=(v:number)=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t)}

/** Heights along a line of stations: a bank fades out before anything it must leave free. */
export function crest(free:readonly boolean[],high:(i:number)=>number,openStart=false,openEnd=false){
  const n=free.length,gap=new Array<number>(n)
  let d=openStart?Infinity:0
  for(let i=0;i<n;i++)gap[i]=d=free[i]?d+pitch:0
  d=openEnd?Infinity:0
  for(let i=n-1;i>=0;i--){d=free[i]?d+pitch:0;gap[i]=Math.min(gap[i],d)}
  return gap.map((g,i)=>g>0?high(i)*smooth((g-pitch*.5)/2.6):0)
}

export function snowdrifts(world:World,taken:(x:number,z:number,r:number)=>boolean){
  const group=new T.Group(),tiles=new Map<number,Tile>(),eyeAt={value:new T.Vector2()}
  group.name='Snowdrifts'
  const material=ownSnow(new T.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:0}))
  material.customProgramCacheKey=()=>'snowdrift'
  material.onBeforeCompile=s=>{
    s.uniforms.eyeAt=eyeAt
    // A bank grows out of the ground in the distance, so nothing pops up.
    s.vertexShader='attribute float rise;uniform vec2 eyeAt;varying vec3 driftAt;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.y-=rise*smoothstep(${(reach*.62).toFixed(1)},${reach.toFixed(1)},distance(position.xz,eyeAt));
      driftAt=position;`)
    s.fragmentShader='varying vec3 driftAt;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      {
        float close=1.-smoothstep(14.,45.,length(vViewPosition));
        if(close>0.){
          vec2 p=driftAt.xz+driftAt.y*vec2(.7,.4),e=vec2(.07,0.);
          #define CLOD(q) (.6*snowNoise((q)*2.7)+.28*snowNoise((q)*7.9)+.1*snowNoise((q)*21.))
          float h=CLOD(p);
          normal=normalize(normal+mat3(viewMatrix)*vec3(h-CLOD(p+e),0.,h-CLOD(p+e.yx))*(1.9*close));
        }
      }`)
  }
  const floor=(x:number,z:number)=>{
    // The drawn ground is a 4 m mesh. Stand on whichever of the two is higher.
    const i=Math.floor(x/terrainStep)*terrainStep,j=Math.floor(z/terrainStep)*terrainStep
    return Math.max(world.ground(x,z),terrainY(x-i,z-j,1,k=>world.height(i+k%2*terrainStep,j+Math.floor(k/2)*terrainStep)))
  }

  // What must stay free: doors, crossings, stops, kiosks, benches, other roads
  // and the middle of every path that people of the game walk on.
  function clearance(mid:Point,far:number,own:Edge|undefined):Clear{
    const paths=footPaths(world,mid,far).filter(e=>e!==own&&!(own&&(e as FootEdge).chain?.includes(own as FootEdge)))
    return (x,z,half)=>{
      if(world.wall(x,z,half*.6)||world.wet(x,z)||taken(x,z,half+.6))return false
      const c=world.near(x,z)
      for(const e of c.edges){
        if(e===own||own&&e.r===own.r)continue
        if(!isDrive(e.r)&&!isRail(e.r))continue
        if(distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+half+(e.r.bridge?1.5:.2))return false
      }
      for(const d of c.walks){
        if(distance([x,z],d.p)<2.1+half)return false
        if(d.to&&distance([x,z],nearest(x,z,d.p,d.to))<.9+half)return false
      }
      for(const k of c.crossings)if(inCrossing(k,x,z,half+.5)||distance([x,z],k.center)<k.half+3.4+half&&Math.abs((x-k.center[0])*k.dx+(z-k.center[1])*k.dz)<2.4+half)return false
      for(const d of c.covers){
        const room=d.kind==='kiosk'?kioskSize(d).width/2+1.4:d.kind==='bus_stop'||d.kind==='shelter'?6:1.2
        if(d.p.some(p=>distance([x,z],p)<room+half))return false
      }
      if(c.items.some(i=>i.type!=='shop'&&distance(i.p,[x,z])<1.1+half))return false
      return paths.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>Math.min(.95,e.r.w/2)+half)
    }
  }

  function* build(tile:Tile):Generator<void,void>{
    const at:number[]=[],rise:number[]=[],colour:number[]=[],index:number[]=[]
    const cell=world.at(tile.x/size,tile.z/size),mine=(x:number,z:number)=>x>=tile.x&&x<tile.x+size&&z>=tile.z&&z<tile.z+size
    const vertex=(x:number,y:number,z:number,up:number,soil:number)=>{
      at.push(x,y,z);rise.push(up)
      // Thrown up from the road it carries sand and soot at the foot.
      // Hollows and the foot see less of the sky, which an overcast day needs.
      const k=(.86+.14*lump(x*.7,z*.7))*(.8+.2*smooth(up/.6))
      colour.push(k*(.80-.36*soil),k*(.845-.41*soil),k*(.91-.46*soil))
    }
    const remember=(b:Bank)=>{
      const id=key(Math.floor(b.x/4),Math.floor(b.z/4)),list=tile.grid.get(id)
      if(list)list.push(b);else tile.grid.set(id,[b])
    }
    function* bank(a:Point,b:Point,side:number,offset:number,halves:readonly number[],high:(x:number,z:number)=>number,soot:number,clear:Clear,openStart:boolean,openEnd:boolean){
      const long=distance(a,b),n=Math.max(2,Math.round(long/pitch))
      if(long<3)return
      const ux=(b[0]-a[0])/long,uz=(b[1]-a[1])/long,vx=-uz*side,vz=ux*side
      const spots:{x:number;z:number;half:number}[]=[],free:boolean[]=[]
      for(let i=0;i<=n;i++){
        const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n
        const half=halves.find(h=>clear(x+vx*(offset+h),z+vz*(offset+h),h))
        free.push(half!==undefined);spots.push({x,z,half:half??halves.at(-1)!})
        if(i%4===3)yield
      }
      // A width changes over a few metres, not at a corner.
      const wide=spots.map((_,i)=>{let s=0,k=0;for(let j=Math.max(0,i-2);j<=Math.min(n,i+2);j++){s+=spots[j].half;k++}return Math.min(s/k,spots[i].half*1.15)})
      const tops=crest(free,i=>high(spots[i].x,spots[i].z)*Math.min(1,.35+.6*wide[i]),openStart,openEnd)
      let last=-1
      for(let i=0;i<=n;i++){
        if(!(tops[i]>0||tops[i-1]>0||tops[i+1]>0)){last=-1;continue}
        const {x,z}=spots[i],h=wide[i]*(.74+.36*lump(x*.38+5,z*.38)),base=at.length/3
        const swing=(lump(x*.45+9,z*.45)-.5)*.55*h,ragged=(lump(x*.8+31,z*.8)-.3)*.22
        const ground=[-1,0,1].map(u=>floor(x+vx*(offset+h+u*h),z+vz*(offset+h+u*h)))
        for(const u of ribs){
          const o=offset+h+u*h+swing*(1-u*u)+(u<0?ragged*-u:0),px=x+vx*o,pz=z+vz*o
          const y=u<0?ground[1]+(ground[0]-ground[1])*-u:ground[1]+(ground[2]-ground[1])*u
          // Steeper towards the road, where the blade cut it.
          const shape=(1-Math.abs(u)**2.4)*(1-.16*u)
          const up=tops[i]*shape*(.56+.55*lump(px*1.15,pz*1.15)+.3*lump(px*2.7+7,pz*2.7))
          const edge=Math.abs(u)===1
          vertex(px,y+(edge?-.06:up),pz,edge?0:up+.06,soot*smooth((.35-u)*.8)*(.45+.55*lump(px*2.1,pz*2.1)))
        }
        if(last>=0)for(let k=0;k<ribs.length-1;k++){
          const p=last+k,q=base+k
          if(side>0)index.push(p,p+1,q,p+1,q+1,q)
          else index.push(p,q,p+1,p+1,q,q+1)
        }
        last=base
        if(tops[i]>.12)remember({x:x+vx*(offset+h),z:z+vz*(offset+h),half:h,high:tops[i]})
        if(i%6===5)yield
      }
    }
    function heap(x:number,z:number,r:number,high:number){
      const rings=[0,.2,.4,.6,.8,1],around=16,base=at.length/3,y0=floor(x,z)
      for(const t of rings)for(let k=0;k<(t?around:1);k++){
        const a=k/around*2*Math.PI,wob=t?.7+.55*lump(x+Math.cos(a)*1.7,z+Math.sin(a)*1.7):1
        const px=x+Math.cos(a)*r*t*wob,pz=z+Math.sin(a)*r*t*wob,edge=t===1
        const up=high*(1-t**1.7)*(.6+.5*lump(px*1.2,pz*1.2)+.34*lump(px*2.8+7,pz*2.8))
        vertex(px,(t>.5?floor(px,pz):y0)+(edge?-.06:up),pz,edge?0:up+.06,.12*lump(px*2,pz*2))
      }
      for(let k=0;k<around;k++){
        const n=(k+1)%around
        index.push(base,base+1+n,base+1+k)
        for(let q=0;q<rings.length-2;q++){
          const a=base+1+q*around
          index.push(a+k,a+n,a+around+k,a+n,a+around+n,a+around+k)
        }
      }
      remember({x,z,half:r*.8,high})
    }
    // Most outer streets have no mapped pavement, only the strip people walk on.
    const strips=footPaths(world,[tile.x+size/2,tile.z+size/2],size*.75).filter(e=>e.source==='verge'||e.source==='block')
    yield
    for(const e of [...cell.edges,...strips]){
      const mx=(e.a[0]+e.b[0])/2,mz=(e.a[1]+e.b[1])/2
      if(e.r.bridge||!mine(mx,mz)||isRail(e.r))continue
      const road=isDrive(e.r),mid:Point=[mx,mz]
      if(!road&&!(publicPath(e.r)&&e.len>4))continue
      const clear=clearance(mid,e.len/2+7,e),first=e.start<.05,final=e.start+e.len>e.total-.05
      yield
      for(const side of [-1,1]){
        if(road){
          const big=e.r.w>=6.5,{a,b}=kerbRun(e,side)
          yield* bank(a,b,side,-.32,big?[1.25,.9,.6]:[.85,.55],
            (x,z)=>big?.72+.85*lump(x*.16,z*.16):.55+.6*lump(x*.2+40,z*.2),1,clear,!first,!final)
        }else{
          const w=Math.min(e.r.w,6)/2,ux=(e.b[0]-e.a[0])/e.len,uz=(e.b[1]-e.a[1])/e.len
          const move=(p:Point):Point=>[p[0]-uz*side*w,p[1]+ux*side*w]
          yield* bank(move(e.a),move(e.b),side,.05,[1.45,1,.55],(x,z)=>.24+1.05*lump(x*.17+80,z*.17)**1.3,.12,clear,!first,!final)
          // Every so often the shovels piled it up.
          for(let s=9;s<e.len-4;s+=17){
            const x=e.a[0]+ux*s,z=e.a[1]+uz*s,n=lattice(Math.round(x*3),Math.round(z*3)+side)
            if(n>.42)continue
            const r=1.3+2.6*n,o=side*(w+r+.9),px=x-uz*o,pz=z+ux*o
            if(clear(px,pz,r*1.1))heap(px,pz,r,r*(.55+.5*n))
            yield
          }
        }
      }
    }
    yield
    // Bin yards and stalls get a heap where the yardman tips his sledge.
    for(const d of cell.details)if(d.kind==='waste_disposal'&&mine(...d.p[0])){
      const place=frame(d),[x,z]=place(4.6,0)
      if(clearance([x,z],6,undefined)(x,z,1.7))heap(x,z,1.9,1.25)
    }
    if(!index.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(at,3))
    g.setAttribute('rise',new T.Float32BufferAttribute(rise,1))
    g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
    g.setIndex(index)
    yield
    g.computeVertexNormals();g.computeBoundingSphere()
    const mesh=tile.mesh=new T.Mesh(g,material)
    mesh.name='Snowdrift';mesh.receiveShadow=true
    mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    group.add(mesh)
  }

  let job:Generator<void,void>|undefined,cx=NaN,cz=NaN
  const wanted:Tile[]=[]
  function around(x:number,z:number){
    if(Math.hypot(x-cx,z-cz)<12)return
    cx=x;cz=z;wanted.length=0
    const gap=(t:Tile)=>Math.hypot(Math.max(t.x-x,0,x-t.x-size),Math.max(t.z-z,0,z-t.z-size))
    const [w,n,e,s]=world.city.bounds
    for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++)for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++){
      const id=key(i,j),t:Tile={id,x:i*size,z:j*size,grid:new Map()}
      if(tiles.has(id)||t.x+size<w||t.x>e||t.z+size<n||t.z>s||gap(t)>reach)continue
      wanted.push(t)
    }
    wanted.sort((a,b)=>gap(a)-gap(b))
    for(const [id,t] of tiles)if(gap(t)>reach+size){
      if(t.mesh){group.remove(t.mesh);t.mesh.geometry.dispose()}
      tiles.delete(id)
    }
  }
  return {group,
    get busy(){return !!job||wanted.length>0},
    frame(eye:{x:number;z:number},ms=device.mobile?.8:1.5){
      eyeAt.value.set(eye.x,eye.z)
      around(eye.x,eye.z)
      if(!job&&wanted.length){const t=wanted.shift()!;tiles.set(t.id,t);job=build(t)}
      if(job&&runFor(job,ms))job=undefined
    },
    /** How deep somebody standing here is in a drift, in metres. */
    depth(x:number,z:number){
      let deep=0
      for(const t of tiles.values()){
        if(x<t.x-size||x>t.x+2*size||z<t.z-size||z>t.z+2*size)continue
        const i=Math.floor(x/4),j=Math.floor(z/4)
        for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)for(const s of t.grid.get(key(a,b))??[]){
          const d=Math.hypot(s.x-x,s.z-z)/s.half
          if(d<1)deep=Math.max(deep,s.high*(1-d*d))
        }
      }
      return deep
    }}
}
