import * as T from 'three'
import type {World} from './geography.ts'
import {spanDetail,spanSilhouette,type Beam} from './spanSilhouette.ts'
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
const fragmentShader=sampling+directionalHaze+riverWater+highVeil+`
varying vec3 paint,facing;
uniform float aloft;
void main(){
  float d=length(location-cameraPosition);
  float light=.54+max(0.,dot(normalize(facing),sunVector))*(.66-.26*rain);
  // Narrow ribs and gate recesses are in shade beneath the projecting
  // decks. Keep their silhouette against the much brighter sky.
  vec3 lit=paint*light*.39;
  float airPath=d*(.32+.34*smoothstep(1700.,3400.,d)+.28*rain);
  vec3 air=horizonHaze(haze,location,d);
  gl_FragColor=vec4(airVeil(lit,air,daylight,rain,airPath,aloft),1.-smoothstep(2900.,3400.,d));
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
  const spans=[...new Set(w.riverBridges.values())].map(run=>{
    const mesh=model(spanSilhouette(run,w.height),'distant-span-'+run.road.id)
    group.add(mesh)
    return {mesh,run}
  })
  const dam=model(damSilhouette(w),'distant-spillway')
  group.add(dam)
  function frame(camera:T.PerspectiveCamera,clear:boolean){
    group.visible=clear
    if(!clear)return
    const {x,y,z}=camera.position
    for(const {mesh,run} of spans){
      const {s,t}=run.locate(x,z)
      mesh.visible=spanDetail(Math.hypot(t,Math.max(-s,0,s-run.length)))==='silhouette'
    }
    const center=dam.boundingSphere!.center
    const range=Math.hypot(center.x-x,center.z-z)
    dam.visible=range>950&&range<3400+dam.boundingSphere!.radius
    // Compress only the CPU culling volumes along camera rays so the street
    // far plane doesn't reject whole spans. The shader uses world metres
    // from instanceMatrix for projection, haze and depth against the banks.
    for(const mesh of group.children)if(mesh.visible){
      mesh.matrixWorld.makeScale(.32,.32,.32).setPosition(x*.68,y*.68,z*.68)
    }
  }
  return {group,frame}
}
