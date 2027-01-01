import * as T from 'three'
import {fingers,rightArm} from '../cafeHands.ts'
import {flagWave} from '../flagCloth.ts'
import {aim,reachFor} from '../stride.ts'
import {flagMap} from './paint.ts'

// The player's own flag. In first person the right forearm of the café view
// holds the pole low in the corner of the screen and sweeps it from side to
// side; in third person Sam raises it over his head. The cloth waves with the
// shader of the city's flags, a printed map on a second set of coordinates.

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
const fly=2.1,drop=1.4,pole=2.55,below=.45

function cloth(){
  const nx=26,ny=12,position:number[]=[],uv:number[]=[],uv1:number[]=[],color:number[]=[],index:number[]=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const s=i/nx,t=j/ny
    // The free end droops a little, as on the city's flags.
    position.push(s*fly,-t*drop-.07*fly*s*s,0)
    uv.push(s,fly)
    uv1.push(s,1-t)
    color.push(1,1,1)
    if(i&&j){const a=j*(nx+1)+i;index.push(a-nx-2,a-nx-1,a-1,a-nx-1,a,a-1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('uv1',new T.Float32BufferAttribute(uv1,2))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(index)
  g.computeVertexNormals()
  g.computeBoundingSphere();g.boundingSphere!.radius+=.6
  return g
}

export function handFlag(body:T.Group,arms:T.Group,parent:T.Group,calm:boolean,time:{value:number}){
  const map=flagMap();map.channel=1
  const m=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.85})
  m.name='Matchday hand flag'
  m.customProgramCacheKey=()=>'matchday-hand-flag'
  m.onBeforeCompile=s=>{
    flagWave(s)
    s.uniforms.fanTime=time
    // A flag swung by hand folds far more than one in the wind.
    s.vertexShader='uniform float fanTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.z+=uv.x*(.34*sin(uv.x*5.5-fanTime*${calm?2.4:6.2})+.12*sin(uv.x*11.-fanTime*${calm?3.7:9.1}+position.y*2.));`)
  }
  const rig=new T.Group(),pivot=new T.Group()
  rig.name='Matchday hand flag'
  const stick=new T.Mesh(new T.CylinderGeometry(.017,.021,pole+below,6).translate(0,(pole-below)/2,0),new T.MeshStandardMaterial({color:0x2e2a26,roughness:.6}))
  const flag=new T.Mesh(cloth(),m)
  flag.castShadow=false;stick.castShadow=false
  pivot.position.y=pole
  pivot.add(flag)
  rig.add(stick,pivot)
  rig.visible=false
  const bone=(name:string)=>body.getObjectByName(name+'_r')!
  const upper=bone('upperarm'),elbow=bone('lowerarm'),hand=bone('hand'),middle=bone('middle_01')
  const grip=fingers(body),arm=rightArm(arms)
  arm.visible=false
  parent.add(rig,arm)
  const saved=[upper,elbow,hand,...grip.bones].map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  let posed=false
  const axis=new T.Vector3(),along=new T.Vector3(),q=new T.Quaternion(),turn=new T.Quaternion(),yAxis=new T.Vector3(0,1,0)
  // Orient the pole along `axis` and turn the cloth about it towards `trail`.
  function orient(base:T.Quaternion,trail:T.Vector3){
    q.setFromUnitVectors(yAxis,axis)
    rig.quaternion.copy(base).multiply(q)
    along.copy(trail).applyQuaternion(turn.copy(rig.quaternion).invert())
    pivot.rotation.set(0,Math.atan2(-along.z,along.x),0)
  }
  return {
    rig,
    restore(){
      if(!posed)return
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      posed=false
    },
    /** First person when the body is hidden, raised over the head when it shows. */
    pose(cam:T.PerspectiveCamera,t:number,heading:number,show:boolean){
      rig.visible=show
      arm.visible=show&&!body.visible
      if(!show)return
      for(const s of saved){s.q.copy(s.node.quaternion);s.p.copy(s.node.position)}
      posed=true
      const w=t*(calm?1.6:3.9),sweep=Math.sin(w),lag=Math.cos(w)
      // A narrow portrait screen sees less to the sides: a smaller flag swung
      // closer to the middle, so the cloth stays in the frame.
      const narrow=Math.min(1,Math.max(.45,cam.aspect/1.5))
      pivot.scale.setScalar(body.visible?1:.62+.38*narrow)
      if(!body.visible){
        const dir=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyQuaternion(cam.quaternion)
        // The pole leans away, so the cloth flies across the top of the view.
        axis.set((-.2+.42*sweep)*narrow,.72,-.7).normalize()
        orient(cam.quaternion,dir(-1,.05*lag,.3*lag).normalize())
        const wrist=cam.position.clone().add(dir((.18+.08*narrow)+.04*sweep,-.27,-.5))
        const joint=wrist.clone().add(dir(.16,-.24,.24))
        elbow.position.copy(upper.worldToLocal(joint.clone()))
        aim(elbow,pos(hand).sub(joint),wrist.clone().sub(joint))
        hand.position.copy(elbow.worldToLocal(wrist.clone()))
        aim(hand,pos(middle).sub(pos(hand)),dir(-.75,.35,-.55))
      }else{
        // Over the head on a raised right arm, swung along the shoulders.
        const f=new T.Vector3(Math.sin(heading),0,-Math.cos(heading)),r=new T.Vector3(-f.z,0,f.x)
        const shoulder=pos(upper)
        reachFor(upper,elbow,hand,middle,shoulder.clone().addScaledVector(r,.08+.1*sweep).add(new T.Vector3(0,.42,0)).addScaledVector(f,.18),
          r.clone().multiplyScalar(.9).add(new T.Vector3(0,-.3,0)),new T.Vector3(0,1,0).addScaledVector(f,.3),1)
        axis.copy(r).multiplyScalar(.45*sweep).addScaledVector(f,.18).add(new T.Vector3(0,1,0)).normalize()
        orient(new T.Quaternion(),r.clone().multiplyScalar(-Math.sign(sweep)||-1).addScaledVector(f,-.4*lag).normalize())
      }
      // The pole runs through the closed fist.
      rig.position.copy(pos(hand)).lerp(pos(middle),.55)
      rig.updateMatrixWorld(true)
      grip.close(rig.quaternion,rig.position,.02)
    }
  }
}
