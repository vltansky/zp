import {walkSpeed} from './stride.ts'
import {personalEffects} from './personalEffects.ts'
import {contact} from './contact.ts'
import * as T from 'three'
import {pedestrianLimit,type FootTraffic} from './footTraffic.ts'
import parts from '../data/pedestrians.json'

type Skin=T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>
const frames=32,restFrames=48
const tops=[0x364054,0xbec6c1,0x7e3432,0x376780,0x9d734e,0x242e2c,0x4b575e,0x6a7558,0xd4b886]
const pants=[0x454752,0x252d37,0x807769,0x272626,0x3d5069]
const shoes=[0x363334,0x46413e,0x72452d,0x232120,0xbdbaac,0x382b24,0x453a32]
const hair=[0x613c25,0x4a3024,0xbeb4a2,0x292224,0x9b764c]
const palette=(values:number[])=>values.map(v=>new T.Color(v))

// Sample the actual walk once before the playable character starts its
// mixer. All parts of Sam share one skeleton with an identity bind matrix.
function bake(body:T.Group,skin:Skin,clips:T.AnimationClip[]){
  const mixer=new T.AnimationMixer(body)
  const walk=T.AnimationClip.findByName(clips,'Walk')
  const idle=T.AnimationClip.findByName(clips,'Idle')
  if(!walk||!idle)throw Error('Missing pedestrian animation')
  const stride=skin.skeleton.bones.length*16
  const data=new Float32Array(stride*(frames+restFrames+1))
  function sample(row:number,t:number){
    mixer.setTime(t)
    body.updateMatrixWorld(true)
    skin.skeleton.update()
    data.set(skin.skeleton.boneMatrices!,row*stride)
  }
  mixer.clipAction(walk).play()
  for(let i=0;i<frames;i++)sample(i,i/frames*walk.duration)
  mixer.stopAllAction()
  mixer.clipAction(idle).play()
  // Duplicate the first rest pose at the end for seamless interpolation.
  for(let i=0;i<=restFrames;i++)sample(frames+i,(i%restFrames)/restFrames*idle.duration)
  mixer.stopAllAction()
  mixer.uncacheRoot(body)
  body.updateMatrixWorld(true)
  const texture=new T.DataTexture(data,stride/4,frames+restFrames+1,T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  return {texture,data,cycle:walk.duration*walkSpeed}
}

function animated(m:T.MeshStandardMaterial|T.MeshDepthMaterial,texture:T.DataTexture,dyed:boolean){
  m.customProgramCacheKey=()=>dyed?'pedestrian-clothes':'pedestrian'
  m.onBeforeCompile=s=>{
    s.uniforms.poses={value:texture}
    s.vertexShader=`
      #define USE_SKINNING
      attribute vec4 skinIndex;
      attribute vec4 skinWeight;
      attribute vec3 stepPhase;
      uniform highp sampler2D poses;
      const mat4 bindMatrix=mat4(1.);
      const mat4 bindMatrixInverse=mat4(1.);
      vec4 joint(int x){
        float t=stepPhase.x;
        int y=int(t);
        vec4 v=vec4(0.);
        if(stepPhase.y>0.)v=mix(texelFetch(poses,ivec2(x,y),0),texelFetch(poses,ivec2(x,(y+1)%${frames}),0),fract(t));
        if(stepPhase.y<1.){
          int r=int(stepPhase.z);
          vec4 rest=mix(texelFetch(poses,ivec2(x,r),0),texelFetch(poses,ivec2(x,r+1),0),fract(stepPhase.z));
          v=mix(rest,v,stepPhase.y);
        }
        return v;
      }
      mat4 getBoneMatrix(float index){
        int x=int(index)*4;
        return mat4(joint(x),joint(x+1),joint(x+2),joint(x+3));
      }
    `+s.vertexShader.replace('#include <skinning_pars_vertex>','')
    // All dyed instances share one compiled program. Keep material-specific
    // exposure in a uniform so draw order cannot recolour other garments.
    if(dyed){
      const exposure=m.name.endsWith('bottom')?12:m.name.endsWith('short01')?21:m.name.endsWith('shoes01')?3.6:6
      s.uniforms.clothExposure={value:exposure}
      s.fragmentShader='uniform float clothExposure;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=vec3(clamp(value*clothExposure,.075,1.4));
      `)
    }
  }
}

export function crowd(body:T.Group,clips:T.AnimationClip[]){
  const group=new T.Group()
  const skins:Skin[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh&&parts.some(p=>p.name===o.material.name))skins.push(o as Skin)})
  const {texture,data,cycle}=bake(body,skins[0],clips)
  const effects=personalEffects(group,skins[0].skeleton,data,frames)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  animated(depth,texture,false)
  const levels=[0,1].map(lod=>{
    const phases=new T.InstancedBufferAttribute(new Float32Array(3*pedestrianLimit),3)
    const batches=skins.flatMap((o,i)=>{
      const part=parts[i]
      if(o.material.name!==part.name||o.geometry.index?.count!==part.count)throw Error('Regenerate pedestrian LODs')
      const indices=part.lod[lod]
      if(indices?.length===0)return []
      // Only the reduced index and per-instance attributes belong to the
      // crowd. Vertex buffers, skin weights and textures stay with the GLB.
      const g=new T.BufferGeometry()
      for(const [key,a] of Object.entries(o.geometry.attributes))g.setAttribute(key,a)
      g.setIndex(indices??o.geometry.index)
      g.setAttribute('stepPhase',phases)
      const m=o.material.clone(),name=m.name
      const dye=name.endsWith('top')?tops:name.endsWith('bottom')?pants:name.endsWith('short01')?hair:name.endsWith('shoes01')?shoes:undefined
      animated(m,texture,!!dye)
      const mesh=new T.InstancedMesh(g,m,pedestrianLimit)
      mesh.customDepthMaterial=depth
      mesh.frustumCulled=false
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
      return [{mesh,colors:dye&&palette(dye)}]
    })
    return {batches,phases,n:0}
  })
  const shade=contact()
  shade.opacity=.55
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1.14,1.45).rotateX(-Math.PI/2),shade,pedestrianLimit)
  shadows.frustumCulled=false
  group.add(shadows)
  const mat=new T.Matrix4(),axes=new T.Vector3(),sphere=new T.Sphere(new T.Vector3(),1.3)
  const frustum=new T.Frustum(),projection=new T.Matrix4()
  function update(flow:FootTraffic,cam:T.PerspectiveCamera){
    cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    for(const level of levels)level.n=0
    shadows.count=0
    effects.start()
    for(const w of flow.people){
      sphere.center.set(w.x,w.y+.9,w.z)
      const distance=sphere.center.distanceTo(cam.position)
      if(distance>15&&!frustum.intersectsSphere(sphere))continue
      const level=levels[Number(distance>18)],id=level.n++
      const breadth=w.scale*(.93+(w.seed%19)*.009)
      mat.makeRotationY(w.heading).scale(axes.set(breadth,w.scale,w.scale)).setPosition(w.x,w.y+.046,w.z)
      shadows.setMatrixAt(shadows.count++,mat)
      // Only the decal needs clearance above the paving.
      mat.setPosition(w.x,w.y,w.z)
      const t=w.phase%cycle/cycle*frames
      const rest=Math.fround(frames+w.rest*restFrames)
      const r=rest>=frames+restFrames?frames:rest
      level.phases.setXYZ(id,t,w.blend,r)
      if(distance<38)effects.fit(mat,w.seed,t,w.blend,r)
      for(const {mesh,colors} of level.batches){
        mesh.setMatrixAt(id,mat)
        if(colors)mesh.setColorAt(id,colors[(w.seed>>>3)%colors.length])
      }
    }
    effects.finish()
    shadows.visible=shadows.count>0
    shadows.instanceMatrix.needsUpdate=true
    for(const {batches,phases,n} of levels){
      phases.needsUpdate=true
      for(const {mesh} of batches){
        mesh.count=n
        mesh.visible=n>0
        mesh.instanceMatrix.needsUpdate=true
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      }
    }
  }
  return {group,update}
}
