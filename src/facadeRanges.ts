import * as T from 'three'

// Consecutive triangles in the facade generator usually describe adjacent
// details. Keep the source order and all its material and UV associations.
function rangeSpan(count:number){
  // Use smaller runs on short facades without multiplying the scan cost
  // or worker transfer size of the largest blocks.
  return count<=1536*3?24*3:96*3
}

// Layout per cluster (13 floats):
//   0..2  AABB min (padded by -margin)
//   3..5  AABB max (padded by +margin)
//   6..8  normal-cone apex (shifted backward along -axis by margin)
//   9..11 unit normal-cone axis
//   12    (sin(halfAngle) + coneMargin)^2, or 2 when non-cullable
const stride=13
const margin=.04
const coneMargin=.015
const maxCutoff=.99
const areaEps=1e-18
const axisEps=1e-12

export function facadeBounds(g:T.BufferGeometry){
  const index=g.index,position=g.getAttribute('position')
  if(!index||index.count<72*3||g.groups.length||g.drawRange.start||g.drawRange.count!==Infinity)return
  const span=rangeSpan(index.count)
  const arr=index.array
  const result=new Float32Array(stride*Math.ceil(index.count/span))
  for(let start=0,k=0;start<index.count;start+=span,k+=stride){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    let ax=0,ay=0,az=0,triCount=0
    const end=Math.min(index.count,start+span)
    for(let j=start;j+2<end;j+=3){
      const i0=arr[j],i1=arr[j+1],i2=arr[j+2]
      const px0=position.getX(i0),py0=position.getY(i0),pz0=position.getZ(i0)
      const px1=position.getX(i1),py1=position.getY(i1),pz1=position.getZ(i1)
      const px2=position.getX(i2),py2=position.getY(i2),pz2=position.getZ(i2)
      x0=Math.min(x0,px0,px1,px2);y0=Math.min(y0,py0,py1,py2);z0=Math.min(z0,pz0,pz1,pz2)
      x1=Math.max(x1,px0,px1,px2);y1=Math.max(y1,py0,py1,py2);z1=Math.max(z1,pz0,pz1,pz2)
      const e1x=px1-px0,e1y=py1-py0,e1z=pz1-pz0
      const e2x=px2-px0,e2y=py2-py0,e2z=pz2-pz0
      const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x
      const lenSq=nx*nx+ny*ny+nz*nz
      if(lenSq>areaEps){
        const invLen=1/Math.sqrt(lenSq)
        ax+=nx*invLen;ay+=ny*invLen;az+=nz*invLen
        triCount++
      }
    }
    // Pad boundaries for Float32 conversion and camera precision several
    // kilometres from the origin, particularly near a grazing plane.
    result[k]=x0-margin;result[k+1]=y0-margin;result[k+2]=z0-margin
    result[k+3]=x1+margin;result[k+4]=y1+margin;result[k+5]=z1+margin
    result[k+12]=2
    const aLenSq=ax*ax+ay*ay+az*az
    if(triCount&&aLenSq>axisEps){
      const invA=1/Math.sqrt(aLenSq)
      ax*=invA;ay*=invA;az*=invA
      const cx=(x0+x1)*.5,cy=(y0+y1)*.5,cz=(z0+z1)*.5
      let minDot=1,t=Infinity
      for(let j=start;j+2<end;j+=3){
        const i0=arr[j],i1=arr[j+1],i2=arr[j+2]
        const px0=position.getX(i0),py0=position.getY(i0),pz0=position.getZ(i0)
        const px1=position.getX(i1),py1=position.getY(i1),pz1=position.getZ(i1)
        const px2=position.getX(i2),py2=position.getY(i2),pz2=position.getZ(i2)
        const e1x=px1-px0,e1y=py1-py0,e1z=pz1-pz0
        const e2x=px2-px0,e2y=py2-py0,e2z=pz2-pz0
        let nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x
        const lenSq=nx*nx+ny*ny+nz*nz
        if(lenSq<=areaEps)continue
        const invLen=1/Math.sqrt(lenSq)
        nx*=invLen;ny*=invLen;nz*=invLen
        const d=nx*ax+ny*ay+nz*az
        if(d<=0){minDot=0;break}
        if(d<minDot)minDot=d
        const p0=nx*(px0-cx)+ny*(py0-cy)+nz*(pz0-cz)
        const p1=nx*(px1-cx)+ny*(py1-cy)+nz*(pz1-cz)
        const p2=nx*(px2-cx)+ny*(py2-cy)+nz*(pz2-cz)
        const ti=Math.min(p0,p1,p2)/d
        if(ti<t)t=ti
      }
      if(minDot>0){
        const cutoff=Math.sqrt(Math.max(0,1-minDot*minDot))+coneMargin
        if(cutoff<maxCutoff){
          t-=margin
          result[k+6]=cx+ax*t;result[k+7]=cy+ay*t;result[k+8]=cz+az*t
          result[k+9]=ax;result[k+10]=ay;result[k+11]=az
          result[k+12]=cutoff*cutoff
        }
      }
    }
  }
  return result
}

const scratchVolume=new T.Frustum(),cachedVolume=new T.Frustum(),clip=new T.Matrix4(),inv=new T.Matrix4(),box=new T.Box3(),eye=new T.Vector3(),cachedEye=new T.Vector3()
const cachedView=new T.Matrix4(),cachedProj=new T.Matrix4()
let cachedCamera:T.Camera|null=null,cachedFrame=-2,cachedMode=0

function isIdentity(m:T.Matrix4){
  const e=m.elements
  return e[0]===1&&e[5]===1&&e[10]===1&&e[15]===1&&
    e[1]===0&&e[2]===0&&e[3]===0&&e[4]===0&&e[6]===0&&e[7]===0&&
    e[8]===0&&e[9]===0&&e[11]===0&&e[12]===0&&e[13]===0&&e[14]===0
}

function matEq(a:T.Matrix4,b:T.Matrix4){
  const ae=a.elements,be=b.elements
  for(let i=0;i<16;i++)if(ae[i]!==be[i])return false
  return true
}

function visible(bounds:Float32Array,k:number,mode:number,frustum:T.Frustum,view:T.Vector3){
  if(mode===1){
    const dx=bounds[k+6]-view.x,dy=bounds[k+7]-view.y,dz=bounds[k+8]-view.z
    const dot=dx*bounds[k+9]+dy*bounds[k+10]+dz*bounds[k+11]
    if(dot>0&&dot*dot>(dx*dx+dy*dy+dz*dz)*bounds[k+12])return false
  }else if(mode===2){
    const dot=view.x*bounds[k+9]+view.y*bounds[k+10]+view.z*bounds[k+11]
    if(dot>0&&dot*dot>bounds[k+12])return false
  }
  box.min.fromArray(bounds,k)
  box.max.fromArray(bounds,k+3)
  return frustum.intersectsBox(box)
}

// On a narrow phone view, two visible ends of one block can enclose tens of
// thousands of invisible triangles. Spend at most one extra draw per large mesh.
const minGap=64 // clusters of 96 triangles
type Split={mesh:T.Mesh|null;from:number;to:number}
const splits=new WeakMap<T.WebGLRenderer,Split>()
export function splitFacades(renderer:T.WebGLRenderer){
  const split:Split={mesh:null,from:0,to:0}
  splits.set(renderer,split)
  const direct=renderer.renderBufferDirect
  renderer.renderBufferDirect=function(camera,scene,g,material,object,group){
    if(!scene||object!==split.mesh||group)return direct.call(renderer,camera,scene,g,material,object,group)
    const {start,count}=g.drawRange
    // Three has set up the matrices. Submit in index order and leave the
    // caller's range intact even when a shader is still linking.
    try{
      g.setDrawRange(start,split.from-start)
      direct.call(renderer,camera,scene,g,material,object,group)
      g.setDrawRange(split.to,start+count-split.to)
      direct.call(renderer,camera,scene,g,material,object,group)
    }finally{g.setDrawRange(start,count)}
  }
}

// Only privately owned, static architecture uses this hook. Shadow passes
// read the full mesh. A reflection camera computes its own range.
export function clipFacade(mesh:T.Mesh,bounds:Float32Array){
  const g=mesh.geometry,count=g.index!.count
  const span=rangeSpan(count)
  mesh.onBeforeRender=(renderer,_scene,camera,_geometry,material)=>{
    const identity=isIdentity(mesh.matrixWorld)
    const active=material??mesh.material
    const frontSide=!Array.isArray(active)&&active.side===T.FrontSide
    let frustum:T.Frustum,view:T.Vector3,mode=0
    if(identity){
      // Cache the camera frustum and backface view vector once per camera pass
      // (keyed on camera, render frame, view and projection matrices) so static
      // identity facades skip redundant matrix multiplies and plane extraction.
      const frame=renderer?.info?.render?.frame??-1
      if(camera!==cachedCamera||frame!==cachedFrame||!matEq(camera.matrixWorldInverse,cachedView)||!matEq(camera.projectionMatrix,cachedProj)){
        cachedCamera=camera
        cachedFrame=frame
        cachedView.copy(camera.matrixWorldInverse)
        cachedProj.copy(camera.projectionMatrix)
        clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        cachedVolume.setFromProjectionMatrix(clip)
        const pe=camera.projectionMatrix.elements
        cachedMode=0
        if(pe[0]*pe[5]>0&&camera.matrixWorld.determinant()>0){
          const ce=camera.matrixWorld.elements
          if((camera as T.PerspectiveCamera).isPerspectiveCamera){
            cachedEye.set(ce[12],ce[13],ce[14])
            cachedMode=1
          }else if((camera as T.OrthographicCamera).isOrthographicCamera){
            cachedEye.set(-ce[8],-ce[9],-ce[10]).normalize()
            cachedMode=2
          }
        }
      }
      frustum=cachedVolume
      view=cachedEye
      if(frontSide)mode=cachedMode
    }else{
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
      scratchVolume.setFromProjectionMatrix(clip)
      frustum=scratchVolume
      view=eye
      const pe=camera.projectionMatrix.elements
      if(frontSide&&pe[0]*pe[5]>0&&camera.matrixWorld.determinant()>0&&mesh.matrixWorld.determinant()>0){
        const ce=camera.matrixWorld.elements
        if((camera as T.PerspectiveCamera).isPerspectiveCamera){
          eye.set(ce[12],ce[13],ce[14]).applyMatrix4(inv.copy(mesh.matrixWorld).invert())
          mode=1
        }else if((camera as T.OrthographicCamera).isOrthographicCamera){
          eye.set(-ce[8],-ce[9],-ce[10]).transformDirection(inv.copy(mesh.matrixWorld).invert())
          mode=2
        }
      }
    }
    let lo=0,hi=bounds.length
    while(lo<hi&&!visible(bounds,lo,mode,frustum,view))lo+=stride
    while(hi>lo&&!visible(bounds,hi-stride,mode,frustum,view))hi-=stride
    const start=Math.min(count,lo/stride*span)
    g.setDrawRange(start,Math.min(count,hi/stride*span)-start)
    if(hi-lo<(minGap+2)*stride)return
    const split=splits.get(renderer)
    if(!split)return
    let best=(minGap-1)*stride
    // Probe a full gap ahead. A visible cluster there rules out every
    // shorter intervening gap without scanning them one by one.
    for(let k=lo+best+stride;k<hi-stride;k+=best+stride){
      if(visible(bounds,k,mode,frustum,view))continue
      let a=k,b=k+stride
      while(a>lo+stride&&!visible(bounds,a-stride,mode,frustum,view))a-=stride
      while(b<hi-stride&&!visible(bounds,b,mode,frustum,view))b+=stride
      if(b-a>best){
        best=b-a
        split.mesh=mesh
        split.from=a/stride*span
        split.to=b/stride*span
      }
      k=b
    }
  }
  // Restore before another pass, a ray cast or a geometry inspection.
  mesh.onAfterRender=renderer=>{
    g.setDrawRange(0,Infinity)
    const split=splits.get(renderer)
    if(split?.mesh===mesh)split.mesh=null
  }
}
