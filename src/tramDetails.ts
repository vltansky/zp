import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Pool,Stage} from './busFleet.ts'
import {uploadOnce} from './uploadOnce.ts'
import {Fittings,fittingMaterial} from './carFittings.ts'
import {farthest} from './vehicleLod.ts'

// A continuous strip behind the glazing. Project in body coordinates so
// neighbouring panes share the same horizon and interior fittings.
export function tramGlass(source:T.BufferGeometry){
  const g=source.clone(),p=g.attributes.position,uv=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    uv.push((Math.abs(z)>7?x:z)/4,(p.getY(i)-1.8)/1.03)
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const c=document.createElement('canvas')
  c.width=512;c.height=128
  const ctx=c.getContext('2d')!,sky=ctx.createLinearGradient(0,0,0,128)
  for(const [y,col] of [[0,'#44505c'],[.16,'#879fac'],[.56,'#486273'],[.6,'#354b59'],[1,'#182733']] as const)sky.addColorStop(y,col)
  ctx.fillStyle=sky;ctx.fillRect(0,0,512,128)
  for(let x=0;x<512;x+=128){
    ctx.fillStyle='#17233199';ctx.fillRect(x+10,28,6,100)
    ctx.fillStyle='#e1cb945c';ctx.fillRect(x+23,14,86,4);ctx.fillRect(x+95,26,2,102)
    ctx.fillStyle='#182531b0';ctx.beginPath();ctx.roundRect(x+42,94,45,45,9);ctx.fill()
    ctx.fillStyle='#cfefff18';ctx.beginPath();ctx.moveTo(x+68,0);ctx.lineTo(x+85,0)
    ctx.lineTo(x+24,128);ctx.lineTo(x+7,128);ctx.fill()
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace
  return {g,map}
}

function routePlate(ref:string){
  const c=document.createElement('canvas')
  c.width=512;c.height=128
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#1d2427';ctx.fillRect(0,0,512,128)
  ctx.fillStyle='#ffda83';ctx.font='bold 104px Arial';ctx.textBaseline='middle'
  ctx.textAlign='center';ctx.fillText(ref,93,70,152)
  ctx.font='bold 46px Arial';ctx.fillText('ЗАПОРІЖЖЯ',335,68,304)
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshBasicMaterial({map})
}

const white=new T.Color(),color=new T.Color(),local=new T.Matrix4(),rot=new T.Matrix4()
export function tramDetails(pool:Pool,stage:Stage){
  const trim=pool(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.48,metalness:.23}),72,false,true)
  const lamps=pool(new T.CylinderGeometry(.084,.084,.032,24).rotateZ(Math.PI/2),new T.MeshBasicMaterial(),4,false)
  const f=new Fittings()
  for(const side of [-1,1])f.round(side*.54,1.055,7.6,.084,1).round(side*.56,1.06,-7.226,.084,-1,'red')
  const lenses=pool(f.sideways(),fittingMaterial(),1,false)
  const signs=new Map<string,T.InstancedMesh>()
  return (pose:T.Matrix4,ref:string|undefined,night:number,braking:boolean,tier:number)=>{
    function box(x:number,y:number,z:number,l:number,h:number,d:number,c:number,angle=0){
      local.makeScale(l,h,d)
      if(angle)local.premultiply(rot.makeRotationX(angle))
      stage(trim,local.setPosition(x,y,z).premultiply(pose),color.setHex(c))
    }
    // Fixed base, insulated pedestals and a double diamond collector.
    box(3.75,3.22,0,1.82,.17,1.46,0x485059)
    for(const side of [-1,1]){
      const z=side*.46
      box(3.75,3.42,z,.86,.12,.10,0x32383e)
      for(const dir of [-1,1]){
        box(3.75+dir*.33,3.33,z,.14,.18,.14,0x8a5640)
        for(const upper of [-1,1]){
          local.makeScale(.061,1.77,.065).premultiply(rot.makeRotationZ(dir*upper*.73))
          stage(trim,local.setPosition(3.75+dir*.72,4.74+upper*.65,z).premultiply(pose),color.setHex(0x9e3927))
        }
      }
      box(3.75+side*1.31,4.74,0,.10,.10,1.07,0x34383b)
      box(3.75+side*.13,6.06,0,.055,.08,1.73,0x302d2b)
      box(3.75,6.015,z,.37,.085,.09,0x47494a)
      box(3.75,5.98,side*.96,.24,.05,.28,0x4d4946,-side*.61)
      if(night>.03)stage(lamps,local.makeTranslation(7.602,1.055,side*.54).premultiply(pose),color.setHex(0xffefc6))
      if(braking||night>.03)stage(lamps,local.makeTranslation(-7.228,1.06,side*.56).premultiply(pose),color.setHex(braking?0xff351e:0xd82d1b))
      if(tier<farthest){
        box(2.1,3.21,side*.71,1.24,.14,.10,0x53575a)
        box(-2.5,3.21,side*.71,1.24,.14,.10,0x53575a)
      }
    }
    stage(lenses,pose,white)
    for(const x of [2.1,-2.5])box(x,3.26,0,1.36,.09,1.58,0xb9b8ab)
    if(tier===farthest)return
    for(const x of [-6,0,6]){
      box(x,.44,1.306,1.28,.095,.075,0x292d30)
      box(x,1.63,1.313,.036,2.32,.04,0x23282b)
      box(x,1.76,1.304,1.25,.044,.036,0xf3cd79)
      for(const side of [-1,1])box(x+side*.628,1.63,1.307,.04,2.32,.044,0x343433)
    }
    if(ref){
      if(!signs.has(ref))signs.set(ref,pool(new T.PlaneGeometry(),routePlate(ref),2,false))
      local.makeScale(1.09,.246,1).premultiply(rot.makeRotationY(Math.PI/2))
      stage(signs.get(ref)!,local.setPosition(7.554,2.985,0).premultiply(pose),white)
      stage(signs.get(ref)!,local.makeScale(.94,.235,1).setPosition(4.69,2.59,1.31).premultiply(pose),white)
    }
  }
}
