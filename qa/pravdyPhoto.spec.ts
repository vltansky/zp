import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {Color,type Mesh} from 'three'
import {distance,inside} from '../src/geography.ts'
import {porches} from '../src/entrances.ts'
import {HOME,quarterColors} from '../src/profiles.ts'
import type {Point,Building} from '../src/types.ts'
import type {Batches} from '../src/masonry.ts'

const {world}=surveyWorld
const bundle=await build({stdin:{contents:`
  export {Face,batches} from './src/masonry.ts'
  export {planting} from './src/beds.ts'
  export {porch} from './src/terrace.ts'
  export {place} from './src/places/pravdy6.ts'
  export {pair} from './src/laneWindows.ts'
  export {homeFace} from './src/house.ts'
  export {buildBuildings} from './src/buildings.ts'`,resolveDir:process.cwd()},bundle:true,
  write:false,platform:'node',format:'esm',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {Face,batches,place,homeFace,buildBuildings,planting,porch,pair}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

// Find similar paired wings independently of the rendering profiles and
// address spelling. The sides come from the OSM outline, in either direction.
function outline({p}:Building){
  if(p.length!==6)return false
  const edges=p.map((a,i)=>distance(a,p[(i+1)%p.length])).sort((a,b)=>a-b)
  return [12,12,23,35,36,48].every((s,i)=>Math.abs(Math.round(edges[i])-s)<=3)
}
const family=world.city.buildings.filter(outline)
const home=family.find(b=>b.id===138150860)!
const [a,b]=[home.p[5],home.p[4]]
const length=distance(a,b),u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
const arch=2.2+(length-4.4)/3
const windowAt=arch+(length-4.4)/12
const lane:Batches=batches()
// The July 2015 view: a shelf under the left of the two windows over the balcony.
const shelfAt=length/2-pair.offset
homeFace(new Face(a,b,lane),0,3.55,()=>0)

function panels(batch:Batches['plain'],origin=a,dx0=u,dz0=v){
  const p=batch.positions,rows=[]
  for(let i=0;i<p.length;i+=12){
    const x=p[i]-origin[0],z=p[i+2]-origin[1]
    const dx=p[i+3]-p[i],dz=p[i+5]-p[i+2]
    const along=x*dx0+z*dz0,width=dx*dx0+dz*dz0
    const h=p[i+7]-p[i+1]
    if(width<=0||h<=0||Math.abs(dx*dz0-dz*dx0)>.0001)continue
    rows.push({x:along+width/2,y:p[i+1],d:z*dx0-x*dz0,w:width,h,red:batch.colors[i],blue:batch.colors[i+2]})
  }
  return rows
}

const iris=new Color(0xbac280)
function catEyes(mesh:Mesh){
  const {position,color}=mesh.geometry.attributes
  const eyes:Point[]=[]
  for(let i=0;i<position.count;i++){
    if(Math.abs(color.getX(i)-iris.r)>1e-6||Math.abs(color.getY(i)-iris.g)>1e-6||Math.abs(color.getZ(i)-iris.b)>1e-6)continue
    const x=position.getX(i)-a[0],z=position.getZ(i)-a[1]
    eyes.push([x*u+z*v,z*u-x*v])
  }
  return eyes
}

test('all matching L blocks render once per level and retain their physical walls',()=>{
  const confirmed=new Set([HOME,...quarterColors.keys()])
  const unresolved=new Set([138150861,138219151])
  assert.deepEqual(new Set(family.filter(b=>b.levels===3).map(b=>b.id)),new Set([...confirmed,...unresolved]))
  for(const building of family){
    const {id,p}=building
    if(id===378284034)assert.equal(building.levels,undefined) // no mapped floor count
    else if(!confirmed.has(id)&&!unresolved.has(id))assert.equal(building.levels,5)
    assert.equal([...world.cells.values()].filter(c=>c.buildings.includes(building)).length,1)
    const q:Point=[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2]
    const interior=p.map(([x,z]):Point=>[q[0]*.9+x*.1,q[1]*.9+z*.1]).find(t=>inside(...t,p))
    assert.ok(interior&&world.wall(...interior,.08),String(id))
    for(const lod of [0,1,2]){
      const group=buildBuildings([building],world.height,lod,world.doors)
      const geometry=group.children.filter((m:{isMesh:boolean})=>m.isMesh)
      // Wall and plinth may sit in separate materials, so count them together.
      assert.ok(geometry.reduce((n:number,m:{geometry:{attributes:{position:{count:number}}}})=>n+m.geometry.attributes.position.count,0)>40,String(id))
      assert.equal(geometry.some((m:{material:{name:string}})=>m.material.name==='leaves'),id===HOME)
      const eyes=geometry.flatMap(catEyes)
      if(id!==HOME){
        assert.equal(eyes.length,0,`${id} LOD ${lod}`)
        continue
      }
      // Check two distinct irises at the expected spacing without assuming
      // the same tessellation on the fine and distant meshes.
      for(const center of [-.231,-.155]){
        const iris=eyes.map(([along])=>along-shelfAt-center).filter(d=>Math.abs(d)<.025)
        assert.ok(Math.min(...iris)<-.012&&Math.max(...iris)>.012,`iris ${center} LOD ${lod}`)
      }
      for(const [along,outward] of eyes){
        assert.ok(Math.abs(along-shelfAt+.193)<.067&&outward>.52&&outward<.59)
        assert.equal(world.wall(a[0]+along*u-outward*v,a[1]+along*v+outward*u,.1),false)
      }
    }
  }
})

test('the tabby rests both paws over the lip and retains its tufted silhouette within the facade budget',()=>{
  const [,hooks]=[...place.buildings][0]
  for(const lod of [0,1,2]){
    const mesh:Batches=batches()
    hooks.facade({b:mesh,building:home,ring:[a,b],y:0,top:11.31,lod})
    const {positions:p,indices}=mesh.plain
    assert.ok(indices.length/3<(lod===0?12000:4000))
    const paws=[false,false],ears=[false,false]
    for(let i=0;i<p.length;i+=3){
      const x=p[i]-a[0],z=p[i+2]-a[1],d=z*u-x*v
      const offset=x*u+z*v-shelfAt+.32,h=p[i+1]-8.49
      if(d>.59&&h<0&&h>-.025&&offset>.05&&offset<.25)paws[Number(offset>.15)]=true
      if(d>.4&&h>.437&&h<.49)ears[Number(offset>.14)]=true
    }
    assert.deepEqual(paws,[true,true],`paws LOD ${lod}`)
    assert.deepEqual(ears,[true,true],`ears LOD ${lod}`)
  }
})

test('the ivy arch has one grille with matching top and bottom rails, no doubled upright grid',()=>{
  const bars=panels(lane.plain).filter(t=>Math.abs(t.x-arch)<1.52&&t.d>.14&&t.w<.04&&t.y>1.36&&t.y<1.92&&t.h>1.35)
  assert.ok(bars.length>=12&&bars.length<=20, String(bars.length))
  const xs=bars.map(t=>t.x).sort((a,b)=>a-b)
  for(let i=1;i<xs.length;i++)assert.ok(xs[i]-xs[i-1]>.12)
  const rails=panels(lane.plain).filter(t=>Math.abs(t.x-arch)<.02&&t.d>.22&&t.w>2.72&&t.h<.087)
  for(const bar of bars){
    assert.ok(rails.some(t=>Math.abs(t.y-bar.y)<.068))
    assert.ok(rails.some(t=>Math.abs(t.y-bar.y-bar.h)<.068))
  }
})

test('the lane has a rendered base, deep lower grille and distinct upper timber casement',()=>{
  const base=panels(lane.paint).find(t=>t.w>25&&t.y<.1&&t.y+t.h>.72)
  assert.ok(base&&base.d>.01)
  const stack=panels(lane.plain).filter(t=>Math.abs(t.x-windowAt)<.9)
  assert.ok(stack.some(t=>t.y>8&&t.h>1.42&&t.w<.11&&t.red<.2))
  assert.ok(stack.some(t=>t.y>1.3&&t.y<2&&t.h>1.36&&t.w<.11&&t.d>.16))
})

test('the bay over the white balcony has two narrow windows aligned with the pair below',()=>{
  const column=(low:number,high:number)=>panels(lane.glass)
    .filter(t=>Math.abs(t.x-length/2)<1.3&&t.y>low&&t.y<high&&t.d<.1).sort((a,b)=>a.x-b.x)
  const upper=column(8,10),lower=column(1.4,2.5)
  assert.equal(upper.length,2)
  assert.equal(lower.length,2)
  for(const [i,pane] of upper.entries()){
    assert.ok(Math.abs(pane.x-lower[i].x)<.02)
    assert.ok(Math.abs(pane.y-8.48)<.001&&pane.w<.9)
  }
})

test('the iron shelf hangs under the left window only and stays clear of the right one',()=>{
  const [,hooks]=[...place.buildings][0]
  const mesh:Batches=batches()
  hooks.facade({b:mesh,building:home,ring:[a,b],y:0,top:11.31,lod:0})
  const rows=panels(mesh.plain)
  const board=rows.filter(t=>t.d>.54&&t.w>.9&&t.h>.08&&t.red>t.blue)
  assert.equal(board.length,1)
  assert.ok(Math.abs(board[0].x-shelfAt)<.01&&board[0].y+board[0].h<8.5)
  const p=mesh.plain.positions
  for(let i=0;i<p.length;i+=3){
    const along=(p[i]-a[0])*u+(p[i+2]-a[1])*v
    assert.ok(along<length/2+pair.offset-pair.width/2-.1)
  }
})

test('a curved reveal cannot sample the wall light atlas on only half its corners',()=>{
  const mesh:Batches=batches()
  const face=new Face(a,b,mesh),atlas=new Set<number>()
  face.wall={
    vertex:(buf:unknown,_x:number,_y:number,index:number)=>{if(buf===mesh.paint)atlas.add(index)},
    box:()=>{},
  }
  homeFace(face,0,3.55,()=>0)
  const mixed=[]
  for(let i=0;i<mesh.paint.positions.length;i+=12){
    const n=[0,3,6,9].filter(k=>atlas.has(i+k)).length
    if(n!==0&&n!==4)mixed.push(i)
  }
  assert.equal(mixed.length,0)
})

test('behind the ironwork the rear sash uprights terminate at a head rail',()=>{
  const trim=panels(lane.plain)
  const bars=trim.filter(t=>Math.abs(t.x-arch)<1.48&&t.y>1.55&&t.y<1.8&&t.d<.16&&t.w<.08&&t.h>1.4)
  assert.ok(bars.length>1)
  for(const post of bars){
    assert.ok(trim.some(t=>Math.abs(t.x-arch)<.1&&t.w>2.53&&t.d<.17&&Math.abs(t.y-post.y-post.h)<.08))
  }
})

test('the six short-wing sills keep a continuous line above the local footing, clear of the cable run',()=>{
  const start=home.p[2],end=home.p[1]
  const w=distance(start,end),dx=(end[0]-start[0])/w,dz=(end[1]-start[1])/w
  const mesh:Batches=batches(),face=new Face(start,end,mesh)
  const datum=home.p.reduce((sum,p)=>sum+world.height(...p),0)/home.p.length
  const footing=porches(1,w)[0].center*w
  const door=world.height(start[0]+dx*footing,start[1]+dz*footing)+.018
  homeFace(face,datum,3.55,world.height)
  const glass=panels(mesh.glass,start,dx,dz).filter(q=>q.y>datum+1&&q.y<datum+2.4&&q.w>1.1&&q.h>1.35)
  assert.equal(glass.length,6)
  const p=mesh.plain.positions
  for(const q of glass){
    assert.ok(q.y-door>=1.42&&q.y-door<1.64,String(q.y-door))
    for(let i=0;i<p.length;i+=3){
      const x=p[i]-start[0],z=p[i+2]-start[1],d=z*dx-x*dz
      if(d<.196||d>.226||Math.abs(q.x-x*dx-z*dz)>q.w*.43)continue
      assert.ok(p[i+1]<q.y+.08||p[i+1]>q.y+q.h-.025,'line through the glass')
    }
  }
})

function entryGeometry(edge:number,index:number){
  const w=edge===1?22.81:36.33,s=porches(edge,w)[index],mesh:Batches=batches()
  porch(new Face([0,0],[w,0],mesh),0,s,()=>-s.rise,56)
  return panels(mesh.plain,[0,0],1,0)
}

test('only the short wing carries the single blue announcement and the offset globe seen in the TV5 cover',()=>{
  for(const [edge,index] of [[0,0],[0,1],[1,0]]){
    const trim=entryGeometry(edge,index)
    const poster=trim.filter(t=>t.x<-.8&&t.w>.264&&t.w<.46&&t.h>.305&&t.h<.51&&t.blue>t.red*1.1)
    assert.equal(poster.length,edge===1?1:0)
    const mesh:Batches=batches(),w=edge===1?22.81:36.33
    porch(new Face([0,0],[w,0],mesh),0,porches(edge,w)[index],()=>0,56)
    const lights=mesh.plain.porches
    assert.equal(lights.length,1)
    assert.equal(lights[0].x<-.12,edge===1)
  }
})

test('the active leaf of the second door is hinged at its vertical seam opposite the grip',()=>{
  const trim=entryGeometry(0,0)
  const hinges=trim.filter(t=>t.x>.24&&t.x<.39&&t.w>.031&&t.w<.083&&t.d>.14&&t.h>.11&&t.h<.2)
  assert.ok(hinges.some(t=>t.y<.4)&&hinges.some(t=>t.y>1.46))
})

test('the horizontal service pipe passes under each low landing window',()=>{
  for(const [start,end] of [[home.p[2],home.p[1]],[home.p[1],home.p[0]]]){
    const w=distance(start,end),dx=(end[0]-start[0])/w,dz=(end[1]-start[1])/w
    const mesh:Batches=batches()
    homeFace(new Face(start,end,mesh),0,3.55,()=>0)
    const landings=panels(mesh.glass,start,dx,dz).filter(t=>t.y>3.91&&t.y<4.65&&t.w>1.29&&t.w<1.37)
    assert.equal(landings.length,w<30?1:2)
    const pipe=panels(mesh.plain,start,dx,dz).find(t=>t.w>w-.8&&t.y>3.55&&t.y<4.29&&t.d>.174)
    assert.ok(pipe)
    for(const pane of landings)assert.ok(pane.y>pipe.y+pipe.h+.04)
  }
})

test('the long downlead at the short entry is anchored below the poster',()=>{
  const trim=entryGeometry(1,0)
  const clips=trim.filter(t=>t.x<-.737&&t.x>-.82&&t.y<1.53&&t.d>.19&&t.w>.02&&t.w<.082)
  assert.ok(clips.some(t=>t.y<.7))
  assert.ok(clips.some(t=>t.y>1))
})

test('each tall school-side plant has a rooted stem visible from the lane and from the wall',()=>{
  const mesh:Batches=batches()
  planting(new Face([0,0],[48.17,0],mesh),()=>0)
  const roots=new Set<number>(),depths=new Set<number>(),p=mesh.plain.positions
  for(let i=0;i<p.length;i+=3){
    if(p[i+1]>=0||p[i+2]>3.52)continue
    roots.add(p[i])
    depths.add(p[i+2])
  }
  assert.ok(roots.size>320&&depths.size>240,roots.size+' / '+depths.size)
})

test('sunflower heads have a folded silhouette on both sides rather than a flat square',()=>{
  const mesh:Batches=batches()
  planting(new Face([0,0],[48.17,0],mesh),()=>0)
  const p=mesh.plain.positions,c=mesh.plain.colors
  let front=0,back=0,folded=0
  for(let i=0;i<p.length;i+=12){
    if(p[i]>5.5||p[i+1]<.35||c[i]<.55||c[i+1]<.2||c[i+2]>.13)continue
    const nz=(p[i+3]-p[i])*(p[i+7]-p[i+1])-(p[i+6]-p[i])*(p[i+4]-p[i+1])
    if(nz>0)front++
    if(nz<0)back++
    if(Math.abs(p[i+2]-p[i+8])>.001)folded++
  }
  assert.ok(front>100&&back>100&&folded>120,front+' / '+back+' / '+folded)
})

test('five glazed arches use cut glass up to the curve, preserving the open ivy arch',()=>{
  const streetStart=home.p[4],streetEnd=home.p[3]
  const w=distance(streetStart,streetEnd)
  const street:Batches=batches()
  homeFace(new Face(streetStart,streetEnd,street),0,3.55,()=>0)
  for(const [mesh,p,q,centres] of [
    [lane,a,b,[2.2,arch,2*arch-2.2,length-2.2]],
    [street,streetStart,streetEnd,[w/2-14.88,w/2+14.88]]
  ] as [Batches,Point,Point,number[]][]){
    const d=distance(p,q),u=(q[0]-p[0])/d,v=(q[1]-p[1])/d
    for(const x of centres){
      const g=mesh.glass.positions,ring=new Set<number>()
      for(let i=0;i<g.length;i+=3){
        const dx=(g[i]-p[0])*u+(g[i+2]-p[1])*v-x,dy=g[i+1]-5.51
        if(dy>.08&&Math.abs(Math.hypot(dx,dy)-1.48)<.056)ring.add(Math.round(dx*100))
      }
      if(mesh===lane&&Math.abs(x-arch)<.01)assert.equal(ring.size,0)
      else assert.ok(ring.size>=15,[x,ring.size].join(' '))
    }
  }
  const loggia=w/2+14.88
  const trim=panels(street.plain,streetStart,(streetEnd[0]-streetStart[0])/w,(streetEnd[1]-streetStart[1])/w)
  const white=trim.filter(t=>Math.abs(t.x-loggia)<1.54&&t.w<.12&&t.y>4.19&&t.h>.6&&t.y<5.56&&t.red>.58&&t.blue>.47)
  const boards=trim.filter(t=>Math.abs(t.x-loggia)<1.54&&t.y>3.53&&t.y<4.36&&t.w<.31&&t.h>.45&&t.red>t.blue*2)
  assert.ok(white.length>=4&&boards.length>=11)
})

test('the trellis has rounded woody stems and runners attached to the steel above each bed',()=>{
  const mesh:Batches=batches()
  homeFace(new Face([0,0],[17.85,14.2],mesh),0,3.55,()=>0)
  const u=17.85/Math.hypot(17.85,14.2),v=14.2/Math.hypot(17.85,14.2)
  const p=mesh.plain.positions
  for(const center of [1.18,6.36]){
    const depths=new Set<number>(),heights=new Set<number>()
    for(let i=0;i<p.length;i+=3){
      const x=p[i]*u+p[i+2]*v,d=p[i+2]*u-p[i]*v
      if(Math.abs(x-center)>.49||Math.abs(d-4.3)>.25)continue
      if(p[i+1]<1.9&&p[i+1]>.44)depths.add(Math.round(d*1000))
      if(p[i+1]>2.61&&p[i+1]<3.06)heights.add(Math.round(p[i+1]*1000))
    }
    assert.ok(depths.size>26&&heights.size>19,[center,depths.size,heights.size].join(' '))
  }
})

function localVertices(batch:Batches['plain']){
  const result=[],p=batch.positions
  for(let i=0;i<p.length;i+=3){
    const x=p[i]-a[0],z=p[i+2]-a[1]
    result.push({x:x*u+z*v-arch,d:z*u-x*v,y:p[i+1]-.89})
  }
  return result
}

test('each of the five narrow wicket heads carries a circular tie above its paired inner rods',()=>{
  const points=localVertices(lane.plain).filter(p=>p.y>2.16&&p.y<2.51&&p.d>.276&&p.d<.333)
  for(let i=-2;i<=2;i++){
    const center=i*.592
    const angles=new Set<number>()
    for(const p of points){
      const x=p.x-center,y=p.y-2.358,r=Math.hypot(x,y)
      if(r>.027&&r<.056)angles.add(Math.round(Math.atan2(y,x)*4))
    }
    assert.ok(angles.size>=10,[center,angles.size].join(' '))
  }
})

test('the white apron has raised diamonds below the lower rail, with isolated leaves over the grille',()=>{
  const points=localVertices(lane.plain).filter(p=>p.y>.023&&p.y<.57&&p.d>.305&&p.d<.355&&Math.abs(p.x)<1.49)
  assert.ok(new Set(points.map(p=>Math.round(p.x*25))).size>=10)
  const leaves=localVertices(lane.leaves).filter(p=>p.y>2.2&&p.y<2.64&&p.x>-.95&&p.x<.81&&p.d>.376)
  assert.ok(leaves.length>=18&&leaves.length<400,String(leaves.length))
})

test('the recessed slate glazing keeps the tree-line of the window atlas outside the lower sash',()=>{
  const g=lane.glass,p=localVertices(g)
  const v=p.flatMap(({x,d,y},i)=>Math.abs(x)<1.5&&y>.39&&y<2.67&&d>.035&&d<.099?[g.uvs[i*2+1]*4%1]:[])
  assert.ok(v.length>=4&&Math.min(...v)>.661&&Math.max(...v)<.918)
})

test('weathering interrupts the lane plinth below the ivy without spilling across the raised apron',()=>{
  const wear=localVertices(lane.paint).filter(p=>Math.abs(p.x)<1.56&&p.d>.021&&p.y<.04)
  assert.ok(wear.length>70&&wear.every(p=>p.d<.058))
  const edges=new Set(wear.map(p=>Math.round(p.y*100)))
  assert.ok(edges.size>18)
})

test('school wing carries faded rose render and cooler repairs without a second skin',()=>{
  const {positions:p,colors:c,indices}=lane.paint
  const wall=new Set<number>()
  let area=0,rose=0,grey=0
  for(let k=0;k<p.length;k+=3){
    const x=p[k]-a[0],z=p[k+2]-a[1]
    if(Math.abs(z*u-x*v)>1e-5||p[k+1]<.83)continue
    wall.add(k/3)
    if(c[k]>c[k+2]*1.75)rose++
    if(c[k]<c[k+2]*1.22)grey++
  }
  assert.ok(rose>grey&&grey>10,'exposed grey patches within the pink wall')
  assert.ok(wall.size<=3000)
  for(let k=0;k<indices.length;k+=3){
    const i=indices[k],j=indices[k+1],l=indices[k+2]
    if(!wall.has(i)||!wall.has(j)||!wall.has(l))continue
    const span=(n:number)=>(p[3*n]-p[3*i])*u+(p[3*n+2]-p[3*i+2])*v
    const cross=span(j)*(p[3*l+1]-p[3*i+1])-span(l)*(p[3*j+1]-p[3*i+1])
    assert.ok(cross>0)
    area+=cross/2
  }
  assert.ok(Math.abs(area-length*(3*3.55+.66-.832))<1e-5)
})

test('the school lane climber reaches above the springing but leaves the arch crown visible',()=>{
  const upper=localVertices(lane.leaves).filter(p=>Math.abs(p.x)<1.47&&p.y>4.65)
  assert.ok(upper.length>100)
  assert.ok(upper.every(p=>p.y<5.6))
})
