import {vergePlants} from './vergePlants.ts'
import {vergeSpecies} from './herbaceous.ts'
import * as T from 'three'
import {key,size} from './geography.ts'
import type {District} from './stream.ts'
import {bladeCluster,coverAt,capacity,reach,lawnPoints,plantingMask,terrainStep,terrainY} from './lawnField.ts'
import {aerial} from './aerial.ts'
import {upright} from './foliage.ts'

function blades(){
  const {positions,colors,indices}=bladeCluster()
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.onBeforeCompile=(shader,renderer)=>{
    upright(shader,renderer)
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float range=distance(cameraPosition.xz,instanceMatrix[3].xz);
      transformed.y*=1.-smoothstep(3.8,7.6,range);`)
  }
  return {geometry,m}
}

type Ground=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
type Sample={pixels:Uint8Array;y:(i:number)=>number}
const rate=4,span=(size+2)*rate
const cache=new WeakMap<Ground,Sample>()
function sample(ground:Ground){
  const cached=cache.get(ground)
  if(cached)return cached
  const p=ground.geometry.getAttribute('position')
  const precomputed=ground.userData.lawnMask as Uint8Array|undefined
  let pixels:Uint8Array
  if(precomputed){
    pixels=precomputed
  }else{
    // Synchronous arrival pages built on main thread fall back to reading the canvas.
    const canvas=ground.material.map!.image as HTMLCanvasElement
    if(canvas.width!==2*span||canvas.height!==2*span)throw Error('Unexpected near terrain resolution')
    const raw=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height)
    pixels=plantingMask(raw.data,canvas.width)
  }
  const value={pixels,y:(i:number)=>p.getY(i)}
  cache.set(ground,value)
  return value
}

export function lawns(district:District){
  const edge=vergePlants(district.world)
  const template=blades()
  const mesh=new T.InstancedMesh(template.geometry,template.m,capacity)
  mesh.name='lawn'
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m=new T.Matrix4(),color=new T.Color()
  const {width,height,data:buffer}=aerial.image
  if(!(buffer instanceof Uint8Array))throw Error("Vegetation must load before the lawn field")
  const data=buffer
  let lastX=Infinity,lastZ=Infinity
  const owners=new Map<number,Ground>()
  function frame(camera:T.Vector3){
    const cx=4*Math.floor(camera.x/4)+2,cz=4*Math.floor(camera.z/4)+2
    let changed=cx!==lastX||cz!==lastZ
    if(changed)owners.clear()
    for(let i=Math.floor((cx-reach)/size);i<=Math.floor((cx+reach)/size);i++){
      for(let j=Math.floor((cz-reach)/size);j<=Math.floor((cz+reach)/size);j++){
        const id=key(i,j),page=district.pages.get(id)
        const ground=page?.lod===0?page.ground:undefined
        if(owners.get(id)===ground)continue
        changed=true
        if(ground)owners.set(id,ground)
        else owners.delete(id)
      }
    }
    if(!changed)return
    lastX=cx;lastZ=cz
    edge.reset(cx,cz)
    let count=0
    const sources=new Map<number,Sample>()
    for(const [id,ground] of owners)sources.set(id,sample(ground))
    lawnPoints(cx,cz,(x,z,seed)=>{
      // The anchor is at most sqrt(8) metres away. Cull outside the
      // 7.6 m fade plus that margin without popping on the next square.
      if((x-cx)**2+(z-cz)**2>reach*reach)return
      const i=Math.floor(x/size),j=Math.floor(z/size),tile=sources.get(key(i,j))
      if(!tile)return
      const u=x-i*size,v=z-j*size
      const at=(Math.floor((v+1)*rate)*span+Math.floor((u+1)*rate))
      if(!tile.pixels[at]||!tile.pixels[at-1]||!tile.pixels[at+1]||!tile.pixels[at-span]||!tile.pixels[at+span])return
      const herb=vergeSpecies(tile.pixels,at,span,seed)
      if(herb)edge.add(herb,x,terrainY(u,v,size/terrainStep,tile.y),z,seed)
      const green=coverAt(data,width,height,(x+4114)/11445,1-(z+3336)/10563)
      const strength=tile.pixels[at]/255
      // Separate acceptance from rotation and height. Sharing their bits
      // made all the surviving stems on a dry verge lean the same way.
      const word=Math.imul(seed^0x713f,0x7feb352d)
      const form=(word^(word>>>16))>>>0
      const patch=.87+.20*Math.sin(x*2.14+z*.62+Math.sin(z*1.28))+.16*Math.cos(z*3.18-x)
      if((seed&255)>255*strength*(.23+.76*green)*patch)return
      const angle=(form&255)*.02454
      const h=(.045+.109*((form>>>8)&255)/255)*(.72+.69*green)*patch
      const w=.31+.19*((form>>>16)&255)/255
      const dx=w*Math.cos(angle),dz=w*Math.sin(angle)
      const y=terrainY(u,v,size/terrainStep,tile.y)
      m.set(dx,0,dz,x, 0,h,0,y-.012, -dz,0,dx,z, 0,0,0,1)
      mesh.setMatrixAt(count,m)
      const gain=.67+.53*(form>>>24)/255
      mesh.setColorAt(count++,color.setRGB(gain*(1.1-.34*green),gain*(.78+.24*green),gain*.84))
    })
    edge.finish()
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  return {mesh:edge.group.add(mesh),frame}
}
