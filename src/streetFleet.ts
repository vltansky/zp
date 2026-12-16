import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {coat,plate} from './carFinish.ts'
import type {Pool,Stage} from './busFleet.ts'
import bogdan from '../assets/bogdan.glb'
import octavia from '../assets/octavia.glb'
import estate from '../assets/vaz2104.glb'
import saloon from '../assets/vaz2101.glb'

async function load(url:string,length:number,name:string){
  const {scene}=await new GLTFLoader().loadAsync(url)
  if(url!==saloon)scene.rotation.y+=Math.PI
  const box=new T.Box3().setFromObject(scene,true)
  const scale=length/(box.max.z-box.min.z)
  const center=box.getCenter(new T.Vector3())
  center.y=box.min.y
  const car=new T.Group()
  car.name=name
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const g=o.geometry.clone() as T.BufferGeometry,m=o.material as T.MeshStandardMaterial
    g.applyMatrix4(o.matrixWorld).translate(-center.x,-center.y,-center.z).scale(scale,scale,scale)
    g.computeBoundingBox()
    const c=g.boundingBox!.getCenter(new T.Vector3())
    const part=new T.Mesh(g,m)
    if(url===saloon){
      if(m.name==='Lamp.003'){
        m.emissive.setHex(0x1f1c13);m.color.setHex(0xc9c6b7);m.metalness=.32
      }
      if(m.name==='.020')m.color.setHex(0x979490)
      if(m.name==='.019')coat(m,'paint')
      if(m.name==='.018')coat(m,'glass')
      if(m.name==='.021')m.color.setHex(0x232324)
    }
    if(url===bogdan&&m.name==='Material'){
      // The bus uses one atlas for windows, lights and sheet metal.
      // Repaint only pale panels so the linework and panes stay dark.
      m.metalness=.08;m.roughness=.44
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float paint=smoothstep(.23,.54,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
          vec2 uv=vMapUv*vec2(512.,256.);
          // The white sky baked into the windows is as bright as the body.
          bool pane=uv.x<140. ? (uv.y>192.&&uv.y<232.||uv.y>103.&&uv.y<124.&&uv.x>36.&&uv.x<116.) :
            (uv.y>93.&&uv.y<124.||uv.y>199.&&uv.y<230.||
             uv.y>173.&&uv.y<200.&&(abs(uv.x-226.)<15.||abs(uv.x-373.)<15.));
          diffuseColor.rgb*=pane?vec3(.18,.235,.27):mix(vec3(.55,.61,.68),vec3(1.16,.67,.036),paint);
        `)
      }
    }
    if(url===estate&&m.name==='Glass'&&c.y>.8)coat(m,'glass')
    if(url===estate&&m.name==='Glass'&&c.y<.8){
      m.color.setHex(0xc3c1b6);m.opacity=.68;m.roughness=.24
    }
    if(url===estate&&m.name==='Wheel')g.scale(1.17,1,1).translate(-.17*c.x,0,0)
    if(url===estate&&m.name==='Body')coat(m,'aged')
    if(url===octavia&&m.name==='primary')coat(m,'paint')
    if((url===octavia&&c.y<.4&&Math.abs(c.z)>1)||m.name==='Wheel'||m.name==='material'||m.name==='Circle.006_0'){
      part.name='Wheel'
      part.position.copy(c)
      g.translate(-c.x,-c.y,-c.z)
    }
    part.castShadow=!m.transparent
    car.add(part)
  })
  if(url===saloon||url===bogdan||url===octavia){
    const tag=plate(url===saloon?'AP  1983  AK':url===bogdan?'AP  0642  AA':'AP  5284  CE')
    tag.position.set(0,url===bogdan?.44:url===saloon?.34:.4,url===bogdan?-3.607:url===saloon?-2.045:-2.25)
    car.add(tag)
  }
  return car
}

export function streetFleet(){
  return Promise.all([load(estate,4.12,'VAZ-2104'),load(saloon,4.07,'VAZ-2101'),load(octavia,4.49,'Skoda Octavia'),load(bogdan,7.2,'Bus Bogdan')])
}

const white=new T.Color()
const align=new T.Matrix4().makeRotationY(-Math.PI/2)
const local=new T.Matrix4(),spin=new T.Matrix4(),shift=new T.Matrix4()
// Snapshot the garage before the player gets a driver and animated suspension.
// Each mesh is drawn once for all vehicles of this type, at any distance.
export function trafficModel(car:T.Group,pool:Pool,stage:Stage,driver:T.BufferGeometry){
  if(car.name==='Skoda Octavia'){
    // Keep the rider separate from passengers in the bus instance pool.
    const seated=new T.Mesh(driver.clone(),new T.MeshStandardMaterial({vertexColors:true,roughness:.9}))
    seated.rotation.y=Math.PI/2
    seated.scale.setScalar(.87)
    seated.position.set(-.35,.55,.06)
    car.add(seated)
  }
  if(car.name==='VAZ-2107'){
    const tag=plate('AP  7621  BA')
    tag.position.set(0,.654,2.016)
    car=car.clone()
    car.add(tag)
  }
  car.updateMatrixWorld(true)
  const parts:{batch:T.InstancedMesh;matrix:T.Matrix4;hub?:T.Vector3;paint:boolean}[]=[]
  car.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material as T.MeshStandardMaterial
    const paint=['CarBody','material_12','.019','primary'].includes(m.name)
    const material=paint||m.name==='Windows'?m.clone():m
    if(m.name==='Windows'){
      coat(material,'glass')
      material.roughness=.47
      material.color.setHex(0x202932)
    }
    if(paint){
      material.color.setHex(0xffffff)
      coat(material,'paint')
    }
    // Tiny trim pieces need no additional cascade passes. The shell and
    // wheel silhouettes still cast a continuous shadow under the vehicle.
    o.geometry.computeBoundingSphere()
    const batch=pool(o.geometry,material,4,o.castShadow&&o.geometry.boundingSphere!.radius>.25)
    batch.name=car.name
    let pivot:T.Object3D|null=o
    while(pivot&&!pivot.name.startsWith('Wheel'))pivot=pivot.parent
    const hub=pivot?.getWorldPosition(new T.Vector3())
    parts.push({batch,matrix:o.matrixWorld.clone(),hub,paint})
  })
  return (pose:T.Matrix4,color:T.Color,metres:number)=>{
    for(const {batch,matrix,hub,paint} of parts){
      local.copy(matrix)
      if(hub){
        spin.makeRotationX(-metres/Math.max(.24,hub.y))
        spin.premultiply(shift.makeTranslation(hub.x,hub.y,hub.z)).multiply(shift.makeTranslation(-hub.x,-hub.y,-hub.z))
        local.premultiply(spin)
      }
      stage(batch,local.premultiply(align).premultiply(pose),paint?color:white)
    }
  }
}
