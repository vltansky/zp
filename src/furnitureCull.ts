import * as T from 'three'
import {device} from './deviceProfile.ts'

type Stamp=[T.Matrix4,T.Color]
// Street furniture of a 128 m page used to be one InstancedMesh per material
// and geometry, culled only as a whole. As with chunked MultiMeshes and
// visibility ranges in Godot, a heavy bin is split into sub-cells with tight
// bounds, and a part of small props is hidden beyond its visibility range.
const subCell=64,subSplit=14000,stragglerTris=600
// A part disappears when its largest prop is below about one pixel at
// 1280 × 800, but never closer than the range of landmark details.
const minRange=90,pixels=700,margin=.08

// Light bins stay one draw: an extra call costs more than the triangles saved.
// Measured with qa/perf.mjs: 4000 triangles added 97 calls over five views for
// 217k fewer triangles, 8000 added 32 calls for 148k, 14000 cuts draw-call
// fragmentation on dense street furniture while still splitting huge bins.
// Tiny boundary stragglers (< 600 tris) fold into their nearest sibling cell
// so a couple of kerbs across a 64 m seam never spawn extra main+shadow draws.
export function subCells(geo:T.BufferGeometry,stamps:Stamp[]){
  const tris=(geo.index?geo.index.count:geo.attributes.position.count)/3
  if(tris*stamps.length<subSplit)return [stamps]
  const parts=new Map<string,{ci:number;cj:number;stamps:Stamp[]}>()
  for(const stamp of stamps){
    const e=stamp[0].elements,ci=Math.floor(e[12]/subCell),cj=Math.floor(e[14]/subCell)
    const k=ci+','+cj
    const part=parts.get(k)
    if(part)part.stamps.push(stamp)
    else parts.set(k,{ci,cj,stamps:[stamp]})
  }
  const kept:{ci:number;cj:number;stamps:Stamp[]}[]=[]
  const tiny:{ci:number;cj:number;stamps:Stamp[]}[]=[]
  for(const part of parts.values()){
    if(part.stamps.length*tris<stragglerTris)tiny.push(part)
    else kept.push(part)
  }
  if(kept.length&&tiny.length){
    for(const part of tiny){
      let best=kept[0],bestDist=Infinity
      for(const target of kept){
        const d=Math.abs(target.ci-part.ci)+Math.abs(target.cj-part.cj)
        if(d<bestDist){bestDist=d;best=target}
      }
      best.stamps.push(...part.stamps)
    }
    return kept.map(p=>p.stamps)
  }
  return [...parts.values()].map(p=>p.stamps)
}

// Wrap a part in a LOD whose far level is empty. The margin keeps a part
// from flickering when the camera stops right at its range.
export function visibilityRange(mesh:T.InstancedMesh,stamps:Stamp[],near=false):T.Object3D{
  mesh.computeBoundingSphere()
  clipFurniture(mesh,near)
  const geo=mesh.geometry
  if(!geo.boundingSphere)geo.computeBoundingSphere()
  let scale=0
  for(const [matrix] of stamps)scale=Math.max(scale,matrix.getMaxScaleOnAxis())
  const size=2*geo.boundingSphere!.radius*scale
  const {center,radius}=mesh.boundingSphere!
  const reach=Math.max(minRange,size*pixels)+radius
  // On mobile, near (lod=0) pages downgrade by ~200 m; skip redundant LODs
  // beyond 260 m so near PageBatches can pool medium-size bins across pages.
  if(reach>(near&&device.mobile?260:480))return mesh
  const lod=new T.LOD()
  lod.position.copy(center)
  mesh.position.copy(center).negate()
  lod.addLevel(mesh,0)
  lod.addLevel(new T.Object3D(),reach,margin)
  return lod
}

const viewProj=new T.Matrix4(),viewVolume=new T.Frustum()
const localVolume=new T.Frustum(),clip=new T.Matrix4()
const instance=new T.Matrix4(),center=new T.Vector3()
// Float64 matches Matrix4.elements so unchanged camera matrices hit exact ===.
const cachedProj=new Float64Array(16),cachedInv=new Float64Array(16)
let hasCachedView=false

function sameMatrix(a:Float64Array,b:number[]){
  for(let i=0;i<16;i++)if(a[i]!==b[i])return false
  return true
}

function isIdentity(e:number[]){
  return e[0]===1&&e[5]===1&&e[10]===1&&e[15]===1&&
    e[1]===0&&e[2]===0&&e[3]===0&&e[4]===0&&
    e[6]===0&&e[7]===0&&e[8]===0&&e[9]===0&&
    e[11]===0&&e[12]===0&&e[13]===0&&e[14]===0
}

// Instanced draws always start at zero. Trim only a contiguous hidden tail
// so the original instance colours and the shared geometry never move.
function clipFurniture(mesh:T.InstancedMesh,near=false){
  const {material,geometry,count}=mesh
  if(!(material instanceof T.MeshStandardMaterial||material instanceof T.MeshBasicMaterial)||
    material.transparent||
    material.onBeforeCompile!==T.Material.prototype.onBeforeCompile&&!material.userData.wires||
    ('displacementMap' in material&&material.displacementMap))return
  const triangles=(geometry.index?.count??geometry.attributes.position.count)/3
  // On mobile near (lod=0) pages, leave bins <= 1800 tris hook-free so near
  // PageBatches (span=2) can pool them instead of paying per-page draws.
  if(count*triangles<(near&&device.mobile?2000:768))return
  if(!geometry.boundingSphere)geometry.computeBoundingSphere()
  const gs=geometry.boundingSphere!
  // Precompute local-space bounding spheres [cx, cy, cz, r] once at setup
  // before parent LOD transforms exist, avoiding per-frame matrix math.
  const spheres=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    mesh.getMatrixAt(i,instance)
    const e=instance.elements
    center.copy(gs.center).applyMatrix4(instance)
    // The Frobenius norm also bounds sheared stamps on sloped roads.
    // Pad for camera precision at the city limits.
    const radius=gs.radius*Math.sqrt(
      e[0]*e[0]+e[1]*e[1]+e[2]*e[2]+
      e[4]*e[4]+e[5]*e[5]+e[6]*e[6]+
      e[8]*e[8]+e[9]*e[9]+e[10]*e[10]
    )+.08
    const o=i*4
    spheres[o]=center.x
    spheres[o+1]=center.y
    spheres[o+2]=center.z
    spheres[o+3]=radius
  }
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    const pe=camera.projectionMatrix.elements,ie=camera.matrixWorldInverse.elements
    if(!hasCachedView||!sameMatrix(cachedInv,ie)||!sameMatrix(cachedProj,pe)){
      cachedProj.set(pe)
      cachedInv.set(ie)
      viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      viewVolume.setFromProjectionMatrix(viewProj)
      hasCachedView=true
    }
    let active=viewVolume
    if(!isIdentity(mesh.matrixWorld.elements)){
      clip.multiplyMatrices(viewProj,mesh.matrixWorld)
      localVolume.setFromProjectionMatrix(clip)
      active=localVolume
    }
    const planes=active.planes
    const p0=planes[0],p1=planes[1],p2=planes[2],p3=planes[3],p4=planes[4],p5=planes[5]
    const n0x=p0.normal.x,n0y=p0.normal.y,n0z=p0.normal.z,c0=p0.constant
    const n1x=p1.normal.x,n1y=p1.normal.y,n1z=p1.normal.z,c1=p1.constant
    const n2x=p2.normal.x,n2y=p2.normal.y,n2z=p2.normal.z,c2=p2.constant
    const n3x=p3.normal.x,n3y=p3.normal.y,n3z=p3.normal.z,c3=p3.constant
    const n4x=p4.normal.x,n4y=p4.normal.y,n4z=p4.normal.z,c4=p4.constant
    const n5x=p5.normal.x,n5y=p5.normal.y,n5z=p5.normal.z,c5=p5.constant
    const bs=mesh.boundingSphere
    if(bs){
      const bx=bs.center.x,by=bs.center.y,bz=bs.center.z,br=bs.radius
      if(
        n0x*bx+n0y*by+n0z*bz+c0>=br&&
        n1x*bx+n1y*by+n1z*bz+c1>=br&&
        n2x*bx+n2y*by+n2z*bz+c2>=br&&
        n3x*bx+n3y*by+n3z*bz+c3>=br&&
        n4x*bx+n4y*by+n4z*bz+c4>=br&&
        n5x*bx+n5y*by+n5z*bz+c5>=br
      ){
        mesh.count=count
        return
      }
    }
    let end=count
    while(end){
      const o=(end-1)*4
      const x=spheres[o],y=spheres[o+1],z=spheres[o+2],nr=-spheres[o+3]
      if(
        n0x*x+n0y*y+n0z*z+c0>=nr&&
        n1x*x+n1y*y+n1z*z+c1>=nr&&
        n2x*x+n2y*y+n2z*z+c2>=nr&&
        n3x*x+n3y*y+n3z*z+c3>=nr&&
        n4x*x+n4y*y+n4z*z+c4>=nr&&
        n5x*x+n5y*y+n5z*z+c5>=nr
      )break
      end--
    }
    mesh.count=end
  }
  // Reflections get their own camera above. Shadows read the original count.
  mesh.onAfterRender=()=>{mesh.count=count}
}
