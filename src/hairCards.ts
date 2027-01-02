import * as T from 'three'
import bob02 from '../assets/bob02.webp'
import short03 from '../assets/short03.webp'
import short04 from '../assets/short04.webp'
import ponytail01 from '../assets/ponytail01.webp'
import {uploadFrom0} from './instanceTint.ts'
import {crowdRoom} from './peerCrowd.ts'

// The diffuse maps have different exposure. Convert each to relative
// reflectance before applying the person's colour in the instance pass.
const textures=new Map<string,[string,number]>([
  ['bob02',[bob02,145]],['short03',[short03,53]],
  ['short04',[short04,35]],['ponytail01',[ponytail01,60]]
])

export function hairCards(){
  const loader=new T.TextureLoader()
  const loaded=new Set<string>(),ready=new Set<string>()
  const batches=new Map<string,readonly T.InstancedMesh[]>(),all:T.InstancedMesh[]=[]
  const groups=new Set<T.Group>()
  const maps=new Map<string,[T.Texture,number]>()
  for(const [name,[url,middle]] of textures){
    // Decoding a hairstyle must never hold the start screen open. Until
    // both this texture and the geometry chunk are ready, draw the original rig's hair.
    const map=loader.load(url,()=>{
      ready.add(name)
      if(batches.has(name))loaded.add(name)
    },undefined,()=>{
      console.warn('Using the original hairstyle in place of '+name)
    })
    maps.set(name,[map,middle])
  }
  void import('../data/haircuts.json').then(({default:data})=>{
    const added:T.InstancedMesh[]=[]
    for(const cut of data){
      const [map,middle]=maps.get(cut.name)!
      const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.31,roughness:.77})
      material.name='Hair | '+cut.name
      material.customProgramCacheKey=()=>'hair-card'
      material.onBeforeCompile=s=>{
        // Let the loose ends down over the shoulder blades.
        s.vertexShader='attribute float longer;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float drop=max(0.,1.63-position.y)*longer;
          float nape=1.-smoothstep(.02,.09,position.z);
          transformed.y-=drop*(.6+1.3*nape);
          transformed.z-=drop*nape*.62;
          transformed.x*=1.-.9*drop;
        `)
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
        const longer=new T.InstancedBufferAttribute(new Float32Array(crowdRoom),1).setUsage(T.DynamicDrawUsage)
        const g=new T.BufferGeometry()
        g.setAttribute('position',position)
        g.setAttribute('uv',uv)
        g.setAttribute('longer',longer)
        g.setIndex(index)
        g.computeVertexNormals()
        const mesh=new T.InstancedMesh(g,material,crowdRoom)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.setColorAt(0,new T.Color(1,1,1))
        mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
        mesh.count=0
        mesh.visible=false
        mesh.castShadow=mesh.receiveShadow=true
        mesh.frustumCulled=false
        mesh.matrixAutoUpdate=false
        mesh.matrixWorldAutoUpdate=false
        return mesh
      })
      batches.set(cut.name,levels)
      added.push(...levels)
      all.push(...levels)
      if(ready.has(cut.name))loaded.add(cut.name)
    }
    for(const group of groups)group.add(...added)
  },error=>{
    console.warn('Using the original hairstyles',error)
  })
  return {
    all,loaded,
    attach(group:T.Group){
      groups.add(group)
      if(all.length)group.add(...all)
    },
    start(){for(let i=0;i<all.length;i++)all[i].count=0},
    place(name:string,distant:boolean,head:T.Matrix4,color:T.Color,longer=0){
      const mesh=batches.get(name)![Number(distant)]
      const length=mesh.geometry.attributes.longer as T.BufferAttribute
      if(length.getX(mesh.count)!==longer){
        length.setX(mesh.count,longer)
        mesh.userData.longerDirty=true
      }
      mesh.setMatrixAt(mesh.count,head)
      mesh.setColorAt(mesh.count++,color)
    },
    finish(){
      for(let i=0;i<all.length;i++){
        const mesh=all[i],n=mesh.count
        mesh.visible=n>0
        if(!n)continue
        uploadFrom0(mesh.instanceMatrix,n*16)
        uploadFrom0(mesh.instanceColor!,n*3)
        if(mesh.userData.longerDirty){
          uploadFrom0(mesh.geometry.attributes.longer as T.BufferAttribute,n)
          mesh.userData.longerDirty=false
        }
      }
    },
  }
}
