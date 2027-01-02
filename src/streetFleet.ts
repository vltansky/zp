import {carOccupant} from './driverSeat.ts'
import {ownerParts} from './periodAccessories.ts'
import {refit,fittingMaterial,type FinishName} from './carFittings.ts'
import {fitWheel,tyreBox} from './carWheels.ts'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {loadModel} from './models.ts'
import {coat,plate} from './carFinish.ts'
import {factoryPaint} from './carPaint.ts'
import {fleetPlates} from './regPlates.ts'
import type {Pool,Stage} from './busFleet.ts'
import {carErrors,farthest,scheduleLods} from './vehicleLod.ts'
import {shadowHull,shadowProxy,type HullPart} from './shadowProxy.ts'
import {rewear,uploadFrom0} from './instanceTint.ts'
import {atRest} from './restPose.ts'
import {blurSlots,discFit,discGeometry,discMaterial} from './wheelBlur.ts'
import octavia from '../assets/octavia.glb'
import estate from '../assets/vaz2104.glb'
import saloon from '../assets/vaz2101.glb'

// Brightwork, lamps and rubber of the imported bodies, by source material.
const trims=new Map<string,Map<string,FinishName>>([
  [saloon,new Map<string,FinishName>([['.015','steel'],['.014','plastic'],['.013','chrome'],['.012','amber'],['Lamp.002','red'],['Lamp.003','chrome']])],
  [octavia,new Map<string,FinishName>([['negru','rubber'],['rims','alloy'],['chrome','chrome'],['oglinzi','mirror'],['front','headlamp'],['far_rear.3','white'],['left','amber'],['right','amber'],['back','red']])]
])

async function load(url:string,length:number,name:string){
  const {scene}=await loadModel(url)
  if(url!==saloon)scene.rotation.y+=Math.PI
  const box=new T.Box3().setFromObject(scene,true)
  const scale=length/(box.max.z-box.min.z)
  const center=box.getCenter(new T.Vector3())
  center.y=box.min.y
  const car=new T.Group()
  car.name=name
  function hang(box:T.Box3){
    const pivot=new T.Group()
    pivot.name='Wheel'
    box.getCenter(pivot.position)
    car.add(pivot)
    fitWheel(pivot,url===saloon?'dome':'classic',box)
  }
  // The 2101 export joins all four tyres in one primitive.
  function joined(g:T.BufferGeometry){
    const at=g.attributes.position,index=g.index!
    const corners=[[],[],[],[]] as number[][]
    for(let i=0;i<index.count;i++){
      const a=index.getX(i)
      corners[(at.getZ(a)>0?2:0)+(at.getX(a)>0?1:0)].push(a)
    }
    for(const ids of corners){
      const tyre=new T.BufferGeometry()
      tyre.setAttribute('position',at);tyre.setIndex(ids)
      hang(tyreBox(tyre))
    }
  }
  const octaviaWheels=new Map<string,{part:T.Mesh;c:T.Vector3;name:string}[]>()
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
      if(m.name==='.019')coat(m,'paint')
      if(m.name==='.018')coat(m,'glass')
      // Joined rims, and the flat bumpers that the coachwork replaces. The
      // tyres below give each new wheel its place.
      if(m.name==='.020'||m.name==='.017')return
      if(m.name==='.021'){joined(g);return}
    }
    if(url===estate&&m.name==='Glass')coat(m,'glass')
    if(url===estate&&m.name==='material')return
    if(url===estate&&m.name==='Wheel'){
      const box=g.boundingBox!,half=(box.max.x-box.min.x)*.585
      box.min.x=c.x-half;box.max.x=c.x+half
      hang(box);return
    }
    if(url===estate&&m.name==='Body')coat(m,'aged',[.08,.127,.279])
    if(url===octavia&&m.name==='glass.002')coat(m,'glazing')
    if(url===octavia&&m.name==='primary')coat(m,'paint')
    if(url===octavia&&c.y<.4&&Math.abs(c.z)>1){
      const key='Wheel'+(c.z<0?'Front':'Rear')+(c.x<0?'Left':'Right')
      let list=octaviaWheels.get(key)
      if(!list)octaviaWheels.set(key,list=[])
      list.push({part,c,name:m.name})
      return
    }
    part.castShadow=!m.transparent
    const look=trims.get(url)?.get(m.name)
    if(look)refit(part,look)
    car.add(part)
  })
  if(octaviaWheels.size){
    let sharedWheel:T.BufferGeometry|undefined,sharedCap:T.BufferGeometry|undefined,sharedCapMat:T.Material|undefined,refSide=0
    for(const [key,list] of octaviaWheels){
      const tyre=list.find(it=>it.name==='negru')??list[0]
      const rim=list.find(it=>it.name==='rims')
      const cap=list.find(it=>it.name==='wheel.0')
      const hub=tyre.c
      const pivot=new T.Group()
      pivot.name=key
      pivot.position.copy(hub)
      car.add(pivot)
      if(!sharedWheel){
        refSide=Math.sign(hub.x)
        refit(tyre.part,'rubber')
        tyre.part.geometry.translate(-hub.x,-hub.y,-hub.z)
        if(rim){
          refit(rim.part,'alloy')
          rim.part.geometry.translate(-hub.x,-hub.y,-hub.z)
          sharedWheel=mergeGeometries([tyre.part.geometry,rim.part.geometry],false)!
          tyre.part.geometry.dispose();rim.part.geometry.dispose()
        }else{
          sharedWheel=tyre.part.geometry
        }
        sharedWheel.computeBoundingBox();sharedWheel.computeBoundingSphere()
        if(cap){
          cap.part.geometry.translate(-hub.x,-hub.y,-hub.z)
          cap.part.geometry.computeBoundingBox();cap.part.geometry.computeBoundingSphere()
          sharedCap=cap.part.geometry
          sharedCapMat=cap.part.material as T.Material
        }
      }else{
        for(const it of list){it.part.geometry.dispose();(it.part.material as T.Material).dispose()}
      }
      const opposite=Math.sign(hub.x)!==refSide
      const wheelMesh=new T.Mesh(sharedWheel,fittingMaterial())
      wheelMesh.name='Tyre and rim'
      wheelMesh.castShadow=wheelMesh.receiveShadow=true
      if(opposite)wheelMesh.rotation.z=Math.PI
      pivot.add(wheelMesh)
      if(sharedCap&&sharedCapMat){
        const capMesh=new T.Mesh(sharedCap,sharedCapMat)
        capMesh.name='Wheel'
        capMesh.castShadow=!(sharedCapMat as T.MeshStandardMaterial).transparent
        if(opposite)capMesh.rotation.z=Math.PI
        pivot.add(capMesh)
      }
    }
  }
  if(url===saloon){
    const tag=plate(fleetPlates['VAZ-2101'])
    tag.position.set(0,.34,-2.045)
    car.add(tag)
  }
  return car
}

export const streetBodies=[()=>load(estate,4.12,'VAZ-2104'),()=>load(saloon,4.07,'VAZ-2101'),()=>load(octavia,4.49,'Skoda Octavia')] as const
export function streetFleet(onAsset?:()=>void){
  const [first,second,third]=streetBodies.map(body=>body().then(v=>{onAsset?.();return v}))
  return Promise.all([first,second,third])
}

const white=new T.Color()
const align=new T.Matrix4().makeRotationY(-Math.PI/2)
const local=new T.Matrix4(),shift=new T.Matrix4()
const identityElements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
function isIdentity(m:T.Matrix4){
  const e=m.elements
  for(let i=0;i<16;i++)if(Math.abs(e[i]-identityElements[i])>1e-6)return false
  return true
}
const matIds=new WeakMap<T.Material,number>()
let nextMatId=1
const matId=(m:T.Material)=>{let id=matIds.get(m);if(!id)matIds.set(m,id=nextMatId++);return id}
// Downgrade MeshPhysicalMaterial with no active physical extensions so it shares
// MeshStandardMaterial shader programs and merges in rigidBins.
function normalizeMaterial(m:T.Material):T.Material{
  if(!(m instanceof T.MeshPhysicalMaterial))return m
  if(m.clearcoat!==0||m.transmission!==0||m.sheen!==0||m.iridescence!==0)return m
  const std=new T.MeshStandardMaterial({
    name:m.name,color:m.color.clone(),emissive:m.emissive.clone(),emissiveIntensity:m.emissiveIntensity,
    roughness:m.roughness,metalness:m.metalness,opacity:m.opacity,transparent:m.transparent,
    depthWrite:m.depthWrite,depthTest:m.depthTest,alphaTest:m.alphaTest,side:m.side,
    flatShading:m.flatShading,vertexColors:m.vertexColors,dithering:m.dithering,wireframe:m.wireframe,
    blending:m.blending,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits,
    envMapIntensity:m.envMapIntensity,
    map:m.map,normalMap:m.normalMap,normalScale:m.normalScale.clone(),
    roughnessMap:m.roughnessMap,metalnessMap:m.metalnessMap,emissiveMap:m.emissiveMap,
    aoMap:m.aoMap,aoMapIntensity:m.aoMapIntensity,alphaMap:m.alphaMap,
    bumpMap:m.bumpMap,bumpScale:m.bumpScale,envMap:m.envMap
  })
  if(m.defines)std.defines={...m.defines}
  const defs=(m as T.Material&{defaultAttributeValues?:Record<string,number[]>}).defaultAttributeValues
  if(defs)(std as T.Material&{defaultAttributeValues?:Record<string,number[]>}).defaultAttributeValues={...defs}
  std.userData={...m.userData}
  if(m.onBeforeCompile!==T.Material.prototype.onBeforeCompile){
    const old=m.onBeforeCompile
    std.onBeforeCompile=(s,r)=>old.call(m,s,r)
  }
  if(m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey){
    const oldKey=m.customProgramCacheKey
    std.customProgramCacheKey=()=>oldKey.call(m)
  }
  return std
}
function materialKey(m:T.Material):string{
  if(!(m instanceof T.MeshStandardMaterial))return `u:${matId(m)}`
  const customOnBefore=m.onBeforeCompile!==T.Material.prototype.onBeforeCompile
  const customKey=m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey?m.customProgramCacheKey():''
  if(customOnBefore&&!customKey)return `u:${matId(m)}`
  const coated=Boolean(m.defines&&'USE_CLEARCOAT' in m.defines)
  const defs=m.defines?Object.entries(m.defines).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>`${k}=${v}`).join(','):''
  const defaults=(m as T.Material&{defaultAttributeValues?:Record<string,number[]>}).defaultAttributeValues
  const defAttrs=defaults?Object.entries(defaults).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>`${k}:${v.join(',')}`).join(';'):''
  const tex=(t:T.Texture|null)=>t?t.uuid:''
  const phys=m instanceof T.MeshPhysicalMaterial
    ?`|p:${m.clearcoat},${m.clearcoatRoughness},${m.transmission},${m.ior},${m.thickness}`:''
  // Coated shaders read `m.name`, `arches`, and (for glazing) `pane` inside reflectCars().
  const paneExtra=coated&&/glass|window|\.018|material_23/i.test(m.name)
    ?`|n:${(m.userData.pane as number[]|undefined)?.map(n=>n.toFixed(4)).join(',')??''}`:''
  const coatExtra=coated
    ?`|c:${m.name}|a:${(m.userData.arches as number[]|undefined)?.map(n=>n.toFixed(4)).join(',')??''}${paneExtra}`:''
  return [
    m.type,customKey,defs,defAttrs,
    m.color.getHex(),m.emissive.getHex(),m.emissiveIntensity,
    m.roughness,m.metalness,m.opacity,m.transparent?1:0,
    m.depthWrite?1:0,m.depthTest?1:0,m.alphaTest,m.side,
    m.flatShading?1:0,m.vertexColors?1:0,m.dithering?1:0,m.wireframe?1:0,
    m.blending,m.polygonOffset?1:0,m.polygonOffsetFactor,m.polygonOffsetUnits,
    m.envMapIntensity,
    tex(m.map),tex(m.normalMap),tex(m.roughnessMap),tex(m.metalnessMap),
    tex(m.emissiveMap),tex(m.aoMap),tex(m.alphaMap),tex(m.bumpMap),tex(m.envMap),
    phys,coatExtra
  ].join('|')
}
function attrLayout(g:T.BufferGeometry){
  return Object.entries(g.attributes)
    .filter(([k])=>k!=='carWear')
    .sort(([a],[b])=>a<b?-1:1)
    .map(([k,a])=>`${k}:${a.itemSize}:${a.normalized?1:0}:${a instanceof T.InterleavedBufferAttribute?'Float32Array':a.array.constructor.name}`)
    .join(',')
}
function bakePart(source:T.BufferGeometry,matrix:T.Matrix4,forceIndex:boolean){
  const g=new T.BufferGeometry()
  for(const [name,raw] of Object.entries(source.attributes)){
    if(name==='carWear')continue
    if(raw instanceof T.InterleavedBufferAttribute){
      const arr=new Float32Array(raw.count*raw.itemSize)
      for(let i=0;i<raw.count;i++)for(let k=0;k<raw.itemSize;k++)arr[i*raw.itemSize+k]=raw.getComponent(i,k)
      g.setAttribute(name,new T.BufferAttribute(arr,raw.itemSize,raw.normalized))
    }else{
      g.setAttribute(name,raw.clone())
    }
  }
  if(source.index){
    g.setIndex(source.index.clone())
  }else if(forceIndex){
    const n=g.attributes.position.count
    const idx=n>65535?new Uint32Array(n):new Uint16Array(n)
    for(let i=0;i<n;i++)idx[i]=i
    g.setIndex(new T.BufferAttribute(idx,1))
  }
  if(!isIdentity(matrix))g.applyMatrix4(matrix)
  return g
}
type Wheel={hub:T.Vector3;box:T.Box3;disc:T.Matrix4;spin:T.Matrix4}
type RigidItem={geometry:T.BufferGeometry;matrix:T.Matrix4}
type RigidBin={material:T.Material;solid:boolean;paint:boolean;maxTier:number;items:RigidItem[]}
type OccSync={merged:T.BufferAttribute;sources:{attr:T.BufferAttribute;offset:number;version:number}[]}
// Sub-pixel details (plates, interior, driver, tiny wheel caps and lamp trims)
// add draw calls and triangles without affecting silhouette past tier 1 (>32 m
// moving, >22 m parked).
const farDropMats=new Set(['Details_Transparent','wheel.0','Material.001','door_lf_dam.5',
  'Backlight','Stoplight','Hazard','HazardGlass','material_13','material_22'])
function partMaxTier(o:T.Mesh,m:T.MeshStandardMaterial,wheel:boolean,tinted:boolean){
  if(o.name==='Plate'||o.name==='Driver'||/interior/i.test(m.name))return 1
  if(wheel&&o.geometry.boundingSphere!.radius<.12)return 1
  if(!tinted&&farDropMats.has(m.name))return 1
  return farthest
}
// The player's car can be out on the street by now. Its place there must not
// get into the shape that traffic draws: bodies would fly off, see restPose.ts.
export function trafficModel(car:T.Group,pool:Pool,stage:Stage,driver:T.BufferGeometry){
  return atRest(car,()=>snapshot(car,pool,stage,driver))
}
// Each mesh is drawn once for all vehicles of this type, at any distance.
function snapshot(car:T.Group,pool:Pool,stage:Stage,driver:T.BufferGeometry){
  if(car.name==='Skoda Octavia'){
    // Keep the rider separate from passengers in the bus instance pool.
    const seated=new T.Mesh(carOccupant(driver),new T.MeshStandardMaterial({vertexColors:true,roughness:.9}))
    seated.name='Driver'
    seated.rotation.y=Math.PI/2
    seated.scale.setScalar(.87)
    seated.position.set(-.35,.55,.06)
    car.add(seated)
  }
  car.updateMatrixWorld(true)
  const parts:{tiers:T.InstancedMesh[];matrix:T.Matrix4;wheel?:Wheel;paint:boolean;maxTier:number}[]=[]
  // Tyre, rim and hub meshes that share an axle centre form one wheel.
  const wheels=new Map<string,Wheel>()
  const hull:HullPart[]=[],sources:{geometry:T.BufferGeometry;material:T.Material;solid:boolean;tiers:T.InstancedMesh[];maxTier:number}[]=[]
  const rigidBins=new Map<string,RigidBin>()
  const occSyncs:OccSync[]=[]
  const addPart=(geometry:T.BufferGeometry,material:T.Material,solid:boolean,matrix:T.Matrix4,paint:boolean,maxTier:number,wheel?:Wheel)=>{
    const batch=pool(geometry,material,4,false,solid)
    if(wheel)batch.userData.rimSurface=true
    batch.name=car.name
    const tiers=carErrors.map(()=>batch)
    sources.push({geometry,material,solid,tiers,maxTier})
    parts.push({tiers,matrix,wheel,paint,maxTier})
  }
  car.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.userData.ownerAccessory)return
    // A player may have painted their own car already.
    const m=factoryPaint(o.material as T.MeshStandardMaterial)
    const paint=['CarBody','Sedan enamel','ZAZ enamel','material_12','.019','primary'].includes(m.name)
    // The blue shell of the Nexia and the 2104 is one atlas with trim and
    // lamps. The shader repaints only its enamel, see `enamel` in carFinish.ts.
    const tinted=paint||Boolean(m.userData.enamel)
    const raw=paint||m.name==='Windows'?m.clone():m
    if(m.name==='Windows'){
      coat(raw,'glass')
      raw.roughness=.2
      raw.color.setHex(0x171d1f)
    }
    if(paint){
      raw.color.setHex(0xffffff)
      coat(raw,'paint')
    }
    const material=normalizeMaterial(raw) as T.MeshStandardMaterial
    // Tiny trim pieces and glass never shaded the street. The shell and
    // wheel silhouettes now cast through one low-poly hull per model.
    // All opaque parts share receiveShadow=true so tiny body/mirror/window
    // meshes merge into the main rigid bin instead of spawning extra draws.
    o.geometry.computeBoundingSphere()
    const solid=o.castShadow&&o.geometry.boundingSphere!.radius>.25
    const receive=!material.transparent
    if(solid)hull.push({geometry:o.geometry,matrix:align.clone().multiply(o.matrixWorld)})
    // The 2107 nests Wheel*Mesh under a Wheel* hub. Only the outer
    // transform is the axle centre. Standalone wheels use their own origin.
    let pivot:T.Object3D|undefined
    for(let node:T.Object3D|null=o;node;node=node.parent){
      if(node.name.startsWith('Wheel'))pivot=node
    }
    const hub=pivot?.getWorldPosition(new T.Vector3())
    const maxTier=partMaxTier(o,material,Boolean(hub),tinted)
    let wheel:Wheel|undefined
    if(hub){
      const key=hub.toArray().map(n=>n.toFixed(2)).join()
      wheel=wheels.get(key)
      if(!wheel)wheels.set(key,wheel={hub,box:new T.Box3(),disc:new T.Matrix4(),spin:new T.Matrix4()})
      o.geometry.computeBoundingBox()
      wheel.box.union(o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld))
      addPart(o.geometry,material,receive,o.matrixWorld.clone(),tinted,maxTier,wheel)
      return
    }
    // Coated shaders read local `position` as `bodyPos`; avoid baking non-identity transforms.
    const coated=Boolean(material.defines&&'USE_CLEARCOAT' in material.defines)
    const matrix=o.matrixWorld.clone()
    if(Array.isArray(o.material)||matrix.determinant()<=0||(coated&&!isIdentity(matrix))){
      addPart(o.geometry,material,receive,matrix,tinted,maxTier)
      return
    }
    const key=`${materialKey(material)}|${receive?1:0}|${tinted?1:0}|${maxTier}|${attrLayout(o.geometry)}`
    let bin=rigidBins.get(key)
    if(!bin)rigidBins.set(key,bin={material,solid:receive,paint:tinted,maxTier,items:[]})
    bin.items.push({geometry:o.geometry,matrix})
  })
  const occDone=Boolean((globalThis as {carOcclusion?:{done?:boolean}}).carOcclusion?.done)
  for(const bin of rigidBins.values()){
    if(bin.items.length===1){
      const {geometry,matrix}=bin.items[0]
      addPart(geometry,bin.material,bin.solid,matrix,bin.paint,bin.maxTier)
      continue
    }
    const forceIndex=bin.items.some(it=>it.geometry.index!==null)
    const baked=bin.items.map(it=>bakePart(it.geometry,it.matrix,forceIndex))
    const merged=mergeGeometries(baked,false)
    for(const g of baked)g.dispose()
    if(!merged){
      for(const {geometry,matrix} of bin.items)addPart(geometry,bin.material,bin.solid,matrix,bin.paint,bin.maxTier)
      continue
    }
    merged.computeBoundingSphere()
    // Forward async `carOcclusion` bake results from the garage source buffers
    // into the merged geometry so traffic pools receive identical cavity AO.
    const mergedOcc=merged.getAttribute('carOcclusion')
    if(!occDone&&mergedOcc instanceof T.BufferAttribute){
      const occSources:OccSync['sources']=[]
      let offset=0
      for(const {geometry} of bin.items){
        const attr=geometry.getAttribute('carOcclusion')
        if(attr instanceof T.BufferAttribute)occSources.push({attr,offset,version:attr.version})
        offset+=geometry.attributes.position.count
      }
      if(occSources.length)occSyncs.push({merged:mergedOcc,sources:occSources})
    }
    addPart(merged,bin.material,bin.solid,new T.Matrix4(),bin.paint,bin.maxTier)
  }
  const wheelList=[...wheels.values()]
  for(const {hub,box,disc} of wheelList){
    const {x,r}=discFit(box,hub.x)
    disc.makeScale(r,r,r).setPosition(x,hub.y,hub.z)
  }
  // One shared pool of blurred rims for every model, 4 per car.
  const extras=ownerParts(car.name).map(({mesh,chance},i)=>({batch:pool(mesh.geometry,mesh.material,1,false,true),chance,factor:[1,17,43][i]}))
  const blurred=pool(discGeometry,discMaterial,4,false,false)
  if(!discGeometry.hasAttribute('spinBlur'))blurSlots(discGeometry,blurred.instanceMatrix.count)
  const hubs=wheelList.map(w=>w.hub.z)
  const wheelbase=Math.max(...hubs)-Math.min(...hubs)
  const steer=new T.Matrix4()
  const proxy=shadowProxy(pool,shadowHull(hull,8,8,.03,.19))
  // Far tiers share the vertex buffers and use the detailed mesh until the
  // simplifier has compiled. A model made for the player's close look gives
  // `near`, the error in metres that is enough beside it in the next lane.
  const errors=[car.userData.near??0,...carErrors.slice(1)] as number[]
  for(const {geometry,material,solid,tiers,maxTier} of sources)scheduleLods(geometry,errors.slice(0,maxTier+1),(t,g)=>{
    if(g!==geometry)(tiers[t]=pool(g,material,4,false,solid)).name=car.name
  })
  // `blur` (0..1) fades in the rim disc over the spinning wheel. Wheels
  // keep the body's tier: a coarser wheel pool would add a draw per model.
  return (pose:T.Matrix4,color:T.Color,metres:number,tier=0,curvature=0,sweep=0,twist=0,blur=0,covered=false,owner=0)=>{
    if(occSyncs.length){
      for(const sync of occSyncs){
        let changed=false
        for(const s of sync.sources){
          if(s.attr.version!==s.version){
            ;(sync.merged.array as Uint8Array).set(s.attr.array as Uint8Array,s.offset*2)
            s.version=s.attr.version
            changed=true
          }
        }
        if(changed)sync.merged.needsUpdate=true
      }
      if((globalThis as {carOcclusion?:{done?:boolean}}).carOcclusion?.done)occSyncs.length=0
    }
    stage(proxy,pose,white)
    if(covered)return
    if(tier<=1&&extras.length){
      local.multiplyMatrices(pose,align)
      for(let i=0;i<extras.length;i++){
        const {batch,chance,factor}=extras[i]
        if((owner*factor)%1<chance)stage(batch,local,white)
      }
    }
    for(const {hub,spin} of wheelList){
      // Local +X is right. The inside wheel travels a shorter arc and
      // steers more sharply. Steer around the hub after rolling the tyre.
      spin.makeRotationX(-(metres-hub.x*sweep)/Math.max(.24,hub.y))
      if(hub.z<0&&curvature){
        spin.premultiply(steer.makeRotationY(-Math.atan2(wheelbase*curvature,1-hub.x*curvature)))
      }
      spin.premultiply(shift.makeTranslation(hub.x,hub.y+Math.sign(hub.x*hub.z)*twist,hub.z)).multiply(shift.makeTranslation(-hub.x,-hub.y,-hub.z))
    }
    for(const {tiers,matrix,wheel,paint,maxTier} of parts){
      if(tier>maxTier)continue
      local.copy(matrix)
      if(wheel)local.premultiply(wheel.spin)
      stage(tiers[tier],local.premultiply(align).premultiply(pose),paint?color:white)
    }
    if(blur>.01)for(const {spin,disc} of wheelList){
      stage(blurred,local.multiplyMatrices(spin,disc).premultiply(align).premultiply(pose),white)
      // Read it after staging: a full pool has just replaced its attributes.
      const slots=discGeometry.getAttribute('spinBlur') as T.InstancedBufferAttribute
      if(rewear(slots,blurred.count-1,blur))uploadFrom0(slots,blurred.count)
    }
  }
}
