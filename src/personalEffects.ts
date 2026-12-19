import {haircut} from './portrait.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {footContact} from './footContact.ts'
import type {Run} from './stairPose.ts'
import {pedestrianLimit} from './footTraffic.ts'

type Piece=[T.BufferGeometry,number]
function batch(parts:Piece[]){
  const geometries=parts.map(([raw,paint])=>{
    const g=raw.index?raw.toNonIndexed():raw
    const tint=new T.Color(paint),n=g.attributes.position.count
    const rgb=new T.BufferAttribute(new Float32Array(n*3),3)
    for(let i=0;i<n;i++)rgb.setXYZ(i,tint.r,tint.g,tint.b)
    g.setAttribute('color',rgb)
    return g
  })
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
  const mesh=new T.InstancedMesh(mergeGeometries(geometries),mat,pedestrianLimit)
  mesh.setColorAt(0,new T.Color())
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  return mesh
}

function cord(points:number[][],radius:number,colour:number,segments=10):Piece{
  const line=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
  return [new T.TubeGeometry(line,segments,radius,5,false),colour]
}
function cap(){
  const shell=new T.SphereGeometry(1,24,9,0,Math.PI*2,0,Math.PI*.5)
    .scale(.089,.097,.119).translate(0,1.692,.047)
  const band=new T.CylinderGeometry(1,.998,1,24,1,true)
    .scale(.0895,.011,.1195).translate(0,1.692,.047)
  const button=new T.SphereGeometry(.007,10,5).scale(1,.65,1).translate(0,1.789,.047)
  const visor=new T.SphereGeometry(1,24,6).scale(.086,.0036,.068).translate(0,1.693,.159)
  const v=visor.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i)
    v.setY(i,v.getY(i)-2.3*x*x-.15*(z-.132))
  }
  visor.computeVertexNormals()
  const panels:Piece[]=[[shell,0xffffff],[visor,0xe5e3dd],[band,0xe0dfd9],[button,0xc8c4b8]]
  for(const phi of [0,Math.PI/3,-Math.PI/3]){
    panels.push(cord(Array.from({length:19},(_,i)=>{
      const a=i*Math.PI/18
      return [.089*Math.cos(a)*Math.sin(phi),1.692+.097*Math.sin(a),.047+.119*Math.cos(a)*Math.cos(phi)]
    }),.00084,0xd5d2c8,18))
  }
  // Ease the crown out above the band. Carry the seam vertices with
  // the cloth so the stitches cannot hover above the cloth on a turn.
  const mesh=batch(panels),p=mesh.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),z=p.getZ(i),x=p.getX(i)
    const h=Math.max(0,(y-1.693)/.097),bulge=.055*Math.sin(Math.PI*h)
    p.setXYZ(i,x*(1+bulge),y+.065*(z-.047),z+(z-.047)*bulge)
  }
  return mesh
}

function spectacles(){
  const parts:Piece[]=[]
  for(const sign of [1,-1]){
    const rim=Array.from({length:29},(_,i)=>{
      const a=Math.PI*i/14
      const rounded=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.69)
      const x=.033+.025*rounded(Math.cos(a))
      return [sign*x,1.653+.016*rounded(Math.sin(a)),.164-.15*x]
    })
    parts.push(cord(rim,.0017,0xf1efe9,28))
    parts.push(cord([[.057*sign,1.66,.155],[.066*sign,1.66,.15],[.074*sign,1.658,.106],
      [.076*sign,1.654,.063],[.076*sign,1.641,.041]],.00185,0xd3cabe,12))
  }
  parts.push(cord([[-.009,1.657,.162],[0,1.66,.163],[.009,1.657,.162]],.00145,0xe1ddd4,6))
  const mesh=batch(parts)
  mesh.name='Spectacles'
  return mesh
}
function rucksack(){
  const shell=new RoundedBoxGeometry(.339,.452,.183,2,.078)
  const vertices=shell.attributes.position
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
    const shoulder=T.MathUtils.smoothstep(y,0,.23)
    vertices.setXYZ(i,x*(1-.18*shoulder),y-.9*shoulder*x*x,z*(1-.23*shoulder))
  }
  shell.computeVertexNormals()
  const pieces:Piece[]=[
    [shell.translate(0,1.278,-.17),0xe3e1de],
    cord([[-.043,1.48,-.14],[-.025,1.522,-.14],[.026,1.522,-.14],[.043,1.48,-.14]],.005,0x656970),
    [new RoundedBoxGeometry(.322,.067,.167,2,.033).translate(0,1.08,-.176),0x55595b],
    [new RoundedBoxGeometry(.279,.196,.072,2,.033).translate(0,1.19,-.262),0xa6a7ab],
    [new RoundedBoxGeometry(.239,.012,.012,1,.004).translate(0,1.251,-.299),0x393c40],
    [new RoundedBoxGeometry(.076,.049,.009,1,.004).translate(0,1.368,-.263),0xbfb4a6]
  ]
  for(const sign of [-1,1]){
    pieces.push(cord([[0,1.505,-.179],[sign*.092,1.493,-.179],[sign*.142,1.44,-.179],
      [sign*.166,1.35,-.179],[sign*.17,1.214,-.179]],.004,0x46464a))
    pieces.push([new RoundedBoxGeometry(.047,.129,.132,2,.021).translate(sign*.155,1.173,-.182),0x86878b])
    pieces.push([new RoundedBoxGeometry(.049,.016,.138,1,.007).translate(sign*.155,1.231,-.182),0x45454c])
    // Trace the bind-pose sweater. The straps widen over the shoulders,
    // then turn under the arms before reaching the pack's lower corners.
    const path=[
      [.13,1.421,-.156],[.128,1.478,-.079],[.124,1.503,.004],[.125,1.468,.068],
      [.128,1.402,.108],[.134,1.305,.135],[.14,1.21,.131],[.155,1.14,.101],
      [.185,1.097,.005],[.162,1.102,-.098],[.139,1.132,-.158]
    ]
    const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(sign*x,y,z)))
    const ribbon=new T.TubeGeometry(curve,28,.022,8,false)
    const a=ribbon.attributes.position
    for(let i=0;i<=28;i++){
      const p=curve.getPointAt(i/28)
      for(let j=i*9;j<i*9+9;j++){
        a.setXYZ(j,a.getX(j),p.y+(a.getY(j)-p.y)*.49,p.z+(a.getZ(j)-p.z)*.48)
      }
    }
    ribbon.computeVertexNormals()
    pieces.push([ribbon,0x727579])
    const buckle=new RoundedBoxGeometry(.05,.024,.017,1,.005)
    pieces.push([buckle.translate(sign*.139,1.239,.143),0x383b3c])
  }
  return batch(pieces)
}

// Accessories use the same interpolated pose as the clothes. Attaching
// them to the instance root instead would leave them behind during a step.
export function personalEffects(group:T.Group,rig:T.Skeleton,data:Float32Array,material:T.MeshBasicMaterial){
  const poses=rig.bones.length*16
  const capMesh=cap(),packMesh=rucksack(),frames=spectacles()
  const head=rig.bones.indexOf(rig.getBoneByName('head')!)*16
  const back=rig.bones.indexOf(rig.getBoneByName('spine_03')!)*16
  const cloth=[0x414956,0x674336,0x333235,0x586354,0x355877,0x844039,0xb1a48f].map(c=>new T.Color(c))
  const pose=new T.Matrix4(),shade=footContact(pedestrianLimit,material)
  const left=rig.bones.indexOf(rig.getBoneByName('foot_l')!)*16
  const right=rig.bones.indexOf(rig.getBoneByName('foot_r')!)*16
  const sizing=new T.Matrix4(),axes=new T.Vector3()
  group.add(capMesh,packMesh,shade.shadows,frames)
  function fit(root:T.Matrix4,seed:number,t:number,blend:number,restRow:number,distance:number,grounded=true,width=0,jaw=0,yaw=0,run?:Run,heading=0,hair?:T.Matrix4,support=root){
    const row=Math.floor(t),next=row+1,r=Math.floor(restRow)
    function sample(bone:number){
      for(let i=0;i<16;i++){
        const k=i+bone
        const a=data[row*poses+k],b=data[next*poses+k]
        const start=data[r*poses+k],rest=start+(data[(r+1)*poses+k]-start)*(restRow-r)
        pose.elements[i]=rest+blend*(a+(b-a)*(t-row)-rest)
      }
      return pose
    }
    function atHead(){
      const anchor=sample(head).premultiply(root)
      // Match the shader's neck pivot in bind space before sampling
      // the pose, so rims and cap turn together with the face.
      sizing.makeRotationY(yaw).scale(axes.set(1+width*.07,1,1))
      sizing.setPosition(-.043*Math.sin(yaw),.005*jaw,.043*(1-Math.cos(yaw)))
      return anchor.multiply(sizing)
    }
    function attach(mesh:T.InstancedMesh,bone:number,key:number){
      mesh.setMatrixAt(mesh.count,bone===head?atHead():sample(bone).premultiply(root))
      mesh.setColorAt(mesh.count++,cloth[key%cloth.length])
    }
    if(grounded&&!run)shade.body(support)
    if(grounded&&distance<18){
      shade.foot(support,sample(left),1,run,heading)
      shade.foot(support,sample(right),-1,run,heading)
    }
    // Hair stays with the visible body beyond the accessory cutoff.
    if(hair)hair.copy(atHead())
    if(distance>=38)return
    if(distance<11&&(seed>>>13)%5===0)attach(frames,head,seed>>>17)
    if(haircut(seed)==='cap')attach(capMesh,head,seed>>>8)
    if((seed>>>6)%6===0)attach(packMesh,back,seed>>>12)
  }
  function finish(){
    shade.finish()
    for(const mesh of [capMesh,packMesh,frames]){
      mesh.visible=mesh.count>0
      if(!mesh.count)continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor){
        mesh.instanceColor.clearUpdateRanges()
        mesh.instanceColor.addUpdateRange(0,mesh.count*3)
        mesh.instanceColor.needsUpdate=true
      }
    }
  }
  return {start(){shade.start();capMesh.count=packMesh.count=frames.count=0},fit,finish}
}
