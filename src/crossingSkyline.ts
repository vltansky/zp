import {stationGlow} from './stationGlow.ts'
import * as T from 'three'
import type {World} from './geography.ts'
import {crossingOverlap,skylineVisible,spanSilhouette,type Beam} from './spanSilhouette.ts'
import {modernPlans,modernSilhouette} from './modernSpanPlan.ts'
import {spillwaySkyline} from './spillwaySkyline.ts'
import {damSilhouette} from './damSilhouette.ts'
import {directionalHaze,highVeil,project,sampling} from './horizonShader.ts'
import {riverWater} from './riverWater.ts'

const vertexShader=sampling+project+`
varying vec3 paint,facing;
void main(){
  location=(instanceMatrix*vec4(position,1.)).xyz;
  paint=instanceColor;
  facing=normalize(mat3(instanceMatrix)*normal);
  gl_Position=projectBank(location,length(location.xz-cameraPosition.xz));
}`
const atmosphere=sampling+directionalHaze+riverWater+highVeil+`
uniform float aloft;
vec4 crossingAir(vec3 lit){
  float d=length(location-cameraPosition);
  if(d<${crossingOverlap}.||d>=3400.)discard;
  float airPath=d*(.32+.34*smoothstep(1700.,3400.,d)+.28*rain);
  vec3 air=horizonHaze(haze,location,d);
  return vec4(airVeil(lit,air,daylight,rain,airPath,aloft),1.-smoothstep(2900.,3400.,d));
}`
const fragmentShader=atmosphere+`
varying vec3 paint,facing;
void main(){
  float light=.54+max(0.,dot(normalize(facing),sunVector))*(.66-.26*rain);
  gl_FragColor=crossingAir(paint*light*.39);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function crossingSkyline(w:World,uniforms:Record<string,T.IUniform>){
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true})
  const box=new T.BoxGeometry()
  function model(parts:Beam[],name:string){
    const mesh=new T.InstancedMesh(box,material,parts.length)
    mesh.name=name
    mesh.renderOrder=-196
    const position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3()
    const matrix=new T.Matrix4(),tint=new T.Color(),euler=new T.Euler()
    for(const [i,{p,q,width,h,color}] of parts.entries()){
      const end=new T.Vector3(...q)
      position.set(...p).lerp(end,.5)
      const dir=end.sub(new T.Vector3(...p))
      scale.set(dir.length()+.18,h,width)
      rotation.setFromEuler(euler.set(0,-Math.atan2(dir.z,dir.x),Math.atan2(dir.y,Math.hypot(dir.z,dir.x)),'YXZ'))
      mesh.setMatrixAt(i,matrix.compose(position,rotation,scale))
      mesh.setColorAt(i,tint.setHex(color))
    }
    mesh.computeBoundingSphere()
    return mesh
  }
  const group=new T.Group()
  for(const run of new Set(w.riverBridges.values())){
    const mesh=model(spanSilhouette(run,w.height),'distant-span-'+run.road.id)
    group.add(mesh)
  }
  for(const {spine,cable} of modernPlans(w)){
    const mesh=model(modernSilhouette(spine,cable,w.height),'distant-span-'+spine.road.id)
    group.add(mesh)
  }
  const face=spillwaySkyline(w,uniforms,atmosphere)
  const dam=model(damSilhouette(w),'distant-spillway')
  const lights=stationGlow(w,uniforms)
  group.add(dam,face,lights)
  const boxes=group.children.filter((m):m is T.InstancedMesh=>m instanceof T.InstancedMesh)
  function frame(camera:T.PerspectiveCamera,clear:boolean){
    group.visible=clear
    if(!clear)return
    const {x,y,z}=camera.position
    for(const mesh of boxes){
      const {center,radius}=mesh.boundingSphere!
      mesh.visible=skylineVisible(center.distanceTo(camera.position),radius)
    }
    face.visible=dam.visible
    lights.visible=uniforms.nightPower.value>.001&&dam.boundingSphere!.center.distanceTo(camera.position)<3400+dam.boundingSphere!.radius
    // Compress only the CPU culling volumes along camera rays so the street
    // far plane doesn't reject whole spans. The shader uses world metres
    // for projection, haze and depth against the banks.
    for(const mesh of group.children)if(mesh.visible){
      mesh.matrixWorld.makeScale(.32,.32,.32).setPosition(x*.68,y*.68,z*.68)
    }
  }
  return {group,frame}
}
