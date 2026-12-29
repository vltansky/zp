import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {facadeBounds,clipFacade} from '../src/facadeRanges.ts'

function facade(){
  const points:number[]=[],indices:number[]=[]
  for(const x of [-24,0,24])for(let i=0;i<331;i++){
    const a=points.length/3
    points.push(x-1,0,-8,x+1,0,-8,x,.8,-8)
    indices.push(a,a+1,a+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  return new T.Mesh(g)
}

function draw(mesh:T.Mesh,camera:T.Camera){
  mesh.updateMatrixWorld()
  camera.updateMatrixWorld()
  const args=[null!,null!,camera,mesh.geometry,mesh.material as T.Material,null!] as const
  mesh.onBeforeRender(...args)
  const range={...mesh.geometry.drawRange}
  mesh.onAfterRender(...args)
  assert.deepEqual(mesh.geometry.drawRange,{start:0,count:Infinity})
  return range
}

test('each camera sees its own section and the next shadow pass still has the original geometry',()=>{
  const mesh=facade(),g=mesh.geometry
  const bounds=facadeBounds(g)
  assert.ok(bounds)
  clipFacade(mesh,bounds)
  const camera=new T.PerspectiveCamera(55,1,.1,60)
  const mid=draw(mesh,camera)
  assert.ok(mid.start>0&&mid.start<=331*3&&mid.count<g.index!.count)
  assert.ok(mid.start+mid.count>=662*3)
  camera.position.x=24
  const end=draw(mesh,camera)
  assert.equal(end.start+end.count,g.index!.count)
  camera.position.x=60
  assert.equal(draw(mesh,camera).count,0)
  mesh.position.x=84
  assert.equal(draw(mesh,camera).start,0)
})

test('preserve crossing triangles, even when all their vertices are outside',()=>{
  const mesh=facade(),g=mesh.geometry
  const p=g.getAttribute('position')
  for(let j=0;j<p.count;j+=3){
    p.setXYZ(j,-40,-40,-1)
    p.setXYZ(j+1,40,-40,-1)
    p.setXYZ(j+2,0,40,-1)
  }
  clipFacade(mesh,facadeBounds(g)!)
  const range=draw(mesh,new T.PerspectiveCamera())
  assert.equal(range.start,0)
  assert.equal(range.count,g.index!.count)
})

test('do not replace partial, grouped or unindexed draws',()=>{
  const g=facade().geometry
  g.setDrawRange(30,93)
  assert.equal(facadeBounds(g),undefined)
  g.setDrawRange(0,Infinity)
  g.addGroup(0,3)
  assert.equal(facadeBounds(g),undefined)
  g.clearGroups()
  g.setIndex(null)
  assert.equal(facadeBounds(g),undefined)
})

test('respect index order, mesh transforms and a reflection looking back toward the block',()=>{
  const mesh=facade(),g=mesh.geometry
  const ix=g.index!.array
  // The first and last sections refer to each other's vertices.
  for(let i=0;i<331*3;i++){
    const t=ix[i]
    ix[i]=ix[i+662*3]
    ix[i+662*3]=t
  }
  clipFacade(mesh,facadeBounds(g)!)
  mesh.rotation.y=Math.PI/2
  mesh.position.set(10,0,0)
  const camera=new T.PerspectiveCamera(60,1,.1,16)
  camera.position.set(2,0,-32)
  camera.rotation.y=Math.PI
  const first=draw(mesh,camera)
  assert.equal(first.start,0)
  assert.ok(first.count>=331*3&&first.count<ix.length)
  camera.position.set(2,0,32)
  camera.rotation.y=0
  const last=draw(mesh,camera)
  assert.ok(last.start>0&&last.start<=662*3)
  assert.equal(last.start+last.count,ix.length)
})

test('clip both hidden ends of a short facade in a single draw',()=>{
  const mesh=facade(),g=mesh.geometry
  const indices=g.index!.array
  g.setIndex([0,331,662].flatMap(start=>Array.from(indices.slice(start*3,(start+24)*3))))
  const bounds=facadeBounds(g)
  assert.ok(bounds)
  clipFacade(mesh,bounds)
  assert.deepEqual(draw(mesh,new T.PerspectiveCamera()),{start:72,count:72})
})

test('preserve the final partial run on either side of the span change',()=>{
  for(const count of [1536,1537]){
    const mesh=facade(),g=mesh.geometry
    g.setIndex([...Array(count-1).fill([0,1,2]).flat(),993,994,995])
    const bounds=facadeBounds(g)
    assert.ok(bounds)
    clipFacade(mesh,bounds)
    const range=draw(mesh,new T.PerspectiveCamera())
    assert.ok(range.start>0&&range.count>0)
    assert.equal(range.start+range.count,count*3)
  }
})

function buildRuns(runs:Array<Array<[number,number,number,number,number,number,number,number,number]>>){
  const points:number[]=[],indices:number[]=[]
  for(const run of runs){
    for(const tri of run){
      const a=points.length/3
      points.push(...tri)
      indices.push(a,a+1,a+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  return new T.Mesh(g,new T.MeshBasicMaterial({side:T.FrontSide}))
}

function repeatTri(tri:[number,number,number,number,number,number,number,number,number],n:number){
  return Array.from({length:n},()=>tri)
}

test('cull backfacing clusters while keeping front-facing, grazing and mixed clusters',()=>{
  const frontRun=repeatTri([-1,0,-8, 1,0,-8, 0,1,-8],24) // normal +Z
  const backRun=repeatTri([1,0,-8, -1,0,-8, 0,1,-8],24)  // normal -Z
  // Leading and trailing runs face away from camera at origin; middle faces camera.
  const mesh=buildRuns([backRun,frontRun,backRun])
  const bounds=facadeBounds(mesh.geometry)
  assert.ok(bounds)
  clipFacade(mesh,bounds)
  const camera=new T.PerspectiveCamera(60,1,.1,50)
  // Camera at origin looking toward -Z: only middle +Z run is front-facing.
  assert.deepEqual(draw(mesh,camera),{start:72,count:72})

  // Reflection camera behind the wall at z=-16 looking toward +Z sees the two -Z runs.
  camera.position.set(0,0,-16)
  camera.rotation.y=Math.PI
  assert.deepEqual(draw(mesh,camera),{start:0,count:216})

  // All-backfacing mesh is completely skipped (count 0).
  const allBack=buildRuns([backRun,backRun,backRun])
  clipFacade(allBack,facadeBounds(allBack.geometry)!)
  camera.position.set(0,0,0)
  camera.rotation.y=0
  assert.equal(draw(allBack,camera).count,0)

  // Grazing camera in the exact plane of the wall (z = -8) must NOT cull it.
  const grazing=buildRuns([frontRun,frontRun,frontRun])
  clipFacade(grazing,facadeBounds(grazing.geometry)!)
  camera.position.set(10,0,-8)
  camera.lookAt(0,0,-8)
  assert.equal(draw(grazing,camera).count,216)

  // Mixed-facing cluster (23 backfacing + 1 frontfacing) must NEVER be culled.
  const mixedRun=[...repeatTri([1,0,-8, -1,0,-8, 0,1,-8],23), [-1,0,-8, 1,0,-8, 0,1,-8] as [number,number,number,number,number,number,number,number,number]]
  const mixed=buildRuns([mixedRun,backRun,backRun])
  clipFacade(mixed,facadeBounds(mixed.geometry)!)
  camera.position.set(0,0,0)
  camera.rotation.set(0,0,0)
  assert.deepEqual(draw(mixed,camera),{start:0,count:72})
})

test('never backface-cull DoubleSide, BackSide or mirrored transforms',()=>{
  const backRun=repeatTri([1,0,-8, -1,0,-8, 0,1,-8],24) // normal -Z
  const mesh=buildRuns([backRun,backRun,backRun])
  clipFacade(mesh,facadeBounds(mesh.geometry)!)
  const camera=new T.PerspectiveCamera(60,1,.1,50)

  // DoubleSide material (e.g. curtains, ivy) keeps all in-frustum clusters.
  ;(mesh.material as T.MeshBasicMaterial).side=T.DoubleSide
  assert.equal(draw(mesh,camera).count,216)

  // BackSide material (e.g. shadow depth pass override) keeps all in-frustum clusters.
  ;(mesh.material as T.MeshBasicMaterial).side=T.BackSide
  assert.equal(draw(mesh,camera).count,216)

  // Mirrored mesh (negative determinant flips winding) disables backface culling safely.
  ;(mesh.material as T.MeshBasicMaterial).side=T.FrontSide
  mesh.scale.set(-1,1,1)
  assert.equal(draw(mesh,camera).count,216)
})

test('orthographic camera and non-uniformly scaled mesh cull backfaces conservatively',()=>{
  const frontRun=repeatTri([-1,0,-8, 1,0,-8, 0,1,-8],24) // normal +Z
  const backRun=repeatTri([1,0,-8, -1,0,-8, 0,1,-8],24)  // normal -Z
  const mesh=buildRuns([backRun,frontRun,backRun])
  clipFacade(mesh,facadeBounds(mesh.geometry)!)

  const ortho=new T.OrthographicCamera(-20,20,20,-20,.1,50)
  assert.deepEqual(draw(mesh,ortho),{start:72,count:72})

  // Non-uniform positive scale preserves front/back orientation.
  mesh.scale.set(2,.5,3)
  assert.deepEqual(draw(mesh,ortho),{start:72,count:72})

  const persp=new T.PerspectiveCamera(60,1,.1,100)
  assert.deepEqual(draw(mesh,persp),{start:72,count:72})
})

test('normal-cone bounds are provably conservative for curved/corner clusters across view angles',()=>{
  // Build a 90-degree convex corner cluster: +Z wall on z=0 and +X wall on x=0.
  const wallZ:[number,number,number,number,number,number,number,number,number]=[-2,0,0, 0,0,0, -1,2,0]
  const wallX:[number,number,number,number,number,number,number,number,number]=[0,0,0, 0,0,-2, 0,2,-1]
  const cornerRun=[...repeatTri(wallZ,12),...repeatTri(wallX,12)]
  const mesh=buildRuns([cornerRun,cornerRun,cornerRun])
  clipFacade(mesh,facadeBounds(mesh.geometry)!)

  const camera=new T.PerspectiveCamera(75,1,.1,100)
  // Sample 36 camera positions on a ring around the corner (radius 8, y = 1).
  let culledAngles=0
  for(let deg=0;deg<360;deg+=10){
    const rad=deg*Math.PI/180
    const ex=Math.cos(rad)*8,ey=1,ez=Math.sin(rad)*8
    camera.position.set(ex,ey,ez)
    camera.lookAt(-1,1,-1)
    const range=draw(mesh,camera)
    // Exact check: is either wall front-facing from (ex, ey, ez)?
    // wallZ plane is z=0, normal +Z -> front-facing iff ez > 0
    // wallX plane is x=0, normal +X -> front-facing iff ex > 0
    const anyFrontFacing=ez>0||ex>0
    if(anyFrontFacing){
      assert.equal(range.count,216,`false-positive cull at deg=${deg} (${ex.toFixed(2)}, ${ez.toFixed(2)})`)
    }else if(range.count===0){
      culledAngles++
    }
  }
  // Behind both walls (third quadrant: ex < 0, ez < 0), the corner cluster MUST be culled for most angles.
  assert.ok(culledAngles>=6,`expected back-quadrant angles to cull, got ${culledAngles}`)
})

test('phone draws skip a large offscreen middle run and preserve the full shadow pass',async()=>{
  const {splitFacades}=await import('../src/facadeRanges.ts')
  const front=repeatTri([-1,0,-8,1,0,-8,0,1,-8],96)
  const outside=repeatTri([78,0,-8,80,0,-8,79,1,-8],96*160)
  const mesh=buildRuns([front,outside,front]),g=mesh.geometry
  clipFacade(mesh,facadeBounds(g)!)
  const camera=new T.PerspectiveCamera(60,1,.1,200)
  const ranges:{start:number;count:number}[]=[]
  const renderer={renderBufferDirect(){ranges.push({...g.drawRange})}} as unknown as T.WebGLRenderer
  splitFacades(renderer)
  const scene=new T.Scene()
  const args=[camera,scene,g,mesh.material as T.Material,mesh,null!] as const
  mesh.onBeforeRender(renderer,scene,camera,g,mesh.material as T.Material,null!)
  renderer.renderBufferDirect(...args)
  mesh.onAfterRender(renderer,scene,camera,g,mesh.material as T.Material,null!)
  assert.deepEqual(ranges,[{start:0,count:288},{start:161*288,count:288}])
  renderer.renderBufferDirect(camera,null!,g,mesh.material as T.Material,mesh,null!)
  assert.deepEqual(ranges.at(-1),{start:0,count:Infinity})
  // A wider camera can see the middle. It must not inherit the narrow view's cut.
  camera.fov=174;camera.updateProjectionMatrix()
  mesh.onBeforeRender(renderer,scene,camera,g,mesh.material as T.Material,null!)
  renderer.renderBufferDirect(...args)
  assert.deepEqual(ranges.at(-1),{start:0,count:g.index!.count})
})
