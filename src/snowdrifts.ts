import * as T from 'three'
import {device} from './deviceProfile.ts'
import {inCrossing} from './crossings.ts'
import {footPaths,publicPath,type FootEdge} from './footPaths.ts'
import {distance,distSegSq,isDrive,isRail,key,size,type Edge,type World} from './geography.ts'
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
const pitch=1.2,ribs=device.mobile?[-1,-.62,-.08,.55,1]:[-1,-.72,-.4,-.05,.32,.68,1]
const reach=device.mobile?56:88
// Beyond `sharp` a patch draws every second station and rib of the same
// vertices, a quarter of the triangles. Nothing gets lower, only plainer.
const patch=16,sharp=device.mobile?18:30
type Patch={x:number;z:number;fine:number[];plain:number[]}
type Bank={x:number;z:number;half:number;high:number}
type Tile={id:number;x:number;z:number;mesh?:T.Mesh<T.BufferGeometry>;patches:Patch[];look:string;grid:Map<number,Bank[]>}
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
  for(let i=0;i<n;i++)gap[i]=d=free[i]?d+1:0
  d=openEnd?Infinity:0
  for(let i=n-1;i>=0;i--){d=free[i]?d+1:0;gap[i]=Math.min(gap[i],d)}
  // A way can continue across a tile, a bend or a blocked stretch without
  // a matching mesh. Ground both ends even when the next station stays tall.
  return gap.map((g,i)=>i>0&&i<n-1&&g>0?high(i)*smooth((g-.5)/2.6):0)
}

// A plough leaves low stretches between heaps. Sample at the kerb, so
// both interaction depth and every mesh LOD follow the same crest.
export function ploughHeight(x:number,z:number,big:boolean){
  const pile=lump(x*.11+19,z*.11)
  const broken=lump(x*.34,z*.34+8)
  return (big?1.15:.86)*(.12+.88*smooth((pile-.22)*1.8))*(.65+.55*broken)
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
      if(underRoof(driftAt))discard;
      {
        float close=1.-smoothstep(14.,45.,length(vViewPosition));
        if(close>0.&&snowRule.w<.5){
          vec2 p=driftAt.xz+driftAt.y*vec2(.7,.4);
          vec2 slope=.21*snowGradient(p*2.7)+.22*snowGradient(p*7.9);
          slope+=.085*snowGradient(p*21.)*close;
          normal=normalize(normal-mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*close);
        }
      }`)
  }
  const floor=(x:number,z:number,hem=false)=>{
    // Sink the perimeter into the drawn terrain even if collision is higher.
    const i=Math.floor(x/terrainStep)*terrainStep,j=Math.floor(z/terrainStep)*terrainStep
    const drawn=terrainY(x-i,z-j,1,k=>world.height(i+k%2*terrainStep,j+Math.floor(k/2)*terrainStep))
    return hem?drawn:Math.max(world.ground(x,z),drawn)
  }

  // What must stay free: doors, crossings, stops, kiosks, benches, other roads
  // and the middle of every path that people of the game walk on.
  function clearance(mid:Point,far:number,own:Edge|undefined,nearby=footPaths(world,mid,far)):Clear{
    // A tile shares one path query. Prune that list once per run, then
    // reject blocked widths before the more expensive wall and water tests.
    const paths=nearby.filter(e=>e!==own&&!(own&&e.chain?.includes(own as FootEdge))&&
      distSegSq(mid[0],mid[1],e.a,e.b)<(far+16)**2)
    return (x,z,half)=>{
      for(const e of paths)if(distSegSq(x,z,e.a,e.b)<=(Math.min(.95,e.r.w/2)+half)**2)return false
      const c=world.near(x,z)
      for(const e of c.edges){
        if(e===own||own&&e.r===own.r)continue
        if(!isDrive(e.r)&&!isRail(e.r))continue
        if(distSegSq(x,z,e.a,e.b)<(e.r.w/2+half+(e.r.bridge?1.5:.2))**2)return false
      }
      for(const d of c.walks){
        if((x-d.p[0])**2+(z-d.p[1])**2<(2.1+half)**2)return false
        if(d.to&&distSegSq(x,z,d.p,d.to)<(.9+half)**2)return false
      }
      for(const k of c.crossings)if(inCrossing(k,x,z,half+.5)||(x-k.center[0])**2+(z-k.center[1])**2<(k.half+3.4+half)**2&&Math.abs((x-k.center[0])*k.dx+(z-k.center[1])*k.dz)<2.4+half)return false
      for(const d of c.covers){
        const room=d.kind==='kiosk'?kioskSize(d).width/2+1.4:d.kind==='bus_stop'||d.kind==='shelter'?6:1.2
        for(const p of d.p)if((x-p[0])**2+(z-p[1])**2<(room+half)**2)return false
      }
      for(const i of c.items)if(i.type!=='shop'&&(i.p[0]-x)**2+(i.p[1]-z)**2<(1.1+half)**2)return false
      return !world.wall(x,z,half*.6)&&!world.wet(x,z)&&!taken(x,z,half+.6)
    }
  }

  function* build(tile:Tile):Generator<void,void>{
    const at:number[]=[],rise:number[]=[],colour:number[]=[],patches=new Map<number,Patch>()
    const cell=world.at(tile.x/size,tile.z/size),mine=(x:number,z:number)=>x>=tile.x&&x<tile.x+size&&z>=tile.z&&z<tile.z+size
    const patchAt=(x:number,z:number)=>{
      const i=Math.floor(x/patch),j=Math.floor(z/patch),id=key(i,j)
      let p=patches.get(id)
      if(!p)patches.set(id,p={x:(i+.5)*patch,z:(j+.5)*patch,fine:[],plain:[]})
      return p
    }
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
      const quads=(into:number[],from:number,to:number,step:number)=>{
        for(let k=0;k<ribs.length-1;k+=step){
          const p=from+k,q=to+k
          if(side>0)into.push(p,p+step,q,p+step,q+step,q)
          else into.push(p,q,p+step,p+step,q,q+step)
        }
      }
      // `pair` is the last station the plain look also draws.
      let last=-1,pair=-1,into=patchAt(...a)
      const finish=()=>{if(pair!==last)quads(into.plain,pair,last,2);pair=last=-1}
      for(let i=0;i<=n;i++){
        if(!(tops[i]>0||tops[i-1]>0||tops[i+1]>0)){finish();continue}
        const {x,z}=spots[i],h=wide[i]*(.74+.36*lump(x*.38+5,z*.38)),base=at.length/3
        const swing=(lump(x*.45+9,z*.45)-.5)*.55*h,ragged=(lump(x*.8+31,z*.8)-.3)*.22
        const start=offset+ragged,end=offset+2*h
        const left=floor(x+vx*start,z+vz*start,true),right=floor(x+vx*end,z+vz*end,true)
        const centre=floor(x+vx*(offset+h),z+vz*(offset+h))
        for(const u of ribs){
          const o=offset+h+u*h+swing*(1-u*u)+(u<0?ragged*-u:0),px=x+vx*o,pz=z+vz*o
          const y=centre+((u<0?left:right)-centre)*Math.abs(u)
          // Steeper towards the road, where the blade cut it.
          const shape=(1-Math.abs(u)**2.4)*(1-.16*u)
          const up=tops[i]*shape*(.56+.55*lump(px*1.15,pz*1.15)+.3*lump(px*2.7+7,pz*2.7))
          const edge=Math.abs(u)===1||!tops[i]
          const baseY=!tops[i]&&Math.abs(u)<1?floor(px,pz,true):y
          vertex(px,baseY+(edge?-.08:up),pz,edge?0:up+.08,soot*smooth((.35-u)*.8)*(.45+.55*lump(px*2.1,pz*2.1)))
        }
        if(last<0){pair=base;into=patchAt(x,z)}
        else{
          quads(into.fine,last,base,1)
          if(last!==pair){
            quads(into.plain,pair,base,2)
            const next=patchAt(x,z)
            // At a patch boundary one side may skip every other rib.
            // Put the shared intermediate vertices on the coarse edges.
            if(next!==into)for(let k=1;k<ribs.length;k+=2){
              const v=base+k
              for(let j=v*3;j<v*3+3;j++)at[j]=(at[j-3]+at[j+3])*.5
              rise[v]=(rise[v-1]+rise[v+1])*.5
            }
            pair=base;into=next
          }
        }
        last=base
        if(tops[i]>.12)remember({x:x+vx*(offset+h),z:z+vz*(offset+h),half:h,high:tops[i]})
        if(i%6===5)yield
      }
      finish()
    }
    function heap(x:number,z:number,r:number,high:number){
      const shallow=high<.2,rings=shallow?[0,.48,1]:[0,.2,.4,.6,.8,1],around=shallow?8:16,base=at.length/3,y0=floor(x,z)
      for(const t of rings)for(let k=0;k<(t?around:1);k++){
        const a=k/around*2*Math.PI,wob=t?.7+.55*lump(x+Math.cos(a)*1.7,z+Math.sin(a)*1.7):1
        const across=Math.cos(a)*r*t*wob,along=Math.sin(a)*r*t*wob
        const px=x+(shallow?.86*across+.24*along:across),pz=z+(shallow?-.51*across+.41*along:along),edge=t===1
        const up=high*(1-t**1.7)*(.6+.5*lump(px*1.2,pz*1.2)+.34*lump(px*2.8+7,pz*2.8))
        vertex(px,(t>.5?floor(px,pz,edge):y0)+(edge?-.06:up),pz,edge?0:up+.06,.12*lump(px*2,pz*2))
      }
      const into=patchAt(x,z),cover=(out:number[],show:readonly number[],step:number)=>{
        for(let k=0;k<around;k+=step){
          const n=(k+step)%around,at=(ring:number,k:number)=>base+1+(ring-1)*around+k
          out.push(base,at(show[0],n),at(show[0],k))
          for(let q=0;q<show.length-1;q++){
            const [p,o]=[show[q],show[q+1]]
            out.push(at(p,k),at(p,n),at(o,k),at(p,n),at(o,n),at(o,k))
          }
        }
      }
      if(shallow){cover(into.fine,[1,2],1);cover(into.plain,[2],2);return}
      cover(into.fine,[1,2,3,4,5],1);cover(into.plain,[2,4,5],2)
      remember({x,z,half:r*.8,high})
    }
    // Most outer streets have no mapped pavement, only the strip people walk on.
    const middle:Point=[tile.x+size/2,tile.z+size/2],paths=footPaths(world,middle,size*.75)
    const strips=paths.filter(e=>e.source==='verge'||e.source==='block')
    yield
    for(const e of [...cell.edges,...strips]){
      const mx=(e.a[0]+e.b[0])/2,mz=(e.a[1]+e.b[1])/2
      if(e.r.bridge||!mine(mx,mz)||isRail(e.r))continue
      const road=isDrive(e.r),mid:Point=[mx,mz]
      if(!road&&!(publicPath(e.r)&&e.len>4))continue
      const far=e.len/2+7
      const local=distance(mid,middle)+far<=size*.75
      const clear=clearance(mid,far,e,local?paths:undefined),first=e.start<.05,final=e.start+e.len>e.total-.05
      yield
      for(const side of [-1,1]){
        if(road){
          const big=e.r.w>=6.5,{a,b}=kerbRun(e,side)
          yield* bank(a,b,side,-.32,big?[1.25,.9,.6]:[.85,.55],
            (x,z)=>ploughHeight(x,z,big),1,clear,!first,!final)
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
    // Low wind lips break up open ground. Keep them out of travel lanes
    // and below wading depth. Reuse the tile's path search and LOD mesh.
    const free=clearance(middle,size*.75,undefined,paths)
    for(let i=0;i<(device.mobile?32:64);i++){
      const x=tile.x+4+(size-8)*lattice(tile.x+i,tile.z+41),z=tile.z+4+(size-8)*lattice(tile.x-17,tile.z+i)
      const r=1.25+lump(x,z)*1.4
      if(free(x,z,r*1.26))heap(x,z,r,.07+.12*lump(x+5,z))
      if(i%4===3)yield
    }
    if(!at.length)return
    tile.patches=[...patches.values()]
    const index=tile.patches.flatMap(p=>p.fine)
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
    thin(tile)
    group.add(mesh)
  }

  // Which triangles of a tile are drawn from where the camera stands.
  function thin(t:Tile){
    if(!t.mesh)return false
    const {x,y:z}=eyeAt.value
    const level=t.patches.map(p=>{const d=Math.hypot(p.x-x,p.z-z)-patch*.71;return d>reach?0:d>sharp?1:2})
    const look=level.join('')
    if(look===t.look)return false
    t.look=look
    const index=t.mesh.geometry.index!,to=index.array
    let n=0
    t.patches.forEach((p,i)=>{if(level[i])for(const v of level[i]>1?p.fine:p.plain)to[n++]=v})
    t.mesh.geometry.setDrawRange(0,n);t.mesh.visible=n>0
    index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true
    return true
  }

  let job:Generator<void,void>|undefined,stale:Tile[]=[],tx=NaN,tz=NaN,cx=NaN,cz=NaN
  const wanted:Tile[]=[]
  function around(x:number,z:number){
    if(Math.hypot(x-cx,z-cz)<12)return
    cx=x;cz=z;wanted.length=0
    const gap=(t:Tile)=>Math.hypot(Math.max(t.x-x,0,x-t.x-size),Math.max(t.z-z,0,z-t.z-size))
    const [w,n,e,s]=world.city.bounds
    for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++)for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++){
      const id=key(i,j),t:Tile={id,x:i*size,z:j*size,patches:[],look:'',grid:new Map()}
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
    get busy(){return !!job||wanted.length>0||stale.length>0},
    frame(eye:{x:number;z:number},ms=device.mobile?.8:1.5){
      eyeAt.value.set(eye.x,eye.z)
      around(eye.x,eye.z)
      if(!job&&wanted.length){const t=wanted.shift()!;tiles.set(t.id,t);job=build(t)}
      if(job&&runFor(job,ms))job=undefined
      if(!stale.length&&!(Math.hypot(eye.x-tx,eye.z-tz)<5)){tx=eye.x;tz=eye.z;stale=[...tiles.values()]}
      // One upload a frame.
      while(stale.length&&!thin(stale.pop()!));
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
