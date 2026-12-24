import * as T from 'three'
import figure from '../data/crowdFar.json'
import {pedestrianLimit} from './footTraffic.ts'

// Beyond this distance a walker is under 50 px tall on a 1080p screen.
export const farWalker=32

function unpack(text:string){
  return Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer
}

function farFigure(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(new Int16Array(unpack(figure.position)),v=>v/10000),3))
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(unpack(figure.joint)),4))
  g.setAttribute('skinWeight',new T.BufferAttribute(new Uint8Array(unpack(figure.weight)),4,true))
  // Regions from data/crowd_far.mjs: skin, top, trousers, shoes, hair.
  g.setAttribute('region',new T.Float32BufferAttribute(new Uint8Array(unpack(figure.region)),1))
  g.setIndex(new T.BufferAttribute(new Uint16Array(unpack(figure.index)),1))
  g.computeVertexNormals()
  return g
}

// Only the instances in use travel to the GPU, not the whole reserved pool.
export function send(attribute:T.InstancedBufferAttribute,count:number){
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}

// Background walkers share the pose atlas with the close ones, so the same
// person keeps the same step across the switch. All of them, clothes and
// hair included, are one draw call. `pose` adds the atlas lookup.
export function farCrowd(pose:(m:T.MeshStandardMaterial|T.MeshDepthMaterial)=>void){
  const g=farFigure()
  const pool=(size:number)=>new T.InstancedBufferAttribute(new Float32Array(size*pedestrianLimit),size)
  const phase=pool(3),slope=pool(2),top=pool(4),legs=pool(3),hair=pool(3)
  g.setAttribute('stepPhase',phase);g.setAttribute('walkSlope',slope)
  g.setAttribute('dyeTop',top);g.setAttribute('dyeLegs',legs);g.setAttribute('dyeHair',hair)
  const material=new T.MeshStandardMaterial({roughness:.88})
  material.name='Background walker'
  pose(material)
  const skinned=material.onBeforeCompile
  material.customProgramCacheKey=()=>'pedestrian-background'
  material.onBeforeCompile=(s,renderer)=>{
    skinned.call(material,s,renderer)
    s.vertexShader=`
      attribute float region;
      attribute vec4 dyeTop;
      attribute vec3 dyeLegs,dyeHair;
      varying vec3 dye;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 skin=vec3(.47,.27,.18);
      // Bare forearms below a short sleeve.
      bool bare=region<.5||region<1.5&&dyeTop.w>.5&&abs(position.x)>.36;
      dye=bare?skin:region<1.5?dyeTop.rgb:region<2.5?dyeLegs:region<3.5?vec3(.045,.04,.036):dyeHair;
    `)
    s.fragmentShader='varying vec3 dye;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=dye;')
  }
  const mesh=new T.InstancedMesh(g,material,pedestrianLimit)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  pose(depth)
  mesh.customDepthMaterial=depth
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=true
  mesh.count=0
  return {
    mesh,
    start(){mesh.count=0},
    add(root:T.Matrix4,t:number,blend:number,rest:number,grade:T.Vector2,shirt:T.Color,short:boolean,trousers:T.Color,cut:T.Color){
      const i=mesh.count++
      mesh.setMatrixAt(i,root)
      phase.setXYZ(i,t,blend,rest)
      slope.setXY(i,grade.x,grade.y)
      // Knit, seams and folds darken the close garments by about a third.
      top.setXYZW(i,shirt.r*.66,shirt.g*.66,shirt.b*.66,short?1:0)
      legs.setXYZ(i,trousers.r*.62,trousers.g*.62,trousers.b*.62)
      hair.setXYZ(i,cut.r*.5,cut.g*.5,cut.b*.5)
    },
    finish(){
      mesh.visible=mesh.count>0
      if(mesh.visible)for(const a of [mesh.instanceMatrix,phase,slope,top,legs,hair])send(a,mesh.count)
    }
  }
}
