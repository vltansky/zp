import * as T from 'three'
import data from '../data/haircuts.json'
import bob02 from '../assets/bob02.webp'
import short03 from '../assets/short03.webp'
import short04 from '../assets/short04.webp'
import ponytail01 from '../assets/ponytail01.webp'
import {pedestrianLimit} from './footTraffic.ts'
import {trackTexture} from './uploadOnce.ts'

// The diffuse maps have different exposure. Convert each to relative
// reflectance before applying the person's colour in the instance pass.
const textures=new Map<string,[string,number]>([
  ['bob02',[bob02,145]],['short03',[short03,53]],
  ['short04',[short04,35]],['ponytail01',[ponytail01,60]]
])

export function hairCards(){
  const loader=new T.TextureLoader()
  const loaded=new Set<string>()
  const entries=data.map(cut=>{
    const [url,middle]=textures.get(cut.name)!
    // Decoding a hairstyle must never hold the start screen open. Until
    // this texture is ready, draw the original rig's hair at both distances.
    const map=trackTexture(loader.load(url,()=>loaded.add(cut.name),undefined,()=>{
      console.warn('Using the original hairstyle in place of '+cut.name)
    }))
    const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.31,roughness:.77})
    material.name='Hair | '+cut.name
    material.onBeforeCompile=s=>{
      s.uniforms.gain={value:255/middle}
      s.fragmentShader='uniform float gain;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float brightness=dot(diffuseColor.rgb,vec3(.333333))*gain;
        diffuseColor.rgb=vec3(clamp(brightness*brightness,.08,2.45));
      `)
    }
    const position=new T.Float32BufferAttribute(cut.position.map(x=>x/10000),3)
    const uv=new T.Float32BufferAttribute(cut.uv.map(x=>x/10000),2)
    const levels=[cut.tri,cut.far].map(index=>{
      const g=new T.BufferGeometry()
      g.setAttribute('position',position)
      g.setAttribute('uv',uv)
      g.setIndex(index)
      g.computeVertexNormals()
      const mesh=new T.InstancedMesh(g,material,pedestrianLimit)
      mesh.setColorAt(0,new T.Color())
      mesh.castShadow=mesh.receiveShadow=true
      mesh.frustumCulled=false
      return mesh
    })
    return [cut.name,levels] as const
  })
  const batches=new Map(entries),all=entries.flatMap(([,pair])=>pair)
  return {
    all,loaded,
    start(){for(const mesh of all)mesh.count=0},
    place(name:string,distant:boolean,head:T.Matrix4,color:T.Color){
      const mesh=batches.get(name)![Number(distant)]
      mesh.setMatrixAt(mesh.count,head)
      mesh.setColorAt(mesh.count++,color)
    },
    finish(){
      for(const mesh of all){
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor!.clearUpdateRanges()
        mesh.instanceColor!.addUpdateRange(0,mesh.count*3)
        mesh.instanceColor!.needsUpdate=true
      }
    },
  }
}
