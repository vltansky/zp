import {cabin} from './cabin.ts'
import type {Riders} from './seated.ts'
import * as T from 'three'
import {shuttleMotion} from './shuttleBody.ts'
import {doorOpenings,shuttleDoor} from './busDoors.ts'
import {busBody} from './busBody.ts'
import type {Motorist} from './traffic.ts'
import {uploadOnce} from './uploadOnce.ts'
import {poleBase,poleGauge,poleTip,trolleyAxles,trolleyBody,trolleyDoorSide,trolleyDoors,trolleyLength,wheelRadius} from './trolleybusBody.ts'

export type Pool=(geometry:T.BufferGeometry,material:T.Material,parts:number,shadow?:boolean,receive?:boolean)=>T.InstancedMesh
export type Stage=(batch:T.InstancedMesh,pose:T.Matrix4,color:T.Color)=>void
const white=new T.Color(),tint=new T.Color()
const local=new T.Matrix4(),rotate=new T.Matrix4()
const rubber=0x17191a,seal=0x222524,paint=0xe8b51a

// Plates are shared by relation number. Unlisted stops don't gain a
// route number just because a bus relation runs along the same road.
function numberBoard(ref:string){
  const c=document.createElement('canvas')
  c.width=384;c.height=160
  const g=c.getContext('2d')!
  g.fillStyle='#e8e2cd';g.fillRect(0,0,384,160)
  g.fillStyle='#18232c';g.font='900 148px Arial';g.textBaseline='middle';g.textAlign='center'
  if(ref)g.fillText(ref,191,89,360)
  else{
    g.font='900 53px Arial';g.fillText('МАРШРУТНЕ',192,46,362)
    g.font='900 77px Arial';g.fillText('ТАКСІ',192,117,362)
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshStandardMaterial({map,roughness:.73})
}

// Wire pair centre to the right of a trolleybus at its pole shoes, or nothing.
export type WireAt=(c:Motorist)=>number|undefined
const up=new T.Vector3(0,1,0),dir=new T.Vector3(),turn=new T.Quaternion(),scale=new T.Vector3(),at=new T.Vector3()

export function busFleet(pool:Pool,stage:Stage,riders:Riders,glass:T.MeshStandardMaterial,buses:T.Group,wireAt:WireAt=()=>undefined){
  const detail=new T.MeshStandardMaterial({roughness:.67,metalness:.12})
  const coach=busBody(buses,'Bogdan',glass,pool,stage)
  const sprinter=busBody(buses,'Sprinter',glass,pool,stage)
  const ruta=busBody(buses,'Ruta',glass,pool,stage)
  const drawCabin=cabin(pool,stage,riders)
  const doorGlass=pool(new T.PlaneGeometry(),glass,4,false)
  const trim=pool(new T.BoxGeometry(),detail,128)
  const cylinders=pool(new T.CylinderGeometry(.5,.5,1,22).rotateX(Math.PI/2),detail,20)
  const boards=new Map<string,T.InstancedMesh>()
  const lamp=pool(new T.BoxGeometry(),new T.MeshBasicMaterial(),4,false)
  const trolley=trolleyBody(glass,pool,stage)
  const pole=pool(new T.CylinderGeometry(1,1,1,8).translate(0,.5,0),detail,2)
  // From the hinge at `from` to `to`, both in the vehicle frame.
  const rod=(pose:T.Matrix4,from:readonly number[],to:readonly number[],r:number,color:number)=>{
    dir.set(to[0]-from[0],to[1]-from[1],to[2]-from[2])
    const len=dir.length()
    turn.setFromUnitVectors(up,dir.normalize())
    local.compose(at.set(from[0],from[1],from[2]),turn,scale.set(r,len,r)).premultiply(pose)
    stage(pole,local,tint.setHex(color))
  }
  return (c:Motorist,pose:T.Matrix4,range:number,night:number,view:T.Frustum,tier=0)=>{
    const service=c.service!
    const near=range<58
    const panel=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,batch=trim)=>{
      local.makeScale(w,h,d).setPosition(x,y,z).premultiply(pose)
      stage(batch,local,tint.setHex(color))
    }
    const sign=(x:number,y:number,z:number,angle:number,w:number,tilt=0)=>{
      const ref=service.line.stops.length?service.line.ref:''
      if(!boards.has(ref))boards.set(ref,pool(new T.PlaneGeometry(),numberBoard(ref),3,false))
      local.makeScale(w,w*.43,1).premultiply(rotate.makeRotationY(angle))
      if(tilt)local.premultiply(rotate.makeRotationZ(tilt))
      local.setPosition(x,y,z).premultiply(pose)
      stage(boards.get(ref)!,local,white)
    }
    if(near&&!service.trolleybus){
      drawCabin(pose,service.coach,c.seed,range,view,service.passenger)
    }
    const display=near&&!service.outOfService
    if(service.trolleybus){
      trolley(pose,tier)
      const half=trolleyLength/2
      if(display){
        sign(half+.03,2.66,0,Math.PI/2,.62)
        sign(.35+.75,2.7,trolleyDoorSide+.01,0,.5)
        sign(-half-.03,2.5,.55,-Math.PI/2,.45)
      }
      // Poles on the pair when it is in reach, else hooked down on the roof.
      const lateral=range<140?wireAt(c):undefined
      const tip=lateral===undefined?undefined:poleTip(lateral)
      for(const k of [-1,1]){
        const base=[poleBase[0],poleBase[1],k*poleGauge]
        const end=tip?[tip[0],tip[1],tip[2]+k*poleGauge]:[-half+.2,3.22,k*poleGauge]
        rod(pose,base,end,.028,0x3a3d3f)
        if(near)panel(end[0],end[1]-.04,end[2],.22,.08,.07,0x202224)
      }
      for(const side of [-1,1]){
        trolleyAxles.forEach((x,i)=>{
          const wide=i?.52:.3,r=wheelRadius
          panel(x,r,side*(1.25-wide/2-.02),2*r,2*r,wide,rubber,cylinders)
          panel(x,r,side*1.24,r*1.1,r*1.1,.03,0x858582,cylinders)
          if(!near)return
          for(let j=0;j<6;j++){
            const a=j*Math.PI/3-c.metres/r
            panel(x+Math.cos(a)*.17,r+Math.sin(a)*.17,side*1.255,.06,.06,.02,0x24272a)
          }
        })
        if(night>.03)panel(half+.03,.72,side*.93,.03,.15,.24,0xffe8b4,lamp)
        if(c.braking||night>.03)panel(-half-.03,.77,side*1.03,.03,.2,.17,c.braking?0xff2714:0x992519,lamp)
      }
      for(const [x,w] of trolleyDoors){
        // Two leaves fold inward to the opening edges as the door opens.
        const width=(w-.02)*(.5-.42*service.door)
        for(const side of [-1,1]){
          const dx=x+side*(w-width)/2
          panel(dx,1.37,trolleyDoorSide-.03,width,1.98,.04,0xe7e2d2)
          if(!near)continue
          panel(dx,1.62,trolleyDoorSide-.005,width*.78,1.3,1,0xffffff,doorGlass)
          panel(dx,.58,trolleyDoorSide-.01,width*.86,.3,.02,0x2c5b94)
        }
      }
      return
    }
    if(!service.coach){
      const motion=shuttleMotion(c.seed,service.door,service.shuttle)
      const {dx,dz}=motion
      const x=shuttleDoor+dx,z=.955+dz
      const draw=motion.ruta?ruta:sprinter
      draw(pose,near,dx,dz,tier)
      if(near){
        panel(x+.352,1.237,z+.018,.165,.05,.04,rubber)
        panel(shuttleDoor,.436,.888,1.045,.05,.183,seal)
      }
      if(display){
        sign(motion.ruta?2.014:1.944,1.493,.385,Math.PI/2,.48,Math.atan(.96))
        sign(x+.17,1.606,z-.015,0,.39)
        sign(-2.85,1.66,.4,-Math.PI/2,.37)
      }
      for(const side of [-1,1]){
        for(const axle of [-1.78,1.78]){
          panel(axle,.355,side*.879,.71,.71,.221,rubber,cylinders)
          panel(axle,.355,side*.991,.408,.408,.034,0x92928b,cylinders)
          if(!near)continue
          panel(axle,.355,side*1.009,.319,.319,.021,0x626362,cylinders)
          panel(axle,.355,side*1.024,.162,.162,.036,0x8b8b88,cylinders)
          for(let j=0;j<6;j++){
            const a=j*Math.PI/3-c.metres/.355
            panel(axle+Math.cos(a)*.125,.355+Math.sin(a)*.125,side*1.021,.042,.042,.016,seal)
          }
        }
        panel(motion.ruta?2.883:2.693,.876,side*.69,.072,.095,.154,night>.03?0xffebbd:0xafa993,lamp)
        if(c.braking||night>.03)panel(-2.874,1.13,side*.875,.038,.138,.093,c.braking?0xff301c:0x9b281c,lamp)
      }
      return
    }
    coach(pose,near,0,0,tier)
    if(display){
      sign(3.413,1.644,.55,Math.PI/2,.48,.391)
      sign(1.35,1.58,1.115,0,.49)
      sign(-3.566,1.63,.61,-Math.PI/2,.43)
    }
    for(const side of [-1,1]){
      for(const x of [2.17,-1.35]){
        panel(x,.43,side*.963,.86,.86,.286,rubber,cylinders)
        panel(x,.43,side*1.111,.472,.472,.046,0x858582,cylinders)
        if(!near)continue
        panel(x,.43,side*1.144,.362,.362,.028,0x505050,cylinders)
        panel(x,.43,side*1.16,.195,.195,.065,0x888881,cylinders)
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3-c.metres/.43
          panel(x+Math.cos(a)*.15,.43+Math.sin(a)*.15,side*1.161,.058,.058,.021,0x24272a)
        }
      }
      if(night>.03)panel(3.574,.806,side*.705,.046,.139,.306,0xffe8b4,lamp)
      if(c.braking||night>.03)panel(-3.533,.80,side*.841,.043,.092,.112,c.braking?0xff2714:0x992519,lamp)
    }
    for(const [x,w] of doorOpenings){
      const width=(w-.02)*(.5-.43*service.door)
      for(const side of [-1,1]){
        const dx=x+side*(w-width)/2
        if(!near||width<.09)panel(dx,1.426,1.12,width,1.93,.052,seal)
        else{
          panel(dx,.831,1.12,width,.743,.052,seal)
          panel(dx,2.316,1.12,width,.151,.052,seal)
          panel(dx,.838,1.151,width*.9,.68,.022,paint)
          panel(dx,2.306,1.151,width*.9,.076,.022,paint)
          for(const edge of [-1,1]){
            panel(dx+edge*width*.448,1.72,1.12,width*.106,1.051,.052,seal)
            panel(dx+edge*width*.449,1.72,1.151,width*.057,1.051,.022,paint)
          }
          panel(dx,1.72,1.141,width*.8,1.047,1,0xffffff,doorGlass)
          panel(dx,.836,1.167,width*.79,.526,.021,0x21282a)
          panel(dx,1.331,1.179,width*.76,.026,.028,0xcac9b7)
        }
      }
    }
  }
}
