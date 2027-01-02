import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {aim,rotate} from './stride.ts'
import {cabinShadowGlsl} from './cabinShadow.ts'
import {winter} from './season.ts'
import {sunThroughGlass} from './cabinLight.ts'

// The player's own arms at the wheel. The skin and the sleeves are those of
// the figure on foot, on a skeleton of their own that lives in the cabin's
// frame, so nothing here disturbs the walk.
export type Arms={arms:T.Group;body:T.Group}
type Sun=Record<string,T.IUniform>
export type Hold={at:readonly [number,number,number];tilt:number;rim:number;tube:number;eye:readonly [number,number,number]}

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
// The left hand rests a little lower, as nobody holds a wheel like a mirror.
const rest=[-1.30,1.12] as const

// A quilted winter sleeve in the pose of the standing figure: baffles from the
// shoulder down, then a knitted cuff that stands a little off the wrist.
function quilted(shoulder:T.Vector3,elbow:T.Vector3,wrist:T.Vector3,bones:readonly [number,number]){
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist)-.012,all=a+b,turns=28
  const upper=elbow.clone().sub(shoulder).normalize(),lower=wrist.clone().sub(elbow).normalize()
  const at:number[]=[],uv:number[]=[],skin:number[]=[],weight:number[]=[],index:number[]=[]
  const side=new T.Vector3().crossVectors(upper,new T.Vector3(0,0,1)).normalize()
  const ring=(d:number,r:number)=>{
    const bend=T.MathUtils.smoothstep(d,a-.05,a+.05),way=upper.clone().lerp(lower,bend).normalize()
    const c=d<a?shoulder.clone().addScaledVector(upper,d):elbow.clone().addScaledVector(lower,d-a)
    const u=side.clone().addScaledVector(way,-side.dot(way)).normalize(),v=way.clone().cross(u)
    for(let j=0;j<=turns;j++){
      const q=j/turns*Math.PI*2,p=c.clone().addScaledVector(u,Math.cos(q)*r).addScaledVector(v,Math.sin(q)*r)
      at.push(p.x,p.y,p.z);uv.push(j/turns,d);skin.push(bones[0],bones[1],0,0);weight.push(1-bend,bend,0,0)
    }
  }
  const cuff=.034,rows:(readonly [number,number])[]=[]
  for(let i=0;i<=90;i++){
    const d=.04+(all-cuff-.04)*i/90,t=d/all,puff=Math.abs(Math.sin((all-cuff-d)/.046*Math.PI))**.55
    rows.push([d,T.MathUtils.lerp(.066,.0405,t**1.3)+.0065*puff])
  }
  for(const [d,r] of [[.002,.0375],[.006,.0365],[.030,.0350],[.034,.0335],[.033,.0310],[.012,.0300]] as const)rows.push([all-cuff+d,r])
  for(const [d,r] of rows)ring(d,r)
  const w=turns+1
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<turns;j++){const k=i*w+j;index.push(k,k+1,k+w,k+1,k+w+1,k+w)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

// The street's materials with the cabin's daylight on top.
function indoors(m:T.MeshStandardMaterial,sun:Sun,toCabin:T.IUniform,hidden:string){
  const made=m.clone(),own=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m)
  made.customProgramCacheKey=()=>key()+'|cabin-arm'
  made.onBeforeCompile=(s,r)=>{
    own.call(m,s,r)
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
    // Skin that a sleeve covers is left out: a bent elbow pushes it through.
    if(m.name.endsWith('.body')){
      s.vertexShader='varying float armOut;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\narmOut=${hidden};`)
      s.fragmentShader='varying float armOut;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(armOut<0.)discard;`)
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
        reflectedLight.indirectDiffuse*=max(.20,cabinDay)*2.;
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
  // Below zero under the sleeve. The winter cuff cuts straight across the
  // forearm: a line down the figure would take the thumb with it.
  const elbow=joint('lowerarm_l'),wrist=joint('hand_l'),way=wrist.clone().sub(elbow),long=way.length()-.040
  const glsl=(v:T.Vector3)=>`vec3(${v.toArray().map(n=>n.toFixed(5)).join()})`
  const hidden=winter?`dot(vec3(abs(position.x),position.yz)-${glsl(elbow)},${glsl(way.normalize())})-${long.toFixed(4)}`:`abs(position.x)-${(hem-.03).toFixed(4)}`
  for(const source of [...arms.children,...winter?[]:sleeves]){
    if(!(source instanceof T.SkinnedMesh))continue
    const skin=indoors(source.material as T.MeshStandardMaterial,sun,{value:source.bindMatrix.clone()},hidden)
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
  const quilts:T.BufferGeometry[]=[]
  if(winter)for(const side of ['_l','_r']){
    const names=['upperarm','lowerarm','hand'].map(n=>n+side),{bones:list,boneInverses}=bones!
    const spots=names.map(n=>new T.Vector3().setFromMatrixPosition(boneInverses[list.findIndex(b=>b.name===n)].clone().invert()))
    const geometry=quilted(spots[0],spots[1],spots[2],[0,1])
    const skin=indoors(new T.MeshStandardMaterial({name:'jacket',color:0x6f2325,roughness:.78,side:T.DoubleSide}),sun,{value:new T.Matrix4()},hidden)
    const mesh=new T.SkinnedMesh(geometry,skin)
    mesh.bindMode='detached'
    mesh.bind(new T.Skeleton(names.slice(0,2).map(n=>rig.getObjectByName(n) as T.Bone),names.slice(0,2).map(n=>boneInverses[list.findIndex(b=>b.name===n)])),new T.Matrix4())
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),4);mesh.receiveShadow=true
    group.add(mesh);meshes.push(mesh);made.push(skin);quilts.push(geometry)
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
    return {upper,elbow,hand,digits,thumb,s,a:pos(upper).distanceTo(pos(elbow)),b:pos(elbow).distanceTo(pos(hand)),start:rest[i],
      rest:[upper,elbow,hand,...digits.flat(),...thumb].map(o=>[o,o.quaternion.clone()] as const)}
  })
  // Least and most bend of the three joints, half the thickness of the finger
  // there, and how far round the rim a relaxed finger goes in all.
  const limits=[[-.15,1.4],[.2,1.8],[.15,1.1]] as const,half=[.0105,.0098,.0088],round=[1.4,2.65,3.35]
  // The palm meets the rim from outside and the fingers go round behind it, so
  // the driver sees the hand from its thumb's edge. How far each finger joint
  // bends follows from the thickness of the rim: it closes until it touches.
  function grip(arm:typeof sides[number],angle:number){
    const radial=new T.Vector3(Math.sin(angle),0,0).addScaledVector(top,Math.cos(angle))
    const along=new T.Vector3(Math.cos(angle),0,0).addScaledVector(top,-Math.sin(angle)).multiplyScalar(-arm.s) // towards the thumb
    const over=.30,away=out.clone().multiplyScalar(-Math.cos(over)).addScaledVector(radial,Math.sin(over))
    const palm=radial.clone().multiplyScalar(-Math.cos(over)).addScaledVector(out,-Math.sin(over))
    const rim=centre.clone().addScaledVector(radial,hold.rim)
    const {upper,elbow,hand,digits,thumb}=arm
    const ahead=new T.Vector3(),lower=new T.Vector3(),from=pos(upper)
    for(const [o,q] of arm.rest)o.quaternion.copy(q)
    // The hand lies in line with the forearm as far as the rim lets it.
    let slant=.5
    for(let pass=0;pass<3;pass++){
      ahead.copy(away).multiplyScalar(Math.cos(slant)).addScaledVector(along,Math.sin(slant))
      const wrist=rim.clone().addScaledVector(ahead,-.076).addScaledVector(palm,-(hold.tube+.017)).addScaledVector(along,-.008)
      // Shoulder, elbow, wrist: the elbow hangs down and a little outwards.
      const axis=wrist.clone().sub(from),far=Math.min(axis.length(),(arm.a+arm.b)*.995)
      axis.normalize()
      const x=(arm.a**2-arm.b**2+far**2)/(2*far),pole=new T.Vector3(arm.s*.42,-1,.12)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      const joint=from.clone().addScaledVector(axis,x).addScaledVector(pole,Math.sqrt(Math.max(0,arm.a**2-x*x)))
      lower.copy(wrist).sub(joint)
      if(pass<2){slant=T.MathUtils.clamp(Math.atan2(lower.dot(along),lower.dot(away)),.12,.50);continue}
      aim(upper,pos(elbow).sub(from),joint.clone().sub(from))
      aim(elbow,pos(hand).sub(pos(elbow)),wrist.clone().sub(pos(elbow)))
    }
    // Roll the hand until the row of knuckles follows the rim. As in a real arm
    // the forearm takes most of that turn, or the wrist would wring like a rag.
    for(const share of [.65,1]){
      aim(hand,pos(digits[1][0]).sub(pos(hand)),ahead.clone())
      const now=pos(digits[0][0]).sub(pos(digits[3][0])).projectOnPlane(ahead).normalize(),want=along.clone().projectOnPlane(ahead).normalize()
      const roll=Math.atan2(ahead.dot(now.clone().cross(want)),now.dot(want))
      if(share<1)rotate(elbow,new T.Quaternion().setFromAxisAngle(lower.normalize(),roll*share))
      else rotate(hand,new T.Quaternion().setFromAxisAngle(ahead,roll))
    }
    for(const [i,chain] of digits.entries()){
      let heading=0
      const spread=[.16,.06,-.02,-.08][i]
      for(const [k,bone] of chain.entries()){
        const at=pos(bone),next=chain[k+1]
        const r=at.clone().sub(rim)
        // The rim is round: its middle beside this finger lies a little inwards.
        const s=r.dot(along);r.addScaledVector(radial,s*s/(2*hold.rim))
        const x=r.dot(away),y=r.dot(palm),d=Math.hypot(x,y),reach=hold.tube+half[k]
        const middle=Math.atan2(-y,-x),touch=middle-Math.asin(Math.min(1,reach/Math.max(d,reach)))
        // Along the tangent on the far side.
        const [least,most]=limits[k],bend=T.MathUtils.clamp(Math.atan2(Math.sin(touch-heading-Math.PI),Math.cos(touch-heading-Math.PI))+Math.PI,0,Math.PI*2)
        const turn=Math.min(T.MathUtils.clamp(bend>Math.PI?bend-Math.PI*2:bend,least,most),round[k]-heading)
        heading+=turn
        const way=away.clone().multiplyScalar(Math.cos(heading)).addScaledVector(palm,Math.sin(heading)).addScaledVector(along,spread)
        if(next)aim(bone,pos(next).sub(at),way)
        else rotate(bone,new T.Quaternion().setFromAxisAngle(away.clone().cross(palm).normalize(),turn))
      }
    }
    // The thumb lies along the driver's side of the rim and bends with it.
    const [t0,t1,t2]=thumb
    const spot=(a:number,side:number,lift:number)=>rim.clone().addScaledVector(along,a).addScaledVector(radial,side-a*a/(2*hold.rim)).addScaledVector(out,hold.tube+lift)
    aim(t0,pos(t1).sub(pos(t0)),spot(.007,.011,.0155).sub(pos(t0)))
    aim(t1,pos(t2).sub(pos(t1)),spot(.052,.000,.0100).sub(pos(t1)))
    const way=pos(t2).sub(pos(t1)).normalize()
    rotate(t2,new T.Quaternion().setFromUnitVectors(way,spot(.080,-.004,.0075).sub(pos(t2)).normalize()))
  }
  // The right hand on the gear lever: the palm lies over the knob, the forearm
  // behind it. `knob` is its middle in the cabin's frame.
  const shifter=sides.find(a=>a.s>0)!,atWheel=shifter.rest.map(([o])=>o.quaternion.clone())
  function grasp(knob:T.Vector3){
    const {upper,elbow,hand,digits,thumb}=shifter,from=pos(upper)
    for(const [o,q] of shifter.rest)o.quaternion.copy(q)
    const ahead=new T.Vector3(-.16,-.42,-1).normalize(),palm=new T.Vector3(-.10,-1,.40).projectOnPlane(ahead).normalize(),inward=new T.Vector3().crossVectors(palm,ahead)
    const wrist=knob.clone().addScaledVector(ahead,-.072).addScaledVector(palm,-.040)
    const axis=wrist.clone().sub(from),far=Math.min(axis.length(),(shifter.a+shifter.b)*.995)
    axis.normalize()
    const x=(shifter.a**2-shifter.b**2+far**2)/(2*far),pole=new T.Vector3(.55,-.8,.5)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const joint=from.clone().addScaledVector(axis,x).addScaledVector(pole,Math.sqrt(Math.max(0,shifter.a**2-x*x)))
    aim(upper,pos(elbow).sub(from),joint.clone().sub(from))
    aim(elbow,pos(hand).sub(pos(elbow)),wrist.clone().sub(pos(elbow)))
    const lower=wrist.clone().sub(joint).normalize()
    for(const share of [.65,1]){
      aim(hand,pos(digits[1][0]).sub(pos(hand)),ahead.clone())
      const now=pos(digits[0][0]).sub(pos(digits[3][0])).projectOnPlane(ahead).normalize()
      const want=inward.clone().multiplyScalar(Math.sign(inward.x)*-1).projectOnPlane(ahead).normalize()
      const roll=Math.atan2(ahead.dot(now.clone().cross(want)),now.dot(want))
      rotate(share<1?elbow:hand,new T.Quaternion().setFromAxisAngle(share<1?lower:ahead,roll*share))
    }
    // Fingers close loosely over the front of the knob, the thumb on its side.
    const curl=ahead.clone().cross(palm).normalize()
    for(const chain of digits)for(const [k,bone] of chain.entries())rotate(bone,new T.Quaternion().setFromAxisAngle(curl,[.50,.72,.45][k]))
    rotate(thumb[0],new T.Quaternion().setFromAxisAngle(curl,.35))
  }
  let last=9,held=0
  return {group,meshes,
    // Takes the right hand off the rim, 0 on the wheel to 1 on the lever.
    reach(part:number,knob:T.Vector3){
      if(!part&&!held)return false
      if(!held)for(const [i,[o]] of shifter.rest.entries())atWheel[i].copy(o.quaternion)
      held=part
      if(part)grasp(knob)
      for(const [i,[o]] of shifter.rest.entries())part?o.quaternion.slerpQuaternions(atWheel[i],o.quaternion.clone(),part):o.quaternion.copy(atWheel[i])
      holder.updateMatrixWorld(true)
      return true
    },
    // Hands follow the first part of a turn, then the rim slides through them.
    steer(wheel:number){
      const swing=Math.tanh(wheel/1.15)*.72
      if(Math.abs(swing-last)<.004)return false
      last=swing
      for(const arm of sides)grip(arm,arm.start-swing)
      if(held)for(const [i,[o]] of shifter.rest.entries())atWheel[i].copy(o.quaternion)
      holder.updateMatrixWorld(true)
      return true
    },
    dispose(){for(const m of [...made,...quilts])m.dispose()}
  }
}
