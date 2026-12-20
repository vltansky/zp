import {cabin} from './cabin.ts'
import type {Riders} from './seated.ts'
import * as T from 'three'
import {shuttleMotion} from './shuttleBody.ts'
import {doorOpenings,shuttleDoor} from './busDoors.ts'
import {periodTrim} from './periodTrim.ts'
import {busBody} from './busBody.ts'
import type {Motorist} from './traffic.ts'
import {uploadOnce} from './uploadOnce.ts'

export type Pool=(geometry:T.BufferGeometry,material:T.Material,parts:number,shadow?:boolean,receive?:boolean)=>T.InstancedMesh
export type Stage=(batch:T.InstancedMesh,pose:T.Matrix4,color:T.Color)=>void
const white=new T.Color(),tint=new T.Color()
const local=new T.Matrix4(),rotate=new T.Matrix4()
const rubber=0x17191a,seal=0x222524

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

export function busFleet(pool:Pool,stage:Stage,riders:Riders,glass:T.MeshStandardMaterial,buses:T.Group){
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
  return (c:Motorist,pose:T.Matrix4,range:number,night:number,view:T.Frustum,tier=0)=>{
    const service=c.service!
    const near=range<58,vehicle=service.vehicle,paint=vehicle?.paint??0xe8b51a
    const panel=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,batch=trim)=>{
      local.makeScale(w,h,d).setPosition(x,y,z).premultiply(pose)
      stage(batch,local,tint.setHex(color))
    }
    const sign=(x:number,y:number,z:number,angle:number,w:number,tilt=0)=>{
      const ref=service.line.stops.length?service.line.ref:''
      if(!boards.has(ref))boards.set(ref,pool(new T.PlaneGeometry(),numberBoard(ref),4,false))
      local.makeScale(w,w*.43,1).premultiply(rotate.makeRotationY(angle))
      if(tilt)local.premultiply(rotate.makeRotationZ(tilt))
      local.setPosition(x,y,z).premultiply(pose)
      stage(boards.get(ref)!,local,white)
    }
    if(near){
      drawCabin(pose,service.coach,c.seed,range,view,service.passenger)
    }
    const display=near&&!service.outOfService
    if(!service.coach){
      const motion=shuttleMotion(c.seed,service.door,service.shuttle)
      const {dx,dz}=motion
      const x=shuttleDoor+dx,z=.955+dz
      const draw=motion.ruta?ruta:sprinter
      draw(pose,near,dx,dz,tier,vehicle?.paint)
      if(vehicle)periodTrim(vehicle,panel,near,dx,dz)
      if(near){
        panel(x+.352,1.237,z+.018,.165,.05,.04,rubber)
        panel(shuttleDoor,.436,.888,1.045,.05,.183,seal)
      }
      if(display){
        sign(motion.ruta?2.014:1.944,1.493,.385,Math.PI/2,.48,Math.atan(.96))
        sign(x+.17,1.606,z-.015,0,.39)
        if(service.line.stops.length)sign(.48,1.62,-.966,Math.PI,.55)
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
    coach(pose,near,0,0,tier,vehicle?.paint)
    if(vehicle)periodTrim(vehicle,panel,near,0,0)
    if(display){
      sign(3.413,1.644,.55,Math.PI/2,.48,.391)
      if(service.line.stops.length)sign(.82,1.64,-1.135,Math.PI,.6)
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
