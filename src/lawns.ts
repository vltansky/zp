import {plantingPixels} from './plantingPixels.ts'
import {vergePlants} from './vergePlants.ts'
import {vergeSpecies} from './herbaceous.ts'
import * as T from 'three'
import {key,size} from './geography.ts'
import type {District} from './stream.ts'
import {bladeCluster,coverAt,capacity,reach,lawnPoints,terrainStep,terrainY} from './lawnField.ts'
import {aerial} from './aerial.ts'
import {upright} from './foliage.ts'
import {uploadFrom0} from './instanceTint.ts'

function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}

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
  const pixels=plantingPixels(ground.material.map!.image as HTMLCanvasElement)
  if(pixels.length!==span*span)throw Error('Unexpected near terrain resolution')
  const p=ground.geometry.getAttribute('position')
  const pos=p.array,stride=p.itemSize
  const value={pixels,y:(i:number)=>pos[i*stride+1]}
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
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  mesh.updateMatrixWorld=skipStaticMatrixWorld
  edge.group.matrixAutoUpdate=edge.group.matrixWorldAutoUpdate=false
  edge.group.updateMatrixWorld=skipStaticMatrixWorld
  const matrices=mesh.instanceMatrix.array as Float32Array
  const colors=mesh.instanceColor.array as Float32Array
  const {width,height,data:buffer}=aerial.image
  if(!(buffer instanceof Uint8Array))throw Error("Vegetation must load before the lawn field")
  const data=buffer
  const reach2=reach*reach,cols=size/terrainStep
  let lastX=Infinity,lastZ=Infinity
  const owners=new Map<number,Ground>()
  const sources=new Map<number,Sample>()
  let curCx=0,curCz=0,count=0,lastTileId=NaN,lastTile:Sample|undefined
  function plant(x:number,z:number,seed:number){
    // The anchor is at most sqrt(8) metres away. Cull outside the
    // 7.6 m fade plus that margin without popping on the next square.
    const dx0=x-curCx,dz0=z-curCz
    if(dx0*dx0+dz0*dz0>reach2)return
    const i=Math.floor(x/size),j=Math.floor(z/size),tileId=key(i,j)
    if(tileId!==lastTileId){lastTileId=tileId;lastTile=sources.get(tileId)}
    const tile=lastTile
    if(!tile)return
    const u=x-i*size,v=z-j*size
    const at=(Math.floor((v+1)*rate)*span+Math.floor((u+1)*rate))
    if(!tile.pixels[at]||!tile.pixels[at-1]||!tile.pixels[at+1]||!tile.pixels[at-span]||!tile.pixels[at+span])return
    const herb=vergeSpecies(tile.pixels,at,span,seed)
    if(herb)edge.add(herb,x,terrainY(u,v,cols,tile.y),z,seed)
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
    const y=terrainY(u,v,cols,tile.y)
    const o=count<<4
    matrices[o]=dx;matrices[o+1]=0;matrices[o+2]=-dz;matrices[o+3]=0
    matrices[o+4]=0;matrices[o+5]=h;matrices[o+6]=0;matrices[o+7]=0
    matrices[o+8]=dz;matrices[o+9]=0;matrices[o+10]=dx;matrices[o+11]=0
    matrices[o+12]=x;matrices[o+13]=y-.012;matrices[o+14]=z;matrices[o+15]=1
    const gain=.67+.53*(form>>>24)/255
    const c=count*3
    colors[c]=gain*(1.1-.34*green)
    colors[c+1]=gain*(.78+.24*green)
    colors[c+2]=gain*.84
    count++
  }
  function frame(camera:T.Vector3){
    const cx=4*Math.floor(camera.x/4)+2,cz=4*Math.floor(camera.z/4)+2
    let changed=cx!==lastX||cz!==lastZ
    if(changed)owners.clear()
    const i0=Math.floor((cx-reach)/size),i1=Math.floor((cx+reach)/size)
    const j0=Math.floor((cz-reach)/size),j1=Math.floor((cz+reach)/size)
    for(let i=i0;i<=i1;i++){
      for(let j=j0;j<=j1;j++){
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
    sources.clear()
    for(const [id,ground] of owners)sources.set(id,sample(ground))
    curCx=cx;curCz=cz;count=0;lastTileId=NaN;lastTile=undefined
    lawnPoints(cx,cz,plant)
    edge.finish()
    mesh.count=count
    mesh.visible=count>0
    if(count){
      uploadFrom0(mesh.instanceMatrix,count*16)
      uploadFrom0(mesh.instanceColor!,count*3)
      mesh.computeBoundingSphere()
    }
  }
  return {mesh:edge.group.add(mesh),frame}
}
