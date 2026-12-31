import * as T from 'three'

// Spoked rims strobe at city speed: a 60 Hz frame samples a wheel turning
// 30-60 rad/s, so the slots appear to stand still or run backwards. Above
// about 25 km/h the drawn spin is capped and a blurred disc covers the rim,
// the way a camera shutter smears it. See docs/traffic.md.
const start=6.5,full=12,cap=8.5
// Rolled speed for the drawn wheel, continuous through the cap.
export function spinSpeed(v:number){
  const a=Math.abs(v)
  return a<start?v:Math.sign(v)*Math.min(cap,start+(a-start)*.35)
}
// Disc opacity: 0 below 25 km/h, solid from about 43 km/h.
export function blurAmount(v:number){
  return T.MathUtils.smoothstep(Math.abs(v),start,full)*.92
}

function rim(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d')!,r=g.createRadialGradient(64,64,0,64,64,64)
  // Hub cap, smeared spokes and slots, then the brighter rim lip that
  // meets the tyre. Radius 1 is the rim edge, not the tyre tread.
  r.addColorStop(0,'#c4c3bfff');r.addColorStop(.2,'#a9a8a4ff');r.addColorStop(.27,'#5c5b58f2')
  r.addColorStop(.62,'#6f6e6be6');r.addColorStop(.8,'#8e8d89f0');r.addColorStop(.9,'#b3b2adf5')
  r.addColorStop(.97,'#4a4947c0');r.addColorStop(1,'#2a292800')
  g.fillStyle=r;g.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

// A unit disc in the YZ plane facing +X. Per-instance opacity comes from
// the `spinBlur` attribute, so slow cars in the same pool stay crisp.
export const discGeometry=new T.CircleGeometry(1,20).rotateY(Math.PI/2)
export const discMaterial=new T.MeshStandardMaterial({map:typeof document==='undefined'?null:rim(),transparent:true,depthWrite:false,roughness:.42,metalness:.55,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1})
discMaterial.name='Wheel blur'
// One draw: a thin disc needs no back-to-front pass split.
discMaterial.forceSinglePass=true
discMaterial.customProgramCacheKey=()=>'wheel-blur'
discMaterial.onBeforeCompile=s=>{
  s.vertexShader='attribute float spinBlur;\nvarying float vSpinBlur;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSpinBlur=spinBlur;')
  s.fragmentShader='varying float vSpinBlur;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=vSpinBlur;')
}
export function blurSlots(geometry:T.BufferGeometry,count:number){
  const a=new T.InstancedBufferAttribute(new Float32Array(count),1)
  a.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('spinBlur',a)
  return a
}

export type Disc={x:number;r:number}
// Just outside the wheel's bounds in car space (+X right): pressed steel
// rims and hubcaps stand proud of the sidewall, so a disc set inside the
// bounds showed only through the slots. The rim is about 60% of the tyre's
// outer radius.
export function discFit(box:T.Box3,hubX:number):Disc{
  const out=Math.sign(hubX)||1
  return {x:(out>0?box.max.x:box.min.x)+out*.004,r:(box.max.y-box.min.y)*.29}
}

// The player's car: one 4-instance draw, hidden below the blur speed.
export function playerDiscs(){
  const geometry=discGeometry.clone()
  const blur=blurSlots(geometry,4)
  const mesh=new T.InstancedMesh(geometry,discMaterial,4)
  mesh.name='Wheel blur';mesh.frustumCulled=false;mesh.visible=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const fits=new WeakMap<T.Object3D,{wheels:T.Object3D[];local:T.Matrix4[]}>()
  const inverse=new T.Matrix4(),box=new T.Box3(),m=new T.Matrix4()
  // Fit once per model at rest: the disc sits on the outer face in each
  // wheel's own frame, so it follows steering and suspension for free.
  function fit(car:T.Object3D){
    let f=fits.get(car)
    if(f)return f
    const wheels:T.Object3D[]=[]
    car.traverse(o=>{if(/^Wheel(Front|Rear)(Left|Right)$/.test(o.name)&&!wheels.some(w=>w.getObjectById(o.id)))wheels.push(o)})
    // Measure upright: a rolled wheel's bounds are up to 40% taller.
    // Every frame sets the wheel rotations afresh.
    for(const w of wheels)w.rotation.set(0,0,0)
    car.updateMatrixWorld(true)
    const root=new T.Matrix4().copy(car.matrixWorld).invert()
    const local=wheels.map(w=>{
      // Car-space bounds, with +X right as in traffic poses (forward -Z).
      box.makeEmpty()
      w.traverse(o=>{if(o instanceof T.Mesh){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox!.clone().applyMatrix4(m.multiplyMatrices(root,o.matrixWorld)))}})
      const c=box.getCenter(new T.Vector3()),d=discFit(box,c.x)
      const pose=new T.Matrix4().makeScale(d.r,d.r,d.r).setPosition(d.x,c.y,c.z)
      // Express the car-space disc in the wheel's frame at rest.
      return inverse.multiplyMatrices(root,w.matrixWorld).invert().multiply(pose).clone()
    })
    f={wheels,local}
    fits.set(car,f)
    return f
  }
  function update(car:T.Object3D,speed:number){
    const b=blurAmount(speed)
    mesh.visible=b>.01&&car.visible&&!car.userData.plainRims
    if(!mesh.visible)return
    const {wheels,local}=fit(car)
    car.updateMatrixWorld(true)
    mesh.count=wheels.length
    wheels.forEach((w,i)=>{mesh.setMatrixAt(i,m.multiplyMatrices(w.matrixWorld,local[i]));blur.setX(i,b)})
    mesh.instanceMatrix.needsUpdate=blur.needsUpdate=true
  }
  return {mesh,update}
}
