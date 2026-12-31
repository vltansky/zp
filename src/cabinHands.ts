import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {aim,rotate} from './stride.ts'
import {cabinShadowGlsl} from './cabinShadow.ts'
import {winter} from './season.ts'
import {redSleeve} from './winterCoat.ts'
import {sunThroughGlass} from './cabinLight.ts'

// The player's own arms at the wheel. The skin and the sleeves are those of
// the figure on foot, on a skeleton of their own that lives in the cabin's
// frame, so nothing here disturbs the walk.
export type Arms={arms:T.Group;body:T.Group}
type Sun=Record<string,T.IUniform>
export type Hold={at:readonly [number,number,number];tilt:number;rim:number;tube:number;eye:readonly [number,number,number]}

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
// The left hand rests a little lower, as nobody holds a wheel like a mirror.
const rest=[-1.22,.86] as const

// The street's materials with the cabin's daylight on top.
function indoors(m:T.MeshStandardMaterial,sun:Sun,toCabin:T.IUniform,elbow:T.Vector3,wrist:T.Vector3,hem:number){
  const made=m.clone(),own=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m)
  made.customProgramCacheKey=()=>key()+'|cabin-arm'
  made.onBeforeCompile=(s,r)=>{
    own.call(m,s,r)
    // The skin shader of the figure on foot knows no jacket.
    if(winter&&m.name.endsWith('.body'))redSleeve(s,elbow,wrist)
    // At arm's length the creases are finer than a pixel and only sparkle.
    s.fragmentShader=s.fragmentShader.replace('smoothstep(.00022,.0009,px)','smoothstep(.00010,.00032,px)')
    Object.assign(s.uniforms,sun,{armToCabin:toCabin})
    // Cloth stands off the elbow under it.
    if(m.name.endsWith('top'))s.vertexShader=s.vertexShader.replace('#include <skinning_vertex>','transformed+=objectNormal*.009;\n#include <skinning_vertex>')
    s.vertexShader='varying vec3 vCabin;uniform mat4 armToCabin;uniform vec3 cabinReach;\n'+s.vertexShader
      .replace('#include <project_vertex>','#include <project_vertex>\nvCabin=(armToCabin*vec4(transformed,1.)).xyz;')
      .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        #if defined(USE_SHADOWMAP)
          worldPosition.xyz+=cabinReach;
        #endif`)
    // Skin that a summer sleeve covers is left out: a bent elbow pushes it through.
    if(m.name.endsWith('.body')&&!winter){
      s.vertexShader='varying float armOut;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\narmOut=abs(position.x);')
      s.fragmentShader='varying float armOut;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(armOut<${(hem-.03).toFixed(4)})discard;`)
    }
    if(m.name.endsWith('.body'))s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',`
      diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.80)*vec3(.90,.88,.85);
      #include <lights_physical_fragment>`)
    s.fragmentShader=`varying vec3 vCabin;uniform mat3 cabinToWorld;\n${sunThroughGlass}${cabinShadowGlsl}\n`+s.fragmentShader
      .replace('#include <lights_fragment_begin>',`vec3 cabinN=transpose(cabinToWorld)*inverseTransformDirection(normal,viewMatrix);
        float cabinSunny=cabinSunlight(vCabin);
        if(cabinSunny>0.)cabinSunny*=cabinShadow(vCabin+cabinN*.012+cabinSunAt*.006,cabinN);
        ${T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=cabinSunny*.86;')}`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        // Daylight comes from ahead and from the side windows, not from the lap.
        float cabinDay=.42+.34*cabinN.y-.16*cabinN.z+.12*smoothstep(.15,.5,abs(vCabin.x+.33));
        reflectedLight.indirectDiffuse*=max(.16,cabinDay)*1.35;
        reflectedLight.indirectSpecular*=.5;`)
  }
  return made
}

export function cabinHands({arms,body}:Arms,hold:Hold,sun:Sun){
  const rig=clone(body) as T.Group
  rig.position.set(0,0,0);rig.quaternion.identity();rig.scale.setScalar(.95);rig.visible=true
  let bones:T.Skeleton|undefined
  const flesh:T.SkinnedMesh[]=[]
  rig.traverse(o=>{if(o instanceof T.SkinnedMesh){flesh.push(o);bones??=o.skeleton}})
  const sleeves:T.SkinnedMesh[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh&&(o.material as T.Material).name?.endsWith('top'))sleeves.push(o)})
  const group=new T.Object3D(),made:T.Material[]=[],meshes:T.SkinnedMesh[]=[]
  group.name='Arms at the wheel'
  const joint=(name:string)=>{
    const {bones:list,boneInverses}=bones!,v=new T.Vector3().setFromMatrixPosition(boneInverses[list.findIndex(b=>b.name===name)].clone().invert())
    v.x=Math.abs(v.x)
    return v
  }
  // Where the sleeve ends, measured along the arm of the standing figure.
  let hem=0
  for(const o of sleeves){const x=o.geometry.attributes.position;for(const i of o.geometry.index!.array)hem=Math.max(hem,Math.abs(x.getX(i)))}
  for(const source of [...arms.children,...sleeves]){
    if(!(source instanceof T.SkinnedMesh))continue
    const skin=indoors(source.material as T.MeshStandardMaterial,sun,{value:source.bindMatrix.clone()},joint('lowerarm_l'),joint('hand_l'),hem)
    let geometry=source.geometry
    if(sleeves.includes(source)){
      // Only the sleeves: the shirt itself would fill the lower screen.
      const x=geometry.attributes.position,index=geometry.index!,kept:number[]=[]
      for(let i=0;i<index.count;i+=3)if([0,1,2].every(k=>Math.abs(x.getX(index.getX(i+k)))>.175))kept.push(index.getX(i),index.getX(i+1),index.getX(i+2))
      const g=new T.BufferGeometry()
      for(const [k,a] of Object.entries(geometry.attributes))g.setAttribute(k,a as T.BufferAttribute)
      g.setIndex(kept);geometry=g
    }
    const mesh=new T.SkinnedMesh(geometry,skin)
    // Each source carries its own order of joints.
    const joints=source.skeleton.bones.map(b=>rig.getObjectByName(b.name) as T.Bone)
    mesh.bindMode='detached'
    mesh.bind(new T.Skeleton(joints,source.skeleton.boneInverses),source.bindMatrix)
    mesh.matrixAutoUpdate=false;mesh.matrix.copy(source.bindMatrix)
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),4);mesh.receiveShadow=true
    group.add(mesh);meshes.push(mesh);made.push(skin)
  }
  for(const o of flesh)o.removeFromParent()
  bones!.pose()
  // The figure faces +z, the car -z. Shoulders sit just under the eyes.
  const holder=new T.Object3D()
  holder.add(rig);holder.rotation.y=Math.PI
  holder.updateMatrixWorld(true)
  const bone=(name:string,side:string)=>rig.getObjectByName(name+side)!
  const mid=pos(bone('upperarm','_l')).add(pos(bone('upperarm','_r'))).multiplyScalar(.5)
  holder.position.set(hold.eye[0]-mid.x,hold.eye[1]-.27-mid.y,hold.eye[2]+.06-mid.z)
  holder.updateMatrixWorld(true)

  const out=new T.Vector3(0,0,1).applyAxisAngle(new T.Vector3(1,0,0),hold.tilt)
  const top=new T.Vector3(0,1,0).applyAxisAngle(new T.Vector3(1,0,0),hold.tilt),centre=new T.Vector3(...hold.at)
  const sides=(['_l','_r'] as const).map((side,i)=>{
    const upper=bone('upperarm',side),elbow=bone('lowerarm',side),hand=bone('hand',side)
    const digits=['index','middle','ring','pinky'].map(n=>[1,2,3].map(k=>bone(n+'_0'+k,side))),thumb=[1,2,3].map(k=>bone('thumb_0'+k,side))
    const s=pos(elbow).x<0?-1:1
    return {upper,elbow,hand,digits,thumb,s,a:pos(upper).distanceTo(pos(elbow)),b:pos(elbow).distanceTo(pos(hand)),start:rest[i],gripped:false}
  })
  // Palm against the outside of the rim, back of the hand towards the driver.
  function grip(arm:typeof sides[number],angle:number){
    const radial=new T.Vector3(Math.sin(angle),0,0).addScaledVector(top,Math.cos(angle))
    const along=new T.Vector3(Math.cos(angle),0,0).addScaledVector(top,-Math.sin(angle)).multiplyScalar(-arm.s) // towards the thumb
    const palm=radial.clone().multiplyScalar(-.62).addScaledVector(out,-.78).normalize()
    const ahead=radial.clone().multiplyScalar(.78).addScaledVector(out,-.62).addScaledVector(along,.22).normalize()
    palm.addScaledVector(ahead,-palm.dot(ahead)).normalize()
    const rim=centre.clone().addScaledVector(radial,hold.rim)
    const wrist=rim.clone().addScaledVector(ahead,-.088).addScaledVector(palm,-(hold.tube+.019)).addScaledVector(along,-.012)
    const {upper,elbow,hand,digits}=arm
    // Shoulder, elbow, wrist: the elbow hangs down and a little outwards.
    const from=pos(upper),axis=wrist.clone().sub(from),far=Math.min(axis.length(),(arm.a+arm.b)*.995)
    axis.normalize()
    const x=(arm.a**2-arm.b**2+far**2)/(2*far),pole=new T.Vector3(arm.s*.42,-1,.12)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const joint=from.clone().addScaledVector(axis,x).addScaledVector(pole,Math.sqrt(Math.max(0,arm.a**2-x*x)))
    aim(upper,pos(elbow).sub(from),joint.clone().sub(from))
    aim(elbow,pos(hand).sub(pos(elbow)),wrist.clone().sub(pos(elbow)))
    aim(hand,pos(digits[1][0]).sub(pos(hand)),ahead.clone())
    // Roll the hand until the row of knuckles follows the rim.
    const now=pos(digits[0][0]).sub(pos(digits[3][0])).projectOnPlane(ahead).normalize(),want=along.clone().projectOnPlane(ahead).normalize()
    rotate(hand,new T.Quaternion().setFromAxisAngle(ahead,Math.atan2(ahead.dot(now.clone().cross(want)),now.dot(want))))
    if(arm.gripped)return
    arm.gripped=true
    const bent=(a:number,spread=0)=>ahead.clone().multiplyScalar(Math.cos(a)).addScaledVector(palm,Math.sin(a)).addScaledVector(along,spread)
    for(const [i,[base,middle,tip]] of digits.entries()){
      const spread=.10-.07*i,more=.05*i
      aim(base,pos(middle).sub(pos(base)),bent(.36+more,spread))
      aim(middle,pos(tip).sub(pos(middle)),bent(1.62+more,spread*.5))
      // The last joint bends about the same axis once more.
      rotate(tip,new T.Quaternion().setFromAxisAngle(ahead.clone().cross(palm).normalize(),.85))
    }
    const [t0,t1,t2]=arm.thumb
    // The thumb closes beside the index finger, flat on the driver's side of
    // the rim, and its tip bends down over the inner edge.
    const spot=(a:number,h:number,lift:number)=>rim.clone().addScaledVector(along,a).addScaledVector(ahead,h).addScaledVector(palm,-(hold.tube+lift))
    aim(t0,pos(t1).sub(pos(t0)),spot(.024,-.044,.020).sub(pos(t0)))
    // Seen end on from the seat, the full length reads as a pointing finger.
    t1.scale.setScalar(.94)
    const way=spot(.056,-.016,.003).sub(pos(t1)).normalize()
    aim(t1,pos(t2).sub(pos(t1)),way.clone())
    rotate(t2,new T.Quaternion().setFromUnitVectors(way,way.clone().addScaledVector(palm,.30).addScaledVector(ahead,-.10).normalize()))
  }
  let last=9
  return {group,meshes,
    // Hands follow the first part of a turn, then the rim slides through them.
    steer(wheel:number){
      const swing=Math.tanh(wheel/1.15)*.72
      if(Math.abs(swing-last)<.004)return false
      last=swing
      for(const arm of sides)grip(arm,arm.start-swing)
      holder.updateMatrixWorld(true)
      return true
    },
    dispose(){for(const m of made)m.dispose()}
  }
}
