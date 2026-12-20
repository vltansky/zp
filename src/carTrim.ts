import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'
import {nightPower} from './lampGlow.ts'
import type {Player} from './motion.ts'

const rubber=new T.MeshStandardMaterial({color:0x222224,roughness:.63})
function lenses(){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=128
  const c=canvas.getContext('2d')!
  c.fillStyle='#211a19';c.fillRect(0,0,256,128)
  for(const [x,y,w,h,color] of [[6,5,100,55,'#921414'],[110,5,140,55,'#7e080e'],[6,65,107,58,'#a60e14'],[117,65,133,58,'#978983']] as const){
    const g=c.createLinearGradient(x,y,x,y+h)
    g.addColorStop(0,'#412221');g.addColorStop(.32,color);g.addColorStop(.79,color);g.addColorStop(1,'#291a18')
    c.fillStyle=g;c.fillRect(x,y,w,h)
    c.fillStyle='#ffffff18'
    for(let i=3;i<h;i+=6)c.fillRect(x,y+i,w,2)
  }
  const face=document.createElement("canvas");face.width=256;face.height=128
  face.getContext("2d")!.drawImage(canvas,0,0)
  const map=new T.CanvasTexture(face)
  map.colorSpace=T.SRGBColorSpace
  c.fillStyle='black';c.fillRect(115,63,141,65)
  const mask=new T.CanvasTexture(canvas)
  // Keep the reverse lens unlit when the red tail filaments are powered.
  // Same red and cross-talk correction as the traffic lamp pool, so a
  // bright stop lamp stays red through ACES instead of turning salmon.
  return new T.MeshStandardMaterial({map,emissiveMap:mask,roughness:.28,emissive:new T.Color(1.045,-.073,-.024),emissiveIntensity:0})
}

export function fittings(car:T.Group,zaz:boolean){
  const pieces:T.BufferGeometry[]=[]
  function bar(x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    pieces.push(new T.BoxGeometry(w,h,d).toNonIndexed().rotateZ(angle).translate(x,y,z))
  }
  for(const sign of [-1,1]){
    const x=zaz?.83:.706,y=zaz?.97:.879,z=zaz?-.64:-.58
    bar(sign*x,y,z,.208,.04,.054,sign*.28)
    pieces.push(new RoundedBoxGeometry(.169,.106,.083,2,.027).rotateY(-sign*.21).translate(sign*(x+.088),y+.055,z))
  }
  if(!zaz){
    const rear=plate(fleetPlates['ВАЗ-2109']),front=rear.clone()
    front.position.set(0,.38,-2.011);front.rotation.y=Math.PI
    car.add(rear,front)
    bar(.01,.618,1.924,.65,.165,.006)
    bar(.005,.729,1.902,1.32,.018,.04)
    // Both wiper parts sit on the sloping hatch plane.
    const arm=(x:number,h:number,w:number,a:number)=>{
      pieces.push(new T.BoxGeometry(w,.021,.024).toNonIndexed().rotateZ(a).rotateX(-1.024).translate(x,.875+h,1.85-h*1.646))
    }
    bar(0,.865,1.856,.063,.048,.055)
    arm(-.115,.032,.26,-.55);arm(-.273,.065,.436,-.11)
    const left=new T.BoxGeometry(.278,.159,.016).translate(-.46,.62,1.926)
    const right=left.clone().rotateY(Math.PI).translate(0,0,3.852)
    const lights=new T.Mesh(mergeGeometries([left,right]),lenses())
    lights.name='Red lenses'
    car.add(lights)
  }
  const trim=new T.Mesh(mergeGeometries(pieces),rubber)
  trim.castShadow=true
  car.add(trim)
}

// Split the driver material after the fleet has cloned the shared meshes.
export function driverLamps(car:T.Group){
  const lenses=car.getObjectByName('Red lenses') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  lenses.material=lenses.material.clone()
  // The source uses one material for headlamps and reversing lenses.
  // Keep the sloped factory faces and illuminate only the front vertices.
  const head=car.children.find(o=>o instanceof T.Mesh&&o.material.name==='material_22') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const glass=head.material=head.material.clone()
  glass.emissive.setHex(0xffdeb0)
  glass.opacity=.88
  glass.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 lensPosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlensPosition=position;')
    s.fragmentShader='varying vec3 lensPosition;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float ribs=.88+.12*sin(lensPosition.x*310.);
      float focus=length((vec2(abs(lensPosition.x),lensPosition.y)-vec2(.46,.607))*vec2(6.,10.));
      totalEmissiveRadiance*=step(lensPosition.z,0.)*ribs*(.23+1.5*exp(-focus*focus*3.));
      diffuseColor.rgb*=ribs;
    `)
  }
  return (p:Player)=>{
    glass.emissiveIntensity=.13+nightPower.value*3.1
    lenses.material.emissiveIntensity=nightPower.value*.95+(p.braking?1.5+1.1*nightPower.value:0)
  }
}
