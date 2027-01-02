import {haircut} from './portrait.ts'
import {figurePoint} from './figure.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {footContact} from './footContact.ts'
import {lightBody} from './bounceLight.ts'
import {uploadFrom0} from './instanceTint.ts'
import type {Run} from './stairPose.ts'
import {crowdRoom} from './peerCrowd.ts'
import {strapPath} from './packStraps.ts'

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
  lightBody(mat)
  const mesh=new T.InstancedMesh(mergeGeometries(geometries),mat,crowdRoom)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,new T.Color(1,1,1))
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.visible=false
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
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
// Sam's broad chest, traced by hand.
const samStraps:[number,number,number][]=[[.13,1.421,-.156],[.128,1.478,-.079],[.124,1.503,.004],[.125,1.468,.068],
  [.128,1.402,.108],[.134,1.305,.135],[.14,1.21,.131],[.155,1.14,.101],
  [.185,1.097,.005],[.162,1.102,-.098],[.139,1.132,-.158]]
function rucksack(path=samStraps,slim=false){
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
  const belts:Piece[]=[]
  for(const sign of [-1,1]){
    pieces.push(cord([[0,1.505,-.179],[sign*.092,1.493,-.179],[sign*.142,1.44,-.179],
      [sign*.166,1.35,-.179],[sign*.17,1.214,-.179]],.004,0x46464a))
    pieces.push([new RoundedBoxGeometry(.047,.129,.132,2,.021).translate(sign*.155,1.173,-.182),0x86878b])
    pieces.push([new RoundedBoxGeometry(.049,.016,.138,1,.007).translate(sign*.155,1.231,-.182),0x45454c])
    // Trace the bind-pose sweater. The straps widen over the shoulders,
    // then turn under the arms before reaching the pack's lower corners.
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
    belts.push([ribbon,0x727579])
    const buckle=new RoundedBoxGeometry(.05,.024,.017,1,.005)
    const [x,y,z]=path[6]
    belts.push([slim?buckle.translate(sign*x,y,z+.006):buckle.translate(sign*.139,1.239,.143),0x383b3c])
  }
  // A smaller bag that rests against the back instead of sinking into it.
  if(slim)for(const [g] of pieces)g.scale(.84,.97,.8).translate(0,0,-.047)
  return batch([...pieces,...belts])
}

// A soft shopper or handbag in the right hand, in world axes below the grip.
function carrier(){
  const cloth=new RoundedBoxGeometry(.105,.3,.33,3,.03).translate(0,-.36,0),p=cloth.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),low=T.MathUtils.smoothstep(-y,.2,.5),z=p.getZ(i)
    // Pinched at the mouth, sagging and dented lower down.
    p.setXYZ(i,p.getX(i)*(.6+.6*low)+.008*Math.sin(z*31+y*17),y-.02*Math.cos(z*9),z*(.86+.16*low))
  }
  cloth.computeVertexNormals()
  const pieces:Piece[]=[[cloth,0xffffff]]
  for(const side of [-1,1])
    pieces.push(cord([[side*.013,-.22,-.085],[side*.011,-.08,-.05],[0,-.012,0],[side*.011,-.08,.05],[side*.013,-.22,.085]],.0055,0xcfc9bf,12))
  return batch(pieces)
}

type Posture={frame:number;stoop:number;right:number;bag:number;real?:boolean;pack?:T.BufferGeometry;seated?:boolean}
const plain:Posture={frame:1,stoop:0,right:1,bag:0}

// Accessories use the same interpolated pose as the clothes. Attaching
// them to the instance root instead would leave them behind during a step.
export function personalEffects(group:T.Group,rig:T.Skeleton,data:Float32Array,material:T.MeshBasicMaterial){
  const poses=rig.bones.length*16
  const capMesh=cap(),packMesh=rucksack(),frames=spectacles(),bagMesh=carrier()
  const meshes:T.InstancedMesh[]=[capMesh,packMesh,frames,bagMesh]
  // One pack for each scanned body that carries one, made when it first appears.
  const fitted=new Map<T.BufferGeometry,T.InstancedMesh>()
  // Four moments of the first walk in the pose atlas.
  const steps=[0,8,16,24].map(row=>data.subarray(row*poses,(row+1)*poses))
  function packFor(body:T.BufferGeometry){
    let mesh=fitted.get(body)
    if(!mesh){
      fitted.set(body,mesh=rucksack(strapPath(body,steps,back/16),true))
      meshes.push(mesh);group.add(mesh)
    }
    return mesh
  }
  const head=rig.bones.indexOf(rig.getBoneByName('head')!)*16
  const grip=rig.bones.indexOf(rig.getBoneByName('middle_01_r')!)*16
  // Plastic carriers, canvas shoppers and leather handbags.
  const bags=[0xe9e7e2,0x2b2928,0x6b4a35,0xb8433a,0x33486b,0xd8c7a4,0x8a8a88].map(c=>new T.Color(c))
  const back=rig.bones.indexOf(rig.getBoneByName('spine_03')!)*16
  const cloth=[0x414956,0x674336,0x333235,0x586354,0x355877,0x844039,0xb1a48f].map(c=>new T.Color(c))
  // Caps in summer cotton and straw. Rucksacks keep the darker cloth.
  const caps=[0xe8e4da,0x674336,0x2d2e33,0xc9bda3,0x355877,0x844039,0xd9cfb6].map(c=>new T.Color(c))
  const pose=new T.Matrix4(),shade=footContact(crowdRoom,material)
  const left=rig.bones.indexOf(rig.getBoneByName('foot_l')!)*16
  const right=rig.bones.indexOf(rig.getBoneByName('foot_r')!)*16
  const sizing=new T.Matrix4(),axes=new T.Vector3()
  const scratchPt=new Array<number>(15).fill(0)
  group.add(capMesh,packMesh,shade.shadows,frames,bagMesh)
  let curRoot:T.Matrix4,curRow=0,curNext=0,curR=0,curT=0,curRestRow=0,curBlend=0
  let curWidth=0,curJaw=0,curYaw=0,curPosture:Posture=plain
  function sample(bone:number,shape=true){
    const walk=bone===grip?curBlend*curPosture.right:curBlend
    const rowOff=curRow*poses+bone,nextOff=curNext*poses+bone,rOff=curR*poses+bone,rNextOff=(curR+1)*poses+bone
    const ft=curT-curRow,fr=curRestRow-curR,pe=pose.elements
    for(let i=0;i<16;i++){
      const a=data[rowOff+i],b=data[nextOff+i]
      const start=data[rOff+i],rest=start+(data[rNextOff+i]-start)*fr
      pe[i]=rest+walk*(a+(b-a)*ft-rest)
    }
    if(shape){
      // Follow the shader's figure at the height where this one is worn.
      const y=bone===head?1.5:bone===back?1.3:0
      const x=pe[12]+pe[4]*y+pe[8]*.03,h=pe[13]+pe[5]*y+pe[9]*.03,z=pe[14]+pe[6]*y+pe[10]*.03
      scratchPt[12]=x;scratchPt[13]=h;scratchPt[14]=z
      figurePoint(scratchPt,curPosture.frame,curPosture.stoop,false)
      pe[12]+=scratchPt[12]-x;pe[13]+=scratchPt[13]-h;pe[14]+=scratchPt[14]-z
    }
    return pose
  }
  function atHead(){
    const anchor=sample(head).premultiply(curRoot)
    // Match the shader's neck pivot in bind space before sampling
    // the pose, so rims and cap turn together with the face.
    sizing.makeRotationY(curYaw).scale(axes.set(1+curWidth*.07,1,1))
    sizing.setPosition(-.043*Math.sin(curYaw),.005*curJaw,.043*(1-Math.cos(curYaw)))
    return anchor.multiply(sizing)
  }
  function attach(mesh:T.InstancedMesh,bone:number,key:number){
    mesh.setMatrixAt(mesh.count,bone===head?atHead():sample(bone).premultiply(curRoot))
    mesh.setColorAt(mesh.count++,(mesh===capMesh?caps:cloth)[key%cloth.length])
  }
  function fit(root:T.Matrix4,seed:number,t:number,blend:number,restRow:number,distance:number,grounded=true,width=0,jaw=0,yaw=0,run?:Run,heading=0,hair?:T.Matrix4,support=root,posture=plain){
    curRoot=root;curT=t;curRestRow=restRow;curBlend=blend
    curRow=Math.floor(t);curNext=curRow+1;curR=Math.floor(restRow)
    curWidth=width;curJaw=jaw;curYaw=yaw;curPosture=posture
    if(grounded&&!run)shade.body(support)
    if(grounded&&distance<18){
      shade.foot(support,sample(left,false),1,run,heading)
      shade.foot(support,sample(right,false),-1,run,heading)
    }
    // Hair stays with the visible body beyond the accessory cutoff.
    if(hair)hair.copy(atHead())
    if(distance>=38)return
    if(!posture.real&&distance<11&&(seed>>>13)%5===0)attach(frames,head,seed>>>17)
    if(!posture.real&&haircut(seed)==='cap')attach(capMesh,head,seed>>>8)
    // The back of a bench leaves no room for a pack.
    if(!posture.seated&&(seed>>>6)%6===0&&(!posture.real||posture.pack))attach(posture.pack?packFor(posture.pack):packMesh,back,seed>>>12)
    if(posture.bag){
      // The grip in bind space sits inside the curled fingers. The bag hangs
      // straight down from there, whatever the wrist does.
      const e=sample(grip,false).elements,x=-.557,y=1.0,z=.297
      scratchPt[12]=e[0]*x+e[4]*y+e[8]*z+e[12]
      scratchPt[13]=e[1]*x+e[5]*y+e[9]*z+e[13]
      scratchPt[14]=e[2]*x+e[6]*y+e[10]*z+e[14]
      figurePoint(scratchPt,posture.frame,posture.stoop,true)
      const small=posture.bag===2,s=(small?.7:1)*(.9+(seed>>>18)%8*.03)
      pose.makeScale(small?1.05:s,s,s).setPosition(scratchPt[12],scratchPt[13],scratchPt[14]).premultiply(root)
      bagMesh.setMatrixAt(bagMesh.count,pose)
      bagMesh.setColorAt(bagMesh.count++,bags[(seed>>>20)%bags.length])
    }
  }
  function finish(){
    shade.finish()
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i],n=mesh.count
      mesh.visible=n>0
      if(!n)continue
      uploadFrom0(mesh.instanceMatrix,n*16)
      if(mesh.instanceColor)uploadFrom0(mesh.instanceColor,n*3)
    }
  }
  return {start(){shade.start();for(let i=0;i<meshes.length;i++)meshes[i].count=0},fit,finish}
}
