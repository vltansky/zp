import {vergePlants} from './vergePlants.ts'
import {vergeSpecies} from './herbaceous.ts'
import * as T from 'three'
import {key,size} from './geography.ts'
import type {District} from './stream.ts'
import {bladeCluster,coverAt,capacity,reach,lawnPoints,plantingMask,terrainStep,terrainY} from './lawnField.ts'
import {aerial} from './aerial.ts'
import {upright} from './foliage.ts'
import {time} from './surface.ts'

function blades(fadeStart:number,fadeEnd:number,fadeInStart=0,fadeInEnd=0){
  const {positions,colors,indices}=bladeCluster()
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.customProgramCacheKey=()=>`lawn-blades-${fadeStart}-${fadeEnd}-${fadeInStart}`
  m.onBeforeCompile=(shader,renderer)=>{
    upright(shader,renderer)
    shader.uniforms.windClock=time
    shader.vertexShader='uniform float windClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 bladeWorld=instanceMatrix[3].xz;
      float range=distance(cameraPosition.xz,bladeWorld);
      float grow=${fadeInEnd>0?`smoothstep(${fadeInStart.toFixed(1)},${fadeInEnd.toFixed(1)},range)*`:''}(1.-smoothstep(${fadeStart.toFixed(1)},${fadeEnd.toFixed(1)},range));
      float wave=sin(windClock*1.9+bladeWorld.x*.42+bladeWorld.y*.31+sin(bladeWorld.y*.18))*0.18;
      float tip=transformed.y*transformed.y;
      transformed.x+=wave*tip;
      transformed.z+=wave*.6*tip;
      transformed.y*=grow;`)
  }
  return {geometry,m}
}

const farReach=23
const farStep=.68
const farCapacity=Math.ceil((2*farReach/farStep+2)**2)

type Ground=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
type Sample={pixels:Uint8Array;y:(i:number)=>number}
const rate=4,span=(size+2)*rate
const cache=new WeakMap<Ground,Sample>()
function sample(ground:Ground){
  const cached=cache.get(ground)
  if(cached)return cached
  const p=ground.geometry.getAttribute('position')
  const prebuilt=ground.userData.lawn as Uint8Array|undefined
  if(prebuilt){
    const value={pixels:prebuilt,y:(i:number)=>p.getY(i)}
    cache.set(ground,value)
    return value
  }
  // Synchronous fallback when the terrain worker did not precompute the mask.
  // A weak key lets page eviction reclaim the CPU mask along with its mesh.
  const canvas=ground.material.map!.image as HTMLCanvasElement
  if(canvas.width!==2*span||canvas.height!==2*span)throw Error('Unexpected near terrain resolution')
  const raw=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height)
  const value={pixels:plantingMask(raw.data,canvas.width),y:(i:number)=>p.getY(i)}
  cache.set(ground,value)
  return value
}

export function lawns(district:District){
  const edge=vergePlants(district.world)
  const template=blades(6.8,10.2)
  const farTemplate=blades(15.5,22.5,6.2,9.2)
  const mesh=new T.InstancedMesh(template.geometry,template.m,capacity)
  mesh.name='lawn'
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const farMesh=new T.InstancedMesh(farTemplate.geometry,farTemplate.m,farCapacity)
  farMesh.name='lawn-mid'
  farMesh.receiveShadow=true
  farMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m=new T.Matrix4(),color=new T.Color()
  const {width,height,data:buffer}=aerial.image
  if(!(buffer instanceof Uint8Array))throw Error("Vegetation must load before the lawn field")
  const data=buffer
  let lastX=Infinity,lastZ=Infinity
  const owners=new Map<number,Ground>()
  function frame(camera:T.Vector3,skip=false){
    // At highway speeds blades within 7.6 m are invisible under the car.
    // Skip rebuilding every 4 m until slowing down, hiding stale blades once past.
    if(skip){
      if(mesh.visible&&(camera.x-lastX)**2+(camera.z-lastZ)**2>reach*reach){
        mesh.visible=false
        farMesh.visible=false
        lastX=lastZ=Infinity
        edge.reset(Infinity,Infinity)
        edge.finish()
      }
      return
    }
    const cx=4*Math.floor(camera.x/4)+2,cz=4*Math.floor(camera.z/4)+2
    let changed=cx!==lastX||cz!==lastZ
    if(changed)owners.clear()
    for(let i=Math.floor((cx-farReach)/size);i<=Math.floor((cx+farReach)/size);i++){
      for(let j=Math.floor((cz-farReach)/size);j<=Math.floor((cz+farReach)/size);j++){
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
    let count=0,farCount=0
    const sources=new Map<number,Sample>()
    for(const [id,ground] of owners)sources.set(id,sample(ground))
    lawnPoints(cx,cz,(x,z,seed)=>{
      // The anchor is at most sqrt(8) metres away. Cull outside the
      // vertex fade plus that margin without popping on the next square.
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
      const patch=.88+.20*Math.sin(x*2.14+z*.62+Math.sin(z*1.28))+.16*Math.cos(z*3.18-x)
      if((seed&255)>255*strength*(.38+.62*green)*patch)return
      const angle=(form&255)*.02454
      const h=(.062+.132*((form>>>8)&255)/255)*(.78+.64*green)*patch
      const w=.36+.22*((form>>>16)&255)/255
      const dx=w*Math.cos(angle),dz=w*Math.sin(angle)
      const y=terrainY(u,v,size/terrainStep,tile.y)
      m.set(dx,0,dz,x, 0,h,0,y-.012, -dz,0,dx,z, 0,0,0,1)
      mesh.setMatrixAt(count,m)
      const gain=.69+.51*(form>>>24)/255
      mesh.setColorAt(count++,color.setRGB(gain*(1.08-.34*green),gain*(.80+.24*green),gain*.82))
    })
    // Tier-2 mid-range grass clumps (6.5..22.5 m) eliminate the flat green carpet in parks and avenues.
    const a0=Math.floor((cx-farReach)/farStep),a1=Math.ceil((cx+farReach)/farStep)
    const b0=Math.floor((cz-farReach)/farStep),b1=Math.ceil((cz+farReach)/farStep)
    for(let a=a0;a<=a1;a++)for(let b=b0;b<=b1;b++){
      let seed=Math.imul(a,73856093)^Math.imul(b,19349663)
      seed=Math.imul(seed^(seed>>>16),0x7feb352d)
      seed=Math.imul(seed^(seed>>>15),0x846ca68b)
      seed^=seed>>>16
      const s=seed>>>16
      const x=(a+(seed&255)/256)*farStep,z=(b+((seed>>>8)&255)/256)*farStep
      const r2=(x-cx)**2+(z-cz)**2
      if(r2<32||r2>farReach*farReach||farCount>=farCapacity)continue
      const i=Math.floor(x/size),j=Math.floor(z/size),tile=sources.get(key(i,j))
      if(!tile)continue
      const u=x-i*size,v=z-j*size
      const at=(Math.floor((v+1)*rate)*span+Math.floor((u+1)*rate))
      if(!tile.pixels[at]||!tile.pixels[at-1]||!tile.pixels[at+1]||!tile.pixels[at-span]||!tile.pixels[at+span])continue
      const green=coverAt(data,width,height,(x+4114)/11445,1-(z+3336)/10563)
      const strength=tile.pixels[at]/255
      if((s&255)>255*strength*(.46+.54*green))continue
      const word=Math.imul(s^0x51a7,0x7feb352d)
      const form=(word^(word>>>16))>>>0
      const angle=(form&255)*.02454
      const h=(.095+.145*((form>>>8)&255)/255)*(.82+.58*green)
      const w=.72+.36*((form>>>16)&255)/255
      const dx=w*Math.cos(angle),dz=w*Math.sin(angle)
      const y=terrainY(u,v,size/terrainStep,tile.y)
      m.set(dx,0,dz,x, 0,h,0,y-.016, -dz,0,dx,z, 0,0,0,1)
      farMesh.setMatrixAt(farCount,m)
      const gain=.68+.46*(form>>>24)/255
      farMesh.setColorAt(farCount++,color.setRGB(gain*(1.04-.30*green),gain*(.80+.22*green),gain*.80))
    }
    edge.finish()
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,count*16)
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.clearUpdateRanges()
      mesh.instanceColor!.addUpdateRange(0,count*3)
      mesh.instanceColor!.needsUpdate=true
      mesh.computeBoundingSphere()
    }
    farMesh.count=farCount
    farMesh.visible=farCount>0
    if(farCount){
      farMesh.instanceMatrix.clearUpdateRanges()
      farMesh.instanceMatrix.addUpdateRange(0,farCount*16)
      farMesh.instanceMatrix.needsUpdate=true
      farMesh.instanceColor!.clearUpdateRanges()
      farMesh.instanceColor!.addUpdateRange(0,farCount*3)
      farMesh.instanceColor!.needsUpdate=true
      farMesh.computeBoundingSphere()
    }
  }
  return {mesh:edge.group.add(mesh,farMesh),frame}
}
