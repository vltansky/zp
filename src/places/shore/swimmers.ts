import * as T from 'three'
import {deckAngle} from '../../quayPlan.ts'

// The outer handrail on the west arm is 1 m above the deck. Two bathers
// take turns jumping feet first, surface and swim back to the piles.
const sphere=new T.SphereGeometry(.5,10,7)
const material=new T.MeshStandardMaterial({roughness:.75})
const gravity=9.81
export function bathers(){
  const mesh=new T.InstancedMesh(sphere,material,60)
  mesh.name='beach-swimmers'
  mesh.boundingSphere=new T.Sphere(new T.Vector3(-861,16,1430),14)
  const v=Math.sin(deckAngle),u=Math.cos(deckAngle)
  const pose=new T.Object3D(),color=new T.Color()
  const frame=(time:number)=>{
    let n=0
    for(const side of [-1,1]){
      const t=(time+(side>0?5:0))%10
      const air=(2+Math.sqrt(4+2*gravity*3.21))/gravity
      const swim=Math.max(0,t-air)
      const y=t<air?17.71+2*t-gravity*t*t*.5:
        14.5-Math.min(1.48,swim*8)-.59*Math.sin(Math.min(Math.PI,swim*2.9))-.58*Math.max(0,swim-7.9)
      const out=t<air?t*2.16:air*2.16+Math.sin(swim*.61)*1.1
      const x=-861+side*u*2.4-v*out,z=1429.5+side*v*2.4+u*out
      const skin=side>0?0xcc8b61:0xb67553
      function shape(a:number,h:number,d:number,width:number,height:number,depth:number,tint:number,tilt=0){
        pose.position.set(x+u*a-v*d,y+h,z+v*a+u*d)
        pose.rotation.set(0,-deckAngle,tilt,'YXZ')
        pose.scale.set(width,height,depth);pose.updateMatrix()
        mesh.setMatrixAt(n,pose.matrix);mesh.setColorAt(n++,color.setHex(tint))
      }
      shape(0,1.6,0,.215,.29,.24,skin)
      shape(0,1.697,0,.23,.138,.25,0x41332c)
      shape(0,1.2,0,.455,.65,.29,side>0?0x336b9b:0xea713f)
      shape(0,.91,0,.425,.315,.31,0x232947)
      for(const sign of [-1,1]){
        shape(sign*.115,.49,0,.163,.91,.18,skin)
        shape(sign*.112,.08,.037,.13,.12,.25,skin)
        const stroke=swim?Math.sin(swim*5+sign):.4
        shape(sign*.432,1.43+.18*stroke,.08,.62,.117,.125,skin,sign*.56*stroke)
      }
      if(swim>0&&swim<.84)for(let j=0;j<14;j++){
        const angle=j*2.4,r=swim*(1+j%3*.53)
        shape(Math.cos(angle)*r,14.5-y+swim*(3+j%4*.36-gravity*swim*.5),Math.sin(angle)*r,.1,.21,.1,0xd5f4f6)
      }
    }
    mesh.count=n
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor!.needsUpdate=true
  }
  frame(0)
  mesh.onBeforeRender=()=>frame(performance.now()*.001)
  return mesh
}
