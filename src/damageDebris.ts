import * as T from 'three'
import type {Prop} from './damageParts.ts'
import {mode,type Strike} from './streetDamage.ts'

const cube=new T.BoxGeometry(),paint=new T.MeshStandardMaterial({roughness:.67})
const matrix=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler(),pos=new T.Vector3(),size=new T.Vector3(),color=new T.Color()
const none={frame:(_age:number)=>{},dispose:()=>{}}

// One temporary batch per damaged bay, released on repair or page eviction.
// Shapes live in facade coordinates so a replay never depends on the camera.
export function debris(scene:T.Scene,p:Prop,hit:Strike,ground?:number){
  const {kind,front}=p
  const gate=kind==='gate',window=kind==='window',kiosk=kind==='kiosk',tree=kind==='branch'
  const stall=kind==='stall',stop=kind==='shelter'
  if(!gate&&!window&&!kiosk&&!tree&&!stall&&!stop)return none
  const mesh=new T.InstancedMesh(cube,paint,48)
  mesh.position.set(p.x,p.y,p.z)
  mesh.rotation.y=-(front?.angle??hit.angle)
  mesh.updateMatrixWorld()
  scene.add(mesh)
  const floor=ground===undefined?0:ground-p.y
  const width=front?.width??2,h=front?.height??2,broken=mode(kind,hit.power)==='break'
  const offset=kiosk?h*.5+.11:stop?-.54:.022
  const random=(i:number)=>{const n=Math.sin(i*31+p.x*2+p.z)*2837;return n-Math.floor(n)}
  let n=0
  function box(x:number,y:number,z:number,w:number,b:number,d:number,c:number,roll=0,pitch=0,yaw=0){
    q.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'))
    mesh.setMatrixAt(n,matrix.compose(pos.set(x,y,z),q,size.set(w,b,d)))
    mesh.setColorAt(n++,color.setHex(c))
  }
  function frame(age:number){
    n=0
    const t=Math.min(1,age/.92),fall=t*t,bounce=Math.sin(t*Math.PI)
    if(gate){
      const tilt=(broken?1.49:.16)*Math.min(1,fall*2)
      box(0,h*.5,.006,width,h,.024,0x272727)
      for(const side of [-1,1]){
        const pitch=side===1&&broken?.35*tilt:tilt
        const x=side*width*.247,y=.075+.5*h*Math.cos(pitch),z=.1+.5*h*Math.sin(pitch)
        box(x,y,z,width*.48,h,.063,side>0?0x676e66:0x536059,.04*side,pitch)
        for(const k of [-1,0,1])box(x+k*width*.16,y-.05*Math.sin(pitch),z+.05*Math.cos(pitch),.029,h,.035,0x46483f,.04*side,pitch)
      }
    }else if(tree){
      const y=3.6*(1-fall)+.14,z=-1.46*t
      box(.24,y,z,2.18,.093,.082,0x544132,.62*(1-t),0,.56)
      for(let i=0;i<9;i++){
        const x=random(i)*1.66-.82
        box(x,y+.13,z-x*.58,.48,.19,.33,i%2?0x637337:0x475e26,.3*i,0,.7*i)
      }
    }else{
      if(window&&hit.work){
        const tilt=hit.work==='folded'?t*t:0
        const half=Math.min(1.24,width*.49),base=floor+.04
        box(0,h*.5,.003,width*.985,h*.983,.017,0x45423c)
        for(const side of [-1,1]){
          const x=side*half,top=3.12-(side>0?1.22:.24)*tilt
          for(const depth of [.1,.72]){
            box(x,base+top/2,depth+.19*tilt,.053,top,.053,0x888781,0,.12*tilt)
          }
          for(let j=1;j<=7;j++)box(x,base+top*j/8,.41+tilt*j*.048,.047,.046,.7,0x858b87)
        }
        for(const y of [.16,1.89,2.26,2.98]){
          box(0,base+y*(1-.23*tilt),.76+y*.12*tilt,2*half,.057,.06,0xc58631,-.21*tilt)
        }
        for(let i=0;i<4;i++)box(0,base+1.85-.46*tilt,.2+i*.15+.23*tilt,half*2+.21,.065,.148,i%2?0xb49974:0x9d8569,-.21*tilt)
        finish()
        return
      }
      if(window){
        if(broken)box(0,h*.5,.003,width*.985,h*.983,.017,0x233133)
        const radius=Math.min(width,h)*.43
        for(let i=0;i<11;i++){
          const a=i*2.4,length=radius*(.48+.5*random(i))
          const x=Math.cos(a)*length,z=Math.sin(a)*length
          box(x*.5,h*.5+z*.5,.022,length,.013,.009,0xc4d6d8,a)
          box(x,h*.5+z,.024,.3*length,.009,.007,0x9cadb3,a+.64)
        }
        if(!broken){finish();return}
      }
      const goods=kiosk||stall
      for(let i=0;i<(goods?17:14);i++){
        const u=Math.min(1,t*(1.02+random(i)*.42)),a=random(i+12)
        const x=(a-.5)*Math.min(width,2.7),z=offset+u*(.26+1.26*random(i+21))
        const b=goods&&i<7?.15:.016
        const y=floor+b*.7+.042+(1-u*u)*(1.1+a*.55)+.22*bounce*(1-u)
        box(x,y,z,b>.1?.11:.05+.14*a,b,b>.1?.17:.08,b>.1?[0xb6502c,0xe1af51,0x517847][i%3]:i%2?0x749194:0xc7dddb,
          (1-u)*6*a,(1-u)*5,i*1.2)
      }
      if(stall)for(const side of [-1,1]){
        const z=side*(.38+t)
        box(side*.45,1.1*(1-fall)+.15,z,.59,.24,.44,0x925e33,bounce,0,side*.74)
        for(const k of [-1,1])box(side*.45,1.1*(1-fall)+.24,z+k*.13,.62,.09,.065,0xc39458,bounce,0,side*.74)
      }
    }
    finish()
  }
  function finish(){
    mesh.count=n
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    mesh.boundingSphere=null
  }
  return {frame,dispose(){scene.remove(mesh);mesh.dispose()}}
}
