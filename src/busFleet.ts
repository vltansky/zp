import {cabin,glazingBatch} from './cabin.ts'
import type {Riders} from './seated.ts'
import * as T from 'three'
import {shuttleBody} from './shuttleBody.ts'
import {doorOpenings,shuttleDoor} from './busDoors.ts'
import {busBody} from './busBody.ts'
import type {Motorist} from './traffic.ts'

export type Pool=(geometry:T.BufferGeometry,material:T.Material,parts:number,shadow?:boolean)=>T.InstancedMesh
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
  g.fillText(ref,191,89,360)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshStandardMaterial({map,roughness:.73})
}

export function busFleet(pool:Pool,stage:Stage,riders:Riders,glass:T.MeshStandardMaterial){
  const bodyMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.11,side:T.DoubleSide})
  // Through an open door or a pane the opposite pillars expose their lining.
  bodyMat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.045,.043,.041);')
  }
  const detail=new T.MeshStandardMaterial({roughness:.67,metalness:.12})
  const coachGlass:T.BufferGeometry[]=[],vanGlass:T.BufferGeometry[]=[]
  const bodies=[pool(busBody(false),bodyMat,1),pool(busBody(true,coachGlass),bodyMat,1)]
  const shuttles=[pool(shuttleBody(false),bodyMat,1),pool(shuttleBody(true,vanGlass),bodyMat,1)]
  const coachWindows=glazingBatch(pool,glass,coachGlass),vanWindows=glazingBatch(pool,glass,vanGlass)
  const drawCabin=cabin(pool,stage,riders)
  const doorGlass=pool(new T.PlaneGeometry(),glass,4,false)
  const trim=pool(new T.BoxGeometry(),detail,84)
  const cylinders=pool(new T.CylinderGeometry(.5,.5,1,22).rotateX(Math.PI/2),detail,20)
  const boards=new Map<string,T.InstancedMesh>()
  const lamp=pool(new T.BoxGeometry(),new T.MeshBasicMaterial(),4,false)
  return (c:Motorist,pose:T.Matrix4,range:number,night:number,view:T.Frustum)=>{
    const service=c.service!
    const near=range<58
    const panel=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,batch=trim)=>{
      local.makeScale(w,h,d).setPosition(x,y,z).premultiply(pose)
      stage(batch,local,tint.setHex(color))
    }
    const sign=(x:number,y:number,z:number,angle:number,w:number,tilt=0)=>{
      const ref=service.line.ref
      if(!boards.has(ref))boards.set(ref,pool(new T.PlaneGeometry(),numberBoard(ref),3,false))
      local.makeScale(w,w*.43,1).premultiply(rotate.makeRotationY(angle))
      if(tilt)local.premultiply(rotate.makeRotationZ(tilt))
      local.setPosition(x,y,z).premultiply(pose)
      stage(boards.get(ref)!,local,white)
    }
    if(near){
      stage(service.coach?coachWindows:vanWindows,pose,white)
      drawCabin(pose,service.coach,c.seed,range,view)
    }
    const numbered=near&&!service.outOfService&&service.line.stops.length
    if(!service.coach){
      stage(shuttles[Number(near)],pose,white)
      // The panel pops out of its gasket before sliding behind the opening.
      const x=shuttleDoor-Math.max(0,service.door-.12)*1.22,z=.985+Math.min(1,service.door*8.33)*.081
      if(near){
        const enamel=0xe5e3d8
        panel(x,.985,z,1.018,1.03,.034,enamel)
        panel(x,2.195,z,1.018,.15,.034,enamel)
        for(const side of [-1,1]){
          panel(x+side*.473,1.81,z,.072,.624,.034,enamel)
          panel(x+side*.453,1.81,z+.018,.035,.656,.012,seal)
          panel(x,1.81+side*.327,z+.018,.929,.035,.012,seal)
        }
        panel(x,1.81,z+.018,.88,.622,1,0xffffff,doorGlass)
      }else{
        panel(x,1.37,z,1.018,1.80,.034,0xe5e3d8)
        panel(x,1.81,z+.019,.93,.69,.012,seal)
        panel(x,1.81,z+.027,.876,.623,.008,0x38474f)
      }
      panel(x,.763,z+.02,1.019,.068,.028,0x4a4d4d)
      if(near)panel(x+.361,1.258,z+.047,.161,.047,.04,rubber)
      if(numbered){
        sign(2.389,1.659,.41,Math.PI/2,.48,Math.atan(.96))
        sign(x+.17,1.61,z+.035,0,.39)
        sign(-2.91,1.66,.4,-Math.PI/2,.37)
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
        if(night>.03)panel(2.9,.858,side*.758,.042,.10,.164,0xffebbd,lamp)
        if(c.braking||night>.03)panel(-2.874,1.13,side*.875,.038,.138,.093,c.braking?0xff301c:0x9b281c,lamp)
      }
      return
    }
    stage(bodies[Number(near)],pose,white)
    if(numbered){
      sign(3.535,1.67,.55,Math.PI/2,.48)
      sign(1.35,1.58,1.168,0,.49)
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
