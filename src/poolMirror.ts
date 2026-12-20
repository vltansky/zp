import * as T from 'three'
import type {Site} from './landmarks.ts'

// A single small planar reflection, shared by nearby fountain basins.
// Mirror the fixed stonework only. Reuse the site's geometry and instance
// colours without rendering the whole city or sampling the pool recursively.
export const poolMirror={
  basinImage:{value:null as T.Texture|null},
  basinPlane:{value:new T.Vector4()},
  basinSun:{value:new T.Vector3()},
  basinDay:{value:1}
}
const stone=new T.ShaderMaterial({
  uniforms:poolMirror,side:T.DoubleSide,
  vertexShader:`
    uniform vec4 basinPlane;
    uniform vec3 basinSun;
    varying vec3 tint;
    varying float height;
    void main(){
      vec4 p=instanceMatrix*vec4(position,1.);
      height=p.y-basinPlane.y;
      p.y-=2.*height;
      mat3 basis=mat3(instanceMatrix);
      vec3 n=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
      tint=instanceColor*(.34+.9*max(0.,dot(n,basinSun)));
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader:`
    uniform float basinDay;
    varying vec3 tint;
    varying float height;
    void main(){
      if(height<0.)discard;
      gl_FragColor=vec4(tint*mix(.065,1.,basinDay),1.);
    }`
})

type Basin={scene:T.Scene;center:T.Vector3;radius:number}
const sites=new WeakMap<T.Group,Basin[]>()

export function registerBasin(root:T.Group,site:Site,water:T.Material){
  const surfaces=site.bins.get(water)
  if(!surfaces)return
  // The widest plate is the main pool, even if there is another on a pedestal.
  const bounds=new T.Box3(),plate=new T.Box3()
  for(const [geometry,stamps] of surfaces){
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    for(const [matrix] of stamps){
      plate.copy(geometry.boundingBox!).applyMatrix4(matrix)
      if(plate.max.x-plate.min.x>bounds.max.x-bounds.min.x)bounds.copy(plate)
    }
  }
  const center=bounds.getCenter(new T.Vector3())
  center.y=bounds.max.y
  const radius=bounds.getSize(new T.Vector3()).length()*.5
  const scene=new T.Scene()
  for(const [material,bin] of site.bins){
    if(material===water||material.transparent)continue
    for(const [geometry,stamps] of bin){
      const mesh=new T.InstancedMesh(geometry,stone,stamps.length)
      stamps.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      // The shader mirrors Y after instancing, so source bounds don't apply.
      mesh.frustumCulled=false
      scene.add(mesh)
    }
  }
  const list=sites.get(root)??[]
  list.push({scene,center,radius})
  sites.set(root,list)
}

export function basinReflections(root:T.Group,renderer:T.WebGLRenderer){
  const target=new T.WebGLRenderTarget(384,256)
  const clear=new T.Color()
  const {basinImage,basinPlane,basinSun,basinDay}=poolMirror
  return (camera:T.Camera,sun:T.Vector3,day:number)=>{
    basinPlane.value.w=0
    let nearest:Basin|undefined,range=32
    for(const basin of sites.get(root)??[]){
      const d=camera.position.distanceTo(basin.center)-basin.radius
      if(d<range&&camera.position.y>basin.center.y){range=d;nearest=basin}
    }
    if(!nearest)return
    const {center,radius,scene}=nearest
    basinPlane.value.set(center.x,center.y,center.z,radius)
    basinSun.value.copy(sun)
    basinDay.value=day
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    try{
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      basinImage.value=target.texture
    }finally{
      renderer.setRenderTarget(previous)
      renderer.setClearColor(clear,alpha)
    }
  }
}
