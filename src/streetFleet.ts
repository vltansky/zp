import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {saloonWheels} from './saloonWheels.ts'
import * as T from 'three'
import {loadModel} from './models.ts'
import {coat,plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'
import type {Pool,Stage} from './busFleet.ts'
import {carErrors,lodGeometry,lodReady} from './vehicleLod.ts'
import {shadowHull,shadowProxy,type HullPart} from './shadowProxy.ts'
import octavia from '../assets/octavia.glb'
import estate from '../assets/vaz2104.glb'
import saloon from '../assets/vaz2101.glb'

async function load(url:string,length:number,name:string){
  const {scene}=await loadModel(url)
  if(url!==saloon)scene.rotation.y+=Math.PI
  const box=new T.Box3().setFromObject(scene,true)
  const scale=length/(box.max.z-box.min.z)
  const center=box.getCenter(new T.Vector3())
  center.y=box.min.y
  const car=new T.Group()
  car.name=name
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    // Lamps and windows can share a source material. Tinting the glass
    // must leave the headlight texture and reflectors intact.
    const g=o.geometry.clone() as T.BufferGeometry,m=o.material.clone() as T.MeshStandardMaterial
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
      if(m.name==='.020'||m.name==='.021'){
        saloonWheels(car,g,m)
        return
      }
    }
    if(url===estate&&m.name==='Glass'&&c.y>.8)coat(m,'glass')
    if(url===estate&&m.name==='Glass'&&c.y<.8){
      m.color.setHex(0xc3c1b6);m.opacity=.68;m.roughness=.24
    }
    if(url===estate&&m.name==='Wheel')g.scale(1.17,1,1).translate(-.17*c.x,0,0)
    if(url===estate&&m.name==='Body')coat(m,'aged')
    if(url===octavia&&m.name==='glass.002')coat(m,'glazing')
    if(url===octavia&&m.name==='primary')coat(m,'paint')
    if((url===octavia&&c.y<.4&&Math.abs(c.z)>1)||m.name==='Wheel'||m.name==='material'){
      part.name='Wheel'
      part.position.copy(c)
      g.translate(-c.x,-c.y,-c.z)
    }
    part.castShadow=!m.transparent
    car.add(part)
  })
  if(url===saloon||url===octavia){
    const tag=plate(fleetPlates[url===saloon?'VAZ-2101':'Skoda Octavia'])
    tag.position.set(0,url===saloon?.34:.4,url===saloon?-2.045:-2.25)
    car.add(tag)
  }
  return car
}

export function streetFleet(){
  return Promise.all([load(estate,4.12,'VAZ-2104'),load(saloon,4.07,'VAZ-2101'),load(octavia,4.49,'Skoda Octavia')])
}

const white=new T.Color()
const align=new T.Matrix4().makeRotationY(-Math.PI/2)
const local=new T.Matrix4(),spin=new T.Matrix4(),shift=new T.Matrix4()
const identity=new T.Matrix4()

function materialSignature(m:T.MeshStandardMaterial,g:T.BufferGeometry,solid:boolean,paint:boolean){
  const attrs=Object.keys(g.attributes).sort().join(',')
  return [
    m.type,m.color.getHex(),m.roughness,m.metalness,m.opacity,m.transparent,m.depthWrite,m.side,
    m.alphaTest,m.vertexColors,m.flatShading,m.emissive.getHex(),m.emissiveIntensity,m.envMapIntensity,
    m.map?.uuid??'',m.normalMap?.uuid??'',m.roughnessMap?.uuid??'',m.metalnessMap?.uuid??'',
    m.emissiveMap?.uuid??'',m.alphaMap?.uuid??'',m.aoMap?.uuid??'',
    m.customProgramCacheKey?.()??'',
    solid?1:0,paint?1:0,g.index?1:0,attrs
  ].join('|')
}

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
    const tag=plate(fleetPlates['VAZ-2107'])
    tag.position.set(0,.654,2.016)
    car=car.clone()
    car.add(tag)
  }
  car.updateMatrixWorld(true)
  const parts:{tiers:T.InstancedMesh[];matrix:T.Matrix4;hub?:T.Vector3;paint:boolean}[]=[]
  const hull:HullPart[]=[],sources:{geometry:T.BufferGeometry;material:T.Material;solid:boolean;tiers:T.InstancedMesh[]}[]=[]
  // Rigid chassis submeshes with identical material and attribute layouts are
  // merged once per model to collapse ~15-30 tiny per-part draw calls into ~4-6.
  const rigidBins=new Map<string,{material:T.MeshStandardMaterial;solid:boolean;paint:boolean;entries:{geometry:T.BufferGeometry;matrix:T.Matrix4}[]}>()
  car.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material as T.MeshStandardMaterial
    const paint=['CarBody','ZAZ enamel','material_12','.019','primary'].includes(m.name)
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
    // Tiny trim pieces and glass never shaded the street. The shell and
    // wheel silhouettes now cast through one low-poly hull per model.
    o.geometry.computeBoundingSphere()
    const solid=o.castShadow&&o.geometry.boundingSphere!.radius>.25
    if(solid)hull.push({geometry:o.geometry,matrix:align.clone().multiply(o.matrixWorld)})
    // The 2107 nests Wheel*Mesh under a Wheel* hub. Only the outer
    // transform is the axle centre. Standalone wheels use their own origin.
    let pivot:T.Object3D|undefined
    for(let node:T.Object3D|null=o;node;node=node.parent){
      if(node.name.startsWith('Wheel'))pivot=node
    }
    const hub=pivot?.getWorldPosition(new T.Vector3())
    if(!hub&&!o.geometry.groups.length){
      const key=materialSignature(material,o.geometry,solid,paint)
      let bin=rigidBins.get(key)
      if(!bin)rigidBins.set(key,bin={material,solid,paint,entries:[]})
      bin.entries.push({geometry:o.geometry,matrix:o.matrixWorld.clone()})
      return
    }
    const batch=pool(o.geometry,material,4,false,solid)
    batch.name=car.name
    const tiers=carErrors.map(()=>batch)
    sources.push({geometry:o.geometry,material,solid,tiers})
    parts.push({tiers,matrix:o.matrixWorld.clone(),hub,paint})
  })
  for(const {material,solid,paint,entries} of rigidBins.values()){
    if(entries.length>1){
      const baked=entries.map(({geometry,matrix})=>geometry.clone().applyMatrix4(matrix))
      const merged=mergeGeometries(baked,false)
      for(const g of baked)g.dispose()
      if(merged){
        const batch=pool(merged,material,4,false,solid)
        batch.name=car.name
        const tiers=carErrors.map(()=>batch)
        sources.push({geometry:merged,material,solid,tiers})
        parts.push({tiers,matrix:identity,paint})
        continue
      }
    }
    for(const {geometry,matrix} of entries){
      const batch=pool(geometry,material,4,false,solid)
      batch.name=car.name
      const tiers=carErrors.map(()=>batch)
      sources.push({geometry,material,solid,tiers})
      parts.push({tiers,matrix,paint})
    }
  }
  const hubs=parts.flatMap(part=>part.hub?[part.hub.z]:[])
  const wheelbase=Math.max(...hubs)-Math.min(...hubs)
  const steer=new T.Matrix4()
  const proxy=shadowProxy(pool,shadowHull(hull))
  // Far tiers share the vertex buffers and use the detailed mesh until the
  // simplifier has compiled.
  lodReady.then(()=>{
    for(const {geometry,material,solid,tiers} of sources)for(let t=1;t<tiers.length;t++){
      const g=lodGeometry(geometry,carErrors[t])
      if(g!==geometry)(tiers[t]=pool(g,material,4,false,solid)).name=car.name
    }
  },e=>console.error('Vehicle LOD',e))
  return (pose:T.Matrix4,color:T.Color,metres:number,tier=0,curvature=0,sweep=0,twist=0)=>{
    stage(proxy,pose,white)
    for(const {tiers,matrix,hub,paint} of parts){
      local.copy(matrix)
      if(hub){
        // Local +X is right. The inside wheel travels a shorter arc and
        // steers more sharply. Steer around the hub after rolling the tyre.
        spin.makeRotationX(-(metres-hub.x*sweep)/Math.max(.24,hub.y))
        if(hub.z<0&&curvature){
          spin.premultiply(steer.makeRotationY(-Math.atan2(wheelbase*curvature,1-hub.x*curvature)))
        }
        spin.premultiply(shift.makeTranslation(hub.x,hub.y+Math.sign(hub.x*hub.z)*twist,hub.z)).multiply(shift.makeTranslation(-hub.x,-hub.y,-hub.z))
        local.premultiply(spin)
      }
      stage(tiers[tier],local.premultiply(align).premultiply(pose),paint?color:white)
    }
  }
}
