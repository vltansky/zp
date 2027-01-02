import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {lightBody} from './bounceLight.ts'
import {figurePoint} from './figure.ts'
import {uploadFrom0} from './instanceTint.ts'
import {crowdRoom} from './peerCrowd.ts'
import type {Doing} from './handheld.ts'

// Phones and umbrellas in the hands of the street crowd. Both meshes stay out
// of the frame until somebody holds one, and draw with the shader of the bags:
// the same settings, a tint per instance and no double sides.
type Piece=[T.BufferGeometry,number]
function pieces(parts:Piece[],roughness:number){
  const g=mergeGeometries(parts.map(([raw,paint])=>{
    const g=raw.index?raw.toNonIndexed():raw,tint=new T.Color(paint),n=g.attributes.position.count
    const rgb=new Float32Array(n*3)
    for(let i=0;i<n;i++)tint.toArray(rgb,i*3)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.deleteAttribute('uv')
    return g
  }))
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness})
  lightBody(m)
  const mesh=new T.InstancedMesh(g,m,crowdRoom)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,new T.Color(1,1,1))
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=true
  mesh.count=0
  mesh.visible=false
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  return mesh
}
function phone(){
  return pieces([[new T.BoxGeometry(.071,.142,.008),0x17181a],
    [new T.PlaneGeometry(.062,.118).translate(0,.002,.0045),0xaebccd]],.35)
}
// Eight panels pulled tight between the ribs. The origin is in the fist.
const top=.8,rim=.5,ribs=8
function umbrella(){
  const cloth:number[]=[]
  const rows=[[0,top],[.2,top-.028],[.38,top-.1],[rim,top-.2]]
  const at=(k:number,row:number)=>{
    const [r,y]=rows[row],a=k*Math.PI/ribs,sag=k%2?.945:1
    return [r*sag*Math.sin(a),y+(k%2?.016*row/3:0),r*sag*Math.cos(a)]
  }
  for(let k=0;k<ribs*2;k++)for(let row=0;row<rows.length-1;row++){
    const a=at(k,row),b=at(k,row+1),c=at(k+1,row+1),d=at(k+1,row)
    // The canopy is seen from below too.
    cloth.push(...a,...b,...c,...a,...c,...b)
    if(row)cloth.push(...a,...c,...d,...a,...d,...c)
  }
  const canopy=new T.BufferGeometry()
  canopy.setAttribute('position',new T.Float32BufferAttribute(cloth,3))
  canopy.computeVertexNormals()
  return pieces([[canopy,0xffffff],
    [new T.CylinderGeometry(.0045,.0045,top+.06,5).translate(0,top/2+.02,0),0x8f9296],
    [new T.CylinderGeometry(.013,.015,.12,6).translate(0,-.03,0),0x201d1b]],.62)
}
const plain=new T.Color(1,1,1)
const colours=[0x17181c,0x17181c,0x1d2433,0x24201f,0x5b1f2b,0x23395c,0x8d2f3c,0x35523f,0xb9a27c,0x5d4a7c].map(c=>new T.Color(c))

export function handheld(group:T.Group,rig:T.Skeleton,data:Float32Array){
  const phones=phone(),umbrellas=umbrella()
  group.add(phones,umbrellas)
  const row=rig.bones.length*16,grip=rig.bones.indexOf(rig.getBoneByName('middle_01_r')!)*16
  const e=new Float32Array(16),at=new Array<number>(15).fill(0)
  const place=new T.Matrix4(),turn=new T.Euler(),size=new T.Vector3()
  function hand(t:number,walk:number,r:number,figure:{frame:number;stoop:number}){
    const a=Math.floor(t),b=Math.floor(r)
    for(let i=0;i<16;i++){
      const k=grip+i,w=data[a*row+k],q=data[b*row+k]
      const moving=w+(data[(a+1)*row+k]-w)*(t-a),still=q+(data[(b+1)*row+k]-q)*(r-b)
      e[i]=still+(moving-still)*walk
    }
    // The same grip point as for the bags, in the bind pose.
    const x=-.557,y=1,z=.297
    for(let i=0;i<3;i++)at[12+i]=e[i]*x+e[4+i]*y+e[8+i]*z+e[12+i]
    figurePoint(at,figure.frame,figure.stoop,true)
  }
  function add(mesh:T.InstancedMesh,root:T.Matrix4,scale:T.Vector3){
    place.makeRotationFromEuler(turn).scale(scale).setPosition(at[12],at[13],at[14]).premultiply(root)
    mesh.setMatrixAt(mesh.count++,place)
  }
  return {
    start(){phones.count=umbrellas.count=0},
    fit(root:T.Matrix4,seed:number,t:number,walk:number,r:number,cover:number,raise:number,doing:Doing|undefined,distance:number,figure:{frame:number;stoop:number}){
      hand(t,walk,r,figure)
      if(raise>0){
        if(distance>45||raise<.25)return
        // To the camera the back of it, to the owner the screen.
        if(doing==='photo'){turn.set(0,Math.PI,Math.PI/2);at[12]=0;at[13]+=.005}
        else turn.set(.8,Math.PI,.12)
        phones.setColorAt(phones.count,plain)
        add(phones,root,size.setScalar(1))
        return
      }
      umbrellas.setColorAt(umbrellas.count,colours[(seed>>>16)%colours.length])
      // Over the head rather than over the hand.
      turn.set(-.2,0,-.1)
      const open=.12+.88*cover
      add(umbrellas,root,size.set(open,1,open))
    },
    finish(){
      const flush=(mesh:T.InstancedMesh)=>{
        const n=mesh.count
        mesh.visible=n>0
        if(!n)return
        mesh.computeBoundingSphere()
        uploadFrom0(mesh.instanceMatrix,n*16)
        if(mesh.instanceColor)uploadFrom0(mesh.instanceColor,n*3)
      }
      flush(phones);flush(umbrellas)
    }
  }
}
