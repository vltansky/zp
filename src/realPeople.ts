import * as T from 'three'
import source from '../assets/people.glb'
import {device} from './deviceProfile.ts'
import {figureShader} from './figure.ts'
import {pedestrianLimit} from './footTraffic.ts'
import {rematrix} from './instanceTint.ts'
import {loadModel} from './models.ts'
import {winter} from './season.ts'
import {jacket,winterCoat} from './winterCoat.ts'

// Passers-by from Microsoft Rocketbox, fitted to Sam's skeleton by
// data/rocketbox_people.mjs. They read the same poses as he does.
const realNear=9
const unit=1/8000

type RealLook={shirt:T.Color;legs:T.Color;hair:T.Color}
type Pool={mesh:T.InstancedMesh;phases:T.InstancedBufferAttribute;slopes:T.InstancedBufferAttribute;gaze:T.InstancedBufferAttribute;dyes:T.InstancedBufferAttribute;room:T.Box3}

function headTurn(s:T.WebGLProgramParametersWithUniforms){
  // The whole head turns about the neck; the collar follows by its weights.
  s.vertexShader='attribute vec4 gaze;\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>',`
      float turning=dot(skinWeight,step(abs(skinIndex-51.),vec4(.5)))+.45*dot(skinWeight,step(abs(skinIndex-50.),vec4(.5)));
      mat2 turn=mat2(mix(1.,gaze.y,turning),gaze.x*turning,-gaze.x*turning,mix(1.,gaze.y,turning));
      #include <beginnormal_vertex>
      objectNormal.xz=turn*objectNormal.xz;
    `)
    .replace('#include <begin_vertex>',`
      vec3 transformed=position*${unit};
      transformed.xz=turn*(transformed.xz-vec2(0.,.043))+vec2(0.,.043);
    `)
}

export function realPeople(group:T.Group,pose:(m:T.MeshStandardMaterial|T.MeshDepthMaterial)=>void){
  const kinds:{near:Pool;far:Pool;look:RealLook}[]=[]
  const spot=new T.Vector3()
  let ready=false
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  const bend=(m:T.MeshStandardMaterial|T.MeshDepthMaterial,key:string)=>{
    pose(m)
    const skinned=m.onBeforeCompile
    m.customProgramCacheKey=()=>key
    m.onBeforeCompile=(s,renderer)=>{
      skinned.call(m,s,renderer)
      // These bodies have shoulders and waists of their own.
      s.vertexShader=s.vertexShader.replace(figureShader,'')
      headTurn(s)
      if(m===depth){
        s.vertexShader=s.vertexShader.replace('#include <skinbase_vertex>','#include <skinbase_vertex>\nfloat turning=0.;mat2 turn=mat2(1.);')
        return
      }
      s.uniforms.shirtMean={value:m.userData.shirtMean}
      s.vertexShader='attribute vec4 dye;\nflat varying vec4 shirtDye;\n'+s.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\nshirtDye=dye;')
      s.fragmentShader='flat varying vec4 shirtDye;uniform float shirtMean;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        if(vMapUv.x>.625&&vMapUv.y>.625){
          if(diffuseColor.a<.42)discard;
        }else{
          float shirt=step(vMapUv.y,.625)*smoothstep(.96,.68,diffuseColor.a)*shirtDye.w;
          float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))/shirtMean;
          diffuseColor.rgb=mix(diffuseColor.rgb,shirtDye.rgb*min(.74*value,1.2),shirt);
        }
        diffuseColor.a=1.;
      `)
      if(winter)winterCoat(s,`position*${unit}`,'shirtDye.rgb',true)
    }
  }
  bend(depth,'real-person-depth')
  void loadModel(source).then(({scene})=>{
    const added:T.InstancedMesh[]=[]
    for(const node of scene.children){
      const pools:Pool[]=[]
      let look:RealLook|undefined
      node.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        const loaded=o.material as T.MeshStandardMaterial
        const {shirt,legs,hair}=loaded.userData as Record<keyof RealLook,number[]>
        look??={shirt:new T.Color(...shirt),legs:new T.Color(...legs),hair:new T.Color(...hair)}
        const map=loaded.map!
        map.anisotropy=Math.min(4,device.anisotropy)
        const m=new T.MeshStandardMaterial({map,roughness:.82,side:T.DoubleSide})
        m.name='Real | '+node.name
        m.userData.shirtMean=.2126*shirt[0]+.7152*shirt[1]+.0722*shirt[2]
        bend(m,'real-person')
        const g=new T.BufferGeometry()
        for(const [key,a] of Object.entries(o.geometry.attributes))g.setAttribute(key,a as T.BufferAttribute)
        g.setIndex(o.geometry.index)
        const pool=()=>new T.InstancedBufferAttribute(new Float32Array(4*pedestrianLimit),4).setUsage(T.DynamicDrawUsage)
        const phases=pool(),slopes=pool(),gaze=pool(),dyes=pool()
        g.setAttribute('stepPhase',phases);g.setAttribute('walkSlope',slopes);g.setAttribute('gaze',gaze);g.setAttribute('dye',dyes)
        const mesh=new T.InstancedMesh(g,m,pedestrianLimit)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.customDepthMaterial=depth
        mesh.count=0
        mesh.visible=false
        mesh.castShadow=mesh.receiveShadow=true
        mesh.boundingSphere=new T.Sphere()
        mesh.matrixAutoUpdate=false
        mesh.matrixWorldAutoUpdate=false
        pools.push({mesh,phases,slopes,gaze,dyes,room:new T.Box3()})
        added.push(mesh)
      })
      kinds.push({near:pools[0],far:pools[1],look:look!})
    }
    group.add(...added)
    ready=true
  }).catch(error=>console.warn('Using Sam for every passer-by',error))
  return {
    get ready(){return ready},
    // Women come first in the file, six of each.
    kind(seed:number,soft:boolean){
      const half=kinds.length/2
      return (soft?0:half)+(Math.imul(seed^(seed>>>15),0x2c1b3c6d)>>>0)%half
    },
    look(kind:number){return kinds[kind].look},
    start(){
      for(const {near,far} of kinds)for(const pool of [near,far]){
        pool.mesh.count=0
        pool.room.makeEmpty()
      }
    },
    add(kind:number,distance:number,root:T.Matrix4,t:number,blend:number,rest:number,swing:number,grade:T.Vector2,yaw:number,shirt:T.Color|undefined){
      if(winter)shirt=jacket(kind*977+(shirt?.getHex()??0))
      const pool=distance<realNear?kinds[kind].near:kinds[kind].far,i=pool.mesh.count++
      rematrix(pool.mesh.instanceMatrix,i,root)
      pool.room.expandByPoint(spot.setFromMatrixPosition(root))
      pool.phases.setXYZW(i,t,blend,rest,swing)
      pool.slopes.setXYZW(i,grade.x,grade.y,0,0)
      pool.gaze.setXYZW(i,Math.sin(yaw),Math.cos(yaw),0,0)
      pool.dyes.setXYZW(i,shirt?.r??0,shirt?.g??0,shirt?.b??0,shirt?1:0)
    },
    finish(){
      for(const {near,far} of kinds)for(const {mesh,phases,slopes,gaze,dyes,room} of [near,far]){
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        // Head to feet and a stride around everybody in this batch.
        room.getBoundingSphere(mesh.boundingSphere!).radius+=2.2
        for(const [a,n] of [[mesh.instanceMatrix,16],[phases,4],[slopes,4],[gaze,4],[dyes,4]] as const){
          a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*n);a.needsUpdate=true
        }
      }
    }
  }
}
