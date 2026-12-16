import * as T from 'three'
import {key,random,size} from './geography.ts'
import type {District} from './stream.ts'
import {capacity,reach,lawnPoints,plantingMask,terrainStep,terrainY} from './lawnField.ts'
import {aerial} from './aerial.ts'
import {upright} from './foliage.ts'

function blades(){
  const r=random(1548)
  const vertices:number[]=[],colors:number[]=[]
  // Distribute individual blades in both axes. A single alpha-tested strip
  // makes an obvious straight row when viewed from above or along its edge.
  for(let i=0;i<9;i++){
    const a=2.4*i,radius=.41*Math.sqrt(r())
    const x=Math.cos(a)*radius,z=Math.sin(a)*radius
    const w=.017+r()*.017,dx=w*Math.cos(a+1.1),dz=w*Math.sin(a+1.1)
    vertices.push(x-dx,0,z-dz,x+dx,0,z+dz,x*1.32+.09,.38+r()*.62,z*1.38-.04)
    const tint=.118+r()*.096
    colors.push(.078,.1,.028,.093,.099,.036,tint*1.32,tint*1.53,tint*.52)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.onBeforeCompile=(shader,renderer)=>{
    upright(shader,renderer)
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float range=distance(cameraPosition.xz,instanceMatrix[3].xz);
      transformed.y*=1.-smoothstep(4.,8.5,range);`)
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
  // Copy the final painted surface only when the camera first reaches it.
  // A weak key lets page eviction reclaim the CPU mask along with its mesh.
  const canvas=ground.material.map!.image as HTMLCanvasElement
  if(canvas.width!==2*span||canvas.height!==2*span)throw Error('Unexpected near terrain resolution')
  const raw=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height)
  const p=ground.geometry.getAttribute('position')
  const value={pixels:plantingMask(raw.data,canvas.width),y:(i:number)=>p.getY(i)}
  cache.set(ground,value)
  return value
}

export function lawns(district:District){
  const template=blades()
  const mesh=new T.InstancedMesh(template.geometry,template.m,capacity)
  mesh.name='lawn'
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m=new T.Matrix4(),color=new T.Color()
  const {width,height,data:buffer}=aerial.image
  if(!buffer)throw Error("Vegetation must load before the lawn field")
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
    let count=0
    const sources=new Map<number,Sample>()
    for(const [id,ground] of owners)sources.set(id,sample(ground))
    lawnPoints(cx,cz,(x,z,seed)=>{
      // The anchor is at most sqrt(8) metres away. Cull outside the
      // nine-metre fade plus that margin without popping on the next square.
      if((x-cx)**2+(z-cz)**2>reach*reach)return
      const i=Math.floor(x/size),j=Math.floor(z/size),tile=sources.get(key(i,j))
      if(!tile)return
      const u=x-i*size,v=z-j*size
      const at=(Math.floor((v+1)*rate)*span+Math.floor((u+1)*rate))
      if(!tile.pixels[at]||!tile.pixels[at-1]||!tile.pixels[at+1]||!tile.pixels[at-span]||!tile.pixels[at+span])return
      const row=height-1-Math.floor((z+3336)*height/10563),col=Math.floor((x+4114)*width/11445)
      const green=row<0||row>=height||col<0||col>=width ? .5 : data[4*(row*width+col)+3]/255
      const strength=tile.pixels[at]/255
      const patch=.8+.16*Math.sin(x*2.14+z*.62)+.14*Math.cos(z*3.18-x)
      if((seed&255)>255*strength*(.23+.76*green)*patch)return
      const angle=(seed>>>8)*.02454
      const h=(.055+.102*((seed>>>5)&31)/31)*(.64+.56*green)*patch
      const w=.26+.24*((seed>>>11)&31)/31
      const dx=w*Math.cos(angle),dz=w*Math.sin(angle)
      const y=terrainY(u,v,size/terrainStep,tile.y)
      m.set(dx,0,dz,x, 0,h,0,y-.012, -dz,0,dx,z, 0,0,0,1)
      mesh.setMatrixAt(count,m)
      const gain=.61+.61*((seed>>>3)&31)/31
      mesh.setColorAt(count++,color.setRGB(gain*(1.1-.34*green),gain*(.78+.24*green),gain*.84))
    })
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  return {mesh,frame}
}
