import * as T from 'three'

// Consecutive triangles in the facade generator usually describe adjacent
// details. Keep the source order and all its material and UV associations.
const span=96*3
const stride=6
const margin=.04

export function facadeBounds(g:T.BufferGeometry){
  const index=g.index,position=g.getAttribute('position')
  if(!index||index.count<span*3||g.groups.length||g.drawRange.start||g.drawRange.count!==Infinity)return
  const result=new Float32Array(stride*Math.ceil(index.count/span))
  for(let start=0,k=0;start<index.count;start+=span){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    const end=Math.min(index.count,start+span)
    for(let j=start;j<end;j++){
      const i=index.array[j],x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z)
      x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z)
    }
    // Pad boundaries for Float32 conversion and camera precision several
    // kilometres from the origin, particularly near a grazing plane.
    result[k++]=x0-margin;result[k++]=y0-margin;result[k++]=z0-margin
    result[k++]=x1+margin;result[k++]=y1+margin;result[k++]=z1+margin
  }
  return result
}

const volume=new T.Frustum(),clip=new T.Matrix4(),box=new T.Box3(),identity=new T.Matrix4()
// Cache the frustum for identity-transform static architecture meshes so
// projection * view and frustum plane extraction run once per camera per pass.
let cachedCam:T.Camera|null=null,cachedRenderId=-1
const cachedInv=new Float32Array(16),cachedProj=new Float32Array(16)
function sameMat(a:Float32Array,b:number[]){
  for(let i=0;i<16;i++)if(a[i]!==b[i])return false
  return true
}
function visible(bounds:Float32Array,k:number){
  box.min.fromArray(bounds,k)
  box.max.fromArray(bounds,k+3)
  return volume.intersectsBox(box)
}

// Only privately owned, static architecture uses this hook. Shadow passes
// read the full mesh. A reflection camera computes its own range.
export function clipFacade(mesh:T.Mesh,bounds:Float32Array){
  const g=mesh.geometry,count=g.index!.count
  mesh.onBeforeRender=(renderer,_scene,camera)=>{
    const isIdentity=mesh.matrixWorld.equals(identity)
    const inv=camera.matrixWorldInverse.elements,proj=camera.projectionMatrix.elements
    const frame=renderer?.info?.render?.frame??-1
    if(!isIdentity||camera!==cachedCam||frame!==cachedRenderId||!sameMat(cachedInv,inv)||!sameMat(cachedProj,proj)){
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      if(!isIdentity)clip.multiply(mesh.matrixWorld)
      volume.setFromProjectionMatrix(clip)
      if(isIdentity){
        cachedCam=camera;cachedRenderId=frame
        cachedInv.set(inv);cachedProj.set(proj)
      }else{
        cachedCam=null
      }
    }
    let lo=0,hi=bounds.length
    while(lo<hi&&!visible(bounds,lo))lo+=stride
    while(hi>lo&&!visible(bounds,hi-stride))hi-=stride
    const start=Math.min(count,lo/stride*span)
    g.setDrawRange(start,Math.min(count,hi/stride*span)-start)
  }
  // Restore before another pass, a ray cast or a geometry inspection.
  mesh.onAfterRender=()=>g.setDrawRange(0,Infinity)
}
