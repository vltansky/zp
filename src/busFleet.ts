import {cabin} from './cabin.ts'
import {device} from './deviceProfile.ts'
import type {Riders} from './seated.ts'
import {cityBus,longBody} from './bulk.ts'
import {trolleyModel} from './trolleyModel.ts'
import {trolleyRoof} from './trolleyBus.ts'
import type {World} from './geography.ts'
import {boardRef,type Service} from './busNetwork.ts'
import * as T from 'three'
import {shuttleMotion} from './shuttleBody.ts'
import {doorOpenings,shuttleDoor} from './busDoors.ts'
import {periodTrim} from './periodTrim.ts'
import {busWheels,crosswise} from './busWheels.ts'
import {wheelGeometry} from './carWheels.ts'
import {lodPools} from './vehicleLod.ts'
import {fittingMaterial} from './carFittings.ts'
import {busBody} from './busBody.ts'
import {busLamps} from './busLamps.ts'
import type {Motorist} from './traffic.ts'
import {rearAd} from './avenuePosters.ts'
import type {Rear2016} from './sobornyiAds2016.ts'
import {finish} from './startupWork.ts'
import {uploadOnce} from './uploadOnce.ts'
import {type ThreeDoor,poleBase,poleGauge,poleTip,trolleyAxles,trolleyBody,trolleyDoorSide,trolleyDoors,trolleyLeaf,trolleyLength,wheelRadius} from './trolleybusBody.ts'

export type Pool=(geometry:T.BufferGeometry,material:T.Material,parts:number,shadow?:boolean,receive?:boolean)=>T.InstancedMesh
export type Stage=(batch:T.InstancedMesh,pose:T.Matrix4,color:T.Color)=>void
const white=new T.Color(),tint=new T.Color()
const local=new T.Matrix4(),rotate=new T.Matrix4()
const rubber=0x17191a,seal=0x222524

export {boardRef}
function numberBoard(ref:string){
  const c=document.createElement('canvas')
  c.width=384;c.height=160
  const g=c.getContext('2d')!
  g.fillStyle='#e9e5d7';g.fillRect(0,0,384,160)
  g.strokeStyle='#494736';g.lineWidth=4;g.strokeRect(7,7,370,146)
  g.fillStyle='#18232c';g.font='900 155px Arial';g.textBaseline='middle';g.textAlign='center'
  if(ref)g.fillText(ref,191,88,340)
  else{
    g.font='900 53px Arial';g.fillText('МАРШРУТНЕ',192,46,362)
    g.font='900 77px Arial';g.fillText('ТАКСІ',192,117,362)
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.73})
}

// Wire pair centre to the right of a trolleybus at its pole shoes, or nothing.
export type WireAt=(c:Motorist)=>number|undefined
const up=new T.Vector3(0,1,0),dir=new T.Vector3(),turn=new T.Quaternion(),scale=new T.Vector3(),at=new T.Vector3()
const sides=[-1,1] as const,shuttleAxles=[-1.78,1.78] as const,coachAxles=[2.17,-1.35] as const
const trolleyWheelSlots=[[trolleyAxles[0],.19],[trolleyAxles[1],.19],[trolleyAxles[1],.52]] as const

export const busFleet=(...parts:Parameters<typeof busFleetSteps>)=>finish(busFleetSteps(...parts))
// In steps, because each body takes a slow phone a tenth of a second or more.
export function *busFleetSteps(pool:Pool,stage:Stage,riders:Riders,glass:T.MeshStandardMaterial,buses:T.Group,wireAt:WireAt=()=>undefined,w?:World,drawCabin=cabin(pool,stage,riders)){
  const roof=w&&trolleyRoof(w,pool,stage),ivory=new T.Color(0xf3f1e7)
  const detail=new T.MeshStandardMaterial({roughness:.67,metalness:.12})
  const coach=busBody(buses,'Bogdan',glass,pool,stage)
  yield
  const sprinter=busBody(buses,'Sprinter',glass,pool,stage)
  yield
  const ruta=busBody(buses,'Ruta',glass,pool,stage)
  yield
  const doorGlass=pool(new T.PlaneGeometry(),glass,4,false)
  // Trim, wheels, trolleybus door leaves, and roof poles sit inside or above
  // the bus/trolleybus shadowProxy hull; keep receiving shadows without casting.
  const noCastPool:Pool=(g,m,parts)=>pool(g,m,parts,false,true)
  const trim=pool(new T.BoxGeometry(),detail,128,false,true)
  const wheel=busWheels(noCastPool,stage),lights=busLamps(buses,pool,stage)
  yield
  const boards=new Map<string,T.InstancedMesh>()
  const lamp=pool(new T.BoxGeometry(),new T.MeshBasicMaterial(),4,false)
  // Each variant shares one set of body and door pools across its fleet.
  function model(kind:ThreeDoor){
    return {body:trolleyBody(glass,pool,stage,kind),leaf:pool(trolleyLeaf(kind),fittingMaterial(),6,false,true)}
  }
  const models:Partial<Record<ThreeDoor,ReturnType<typeof model>>>={high:model('high')}
  yield
  models.dnipro=model('dnipro')
  yield
  const trolleyWheel=lodPools(crosswise(wheelGeometry('coach',wheelRadius,.3)),g=>pool(g,fittingMaterial(),6,false,true))
  const drums=pool(new T.CylinderGeometry(.5,.5,1,22).rotateX(Math.PI/2),detail,8,false,true)
  const bulb=pool(new T.CylinderGeometry(.5,.5,1,24).rotateZ(Math.PI/2),new T.MeshBasicMaterial(),2,false)
  const pole=pool(new T.CylinderGeometry(1,1,1,8).translate(0,.5,0),detail,2,false,true)
  // From the hinge at (fx,fy,fz) to (tx,ty,tz), both in the vehicle frame.
  const rod=(pose:T.Matrix4,fx:number,fy:number,fz:number,tx:number,ty:number,tz:number,r:number,color:number)=>{
    dir.set(tx-fx,ty-fy,tz-fz)
    const len=dir.length()
    turn.setFromUnitVectors(up,dir.normalize())
    local.compose(at.set(fx,fy,fz),turn,scale.set(r,len,r)).premultiply(pose)
    stage(pole,local,tint.setHex(color))
  }
  let curPose:T.Matrix4,curRef=''
  const panel=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,batch=trim)=>{
    local.makeScale(w,h,d).setPosition(x,y,z).premultiply(curPose)
    stage(batch,local,tint.setHex(color))
  }
  const sign=(x:number,y:number,z:number,angle:number,w:number,tilt=0)=>{
    let board=boards.get(curRef)
    if(!board)boards.set(curRef,board=pool(new T.PlaneGeometry(),numberBoard(curRef),4,false))
    local.makeScale(w,w*.43,1).premultiply(rotate.makeRotationY(angle))
    if(tilt)local.premultiply(rotate.makeRotationZ(tilt))
    local.setPosition(x,y,z).premultiply(curPose)
    stage(board,local,white)
  }
  const ads=new Map<Rear2016,T.InstancedMesh>()
  const rear=(kind:Rear2016,x:number,y:number,w:number,h:number,tilt=0)=>{
    let ad=ads.get(kind)
    if(!ad)ads.set(kind,ad=pool(new T.PlaneGeometry(),rearAd(kind),1,false))
    local.makeScale(w,h,1).premultiply(rotate.makeRotationY(-Math.PI/2))
    if(tilt)local.premultiply(rotate.makeRotationZ(tilt))
    local.setPosition(x,y,0).premultiply(curPose)
    stage(ad,local,white)
  }
  return (c:Motorist,pose:T.Matrix4,range:number,night:number,view:T.Frustum,tier=0,service:Service=c.service!,covered=false)=>{
    curPose=pose
    curRef=boardRef(service)
    const near=!covered&&range<58,vehicle=service.vehicle,paint=service.trolley?0xf3f1e7:vehicle?.paint??0xe8b51a
    if(near)drawCabin(pose,longBody(service)?'trolleybus':service.coach?'coach':'shuttle',c.seed,range,view,service.passenger,tier)
    const display=near&&!service.outOfService
    if(longBody(service)){
      const city=cityBus(service),kind=city?'city':trolleyModel(service,c.seed)
      const t2=kind==='t2',modern=!t2&&kind!=='high',laz=kind==='laz'
      const car=models[kind]??=model(kind)
      car.body(pose,tier)
      if(covered)return
      const half=trolleyLength/2
      if(display){
        if(laz||t2)sign(half+.015,1.36,.76,Math.PI/2,.43)
        else sign(half+.03,2.66,0,Math.PI/2,.62)
        sign(city?1.87:.35+.75,2.7,trolleyDoorSide+.02,0,.5)
        sign(-half-.03,2.5,.55,-Math.PI/2,.45)
      }
      // August 2016: one of the trolleybuses on the avenue carried it, others none.
      if(near&&kind==='high'&&c.seed%3===0)rear('quickMoney',-half-.03,1.35,1.9,.6)
      if(!city){
        // Poles on the pair when it is in reach, else hooked down on the roof.
        const lateral=range<140?wireAt(c):undefined
        const tip=lateral===undefined?undefined:poleTip(lateral)
        const ex=tip?tip[0]:-half+.2,ey=tip?tip[1]:3.22,ezBase=tip?tip[2]:0
        for(const k of sides){
          const ez=ezBase+k*poleGauge
          rod(pose,poleBase[0],poleBase[1],k*poleGauge,ex,ey,ez,.028,0x3a3d3f)
          if(near)panel(ex,ey-.04,ez,.22,.08,.07,0x202224)
        }
      }
      for(const side of sides){
        // The rear axle carries twin tyres.
        for(const [x,inset] of trolleyWheelSlots){
          const r=wheelRadius,z=side*(1.25-inset)
          if(near){
            local.makeRotationY(side<0?Math.PI:0).premultiply(rotate.makeRotationZ(-c.metres/r)).setPosition(x,r,z).premultiply(pose)
            stage(trolleyWheel[tier],local,white)
          }else{
            panel(x,r,z,2*r,2*r,.3,rubber,drums)
            if(inset<.5)panel(x,r,side*1.2,r*1.1,r*1.1,.03,0x858582,drums)
          }
        }
        if(night>.03){
          if(modern)panel(half+.018,.72,side*.8,.028,.125,.125,0xffe8b4,bulb)
          else panel(half+.015,.72,side*(t2?.85:.72),.03,.2,.2,0xffe8b4,bulb)
        }
        if(c.braking||night>.03)panel(-half-(modern?.08:.03),modern?.96:.77,side*(modern?.96:1.015),.026,modern?.12:.2,.13,c.braking?0xff2714:0x992519,lamp)
      }
      for(const [x,w] of trolleyDoors){
        // Two leaves fold inward to the opening edges as the door opens.
        const width=(w-.02)*(.5-.42*service.door)
        for(const side of sides){
          const dx=x+side*(w-width)/2
          if(!near){
            panel(dx,1.37,trolleyDoorSide-.03,width,1.98,.04,laz?rubber:city?0x08a8e2:0xe7e2d2)
            continue
          }
          local.makeScale(width,1,1).setPosition(dx,0,trolleyDoorSide-.03).premultiply(pose)
          stage(car.leaf,local,white)
          if(t2){
            panel(dx,1.64,trolleyDoorSide-.032,width*.8,1.24,1,0xffffff,doorGlass)
            if(x===trolleyDoors[0][0]&&side===1||x===trolleyDoors[2][0]&&side===-1)
              panel(dx,.74,trolleyDoorSide-.01,width*.69,.45,.008,0x29343b)
            continue
          }
          panel(dx,laz?1.43:modern?1.66:1.7,trolleyDoorSide-.032,width*.94,laz?1.74:modern?1.26:1.1,1,0xffffff,doorGlass)
        }
      }
      return
    }
    if(!service.coach){
      const motion=shuttleMotion(c.seed,service.door,service.shuttle)
      const {dx,dz}=motion
      const x=shuttleDoor+dx,z=.955+dz
      const draw=motion.ruta?ruta:sprinter
      draw(pose,near,dx,dz,tier,vehicle)
      if(covered)return
      if(vehicle)periodTrim(vehicle,panel,near)
      if(near){
        panel(x+.352,1.237,z+.018,.165,.05,.04,rubber)
        panel(shuttleDoor,.436,.888,1.045,.05,.183,seal)
      }
      if(display){
        sign(motion.ruta?2.014:1.944,1.493,.385,Math.PI/2,.48,Math.atan(.96))
        sign(x+.17,1.606,z-.015,0,.39)
        if(service.line.stops.length)sign(-.57,1.61,-.955,Math.PI,.48)
        sign(-2.85,1.66,.4,-Math.PI/2,.37)
      }
      if(near&&!motion.ruta&&c.seed%4===0)rear('taxi579',-2.835,1.905,.8,.24,-.15)
      for(const side of sides){
        for(const axle of shuttleAxles)wheel(pose,axle,side,false,near,c.metres,tier)
      }
      lights(motion.ruta?'Ruta':'Sprinter',pose,near,night,c.braking)
      return
    }
    coach(pose,near,0,0,tier,vehicle,service.trolley?ivory:undefined)
    if(covered)return
    if(service.trolley)roof?.(pose,tier,service.outOfService?undefined:service.line)
    if(vehicle)periodTrim(vehicle,panel,near)
    if(display&&!service.trolley){
      sign(3.413,1.644,.55,Math.PI/2,.48,.391)
      if(service.line.stops.length)sign(.96,1.63,-1.13,Math.PI,.53)
      sign(1.35,1.58,1.115,0,.49)
      sign(-3.566,1.63,.61,-Math.PI/2,.43)
    }
    for(const side of sides){
      for(const axle of coachAxles)wheel(pose,axle,side,true,near,c.metres,tier)
    }
    lights('Bogdan',pose,near,night,c.braking)
    for(const [x,w] of doorOpenings){
      const width=(w-.02)*(.5-.43*service.door)
      for(const side of sides){
        const dx=x+side*(w-width)/2
        if(!near||width<.09)panel(dx,1.426,1.12,width,1.93,.052,seal)
        else{
          panel(dx,.831,1.12,width,.743,.052,seal)
          panel(dx,2.316,1.12,width,.151,.052,seal)
          panel(dx,.838,1.151,width*.9,.68,.022,paint)
          panel(dx,2.306,1.151,width*.9,.076,.022,paint)
          for(const edge of sides){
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
