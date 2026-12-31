import * as T from 'three'
import {tramDoors} from './trams.ts'
import {device} from './deviceProfile.ts'
import type {Pool,Stage} from './busFleet.ts'
import {uploadOnce} from './uploadOnce.ts'
import {Fittings,fittingMaterial} from './carFittings.ts'
import {farthest} from './vehicleLod.ts'

// A continuous strip behind the glazing. Project in body coordinates so
// neighbouring panes share the same horizon and interior fittings.
export function tramPanes(source:T.BufferGeometry){
  const g=source.clone(),p=g.attributes.position,uv=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    uv.push((Math.abs(z)>6?x:z)/4,(p.getY(i)-1.45)/1)
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return g
}

export function tramGlass(source:T.BufferGeometry){
  const g=tramPanes(source)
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

// A white card behind the windscreen and in the first side window.
function routePlate(ref:string){
  const c=document.createElement('canvas')
  c.width=192;c.height=128
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#eeeade';ctx.fillRect(0,0,192,128)
  ctx.fillStyle='#1b1d20';ctx.font='bold 112px Arial';ctx.textBaseline='middle'
  ctx.textAlign='center';ctx.fillText(ref,96,70,176)
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshBasicMaterial({map})
}

// Fleet numbers of Tatra T3 cars photographed in the city in 2010-2015.
const numbers=['369','373','395','376','368']
function fleetNumber(text:string){
  const c=document.createElement('canvas')
  c.width=256;c.height=112
  const ctx=c.getContext('2d')!
  ctx.fillStyle=text==='423'?'#102b53':'#ece8dc';ctx.font='bold 112px Arial';ctx.textBaseline='middle';ctx.textAlign='center'
  ctx.fillText(text,128,62,240)
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,alphaTest:.5,roughness:.5})
}

const card=new T.Vector3(.42,.28,1)
const white=new T.Color(),color=new T.Color(),local=new T.Matrix4(),rot=new T.Matrix4()
export function tramDetails(pool:Pool,stage:Stage){
  const trim=pool(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.48,metalness:.23}),72,false,true)
  const lamps=pool(new T.CylinderGeometry(.084,.084,.032,24).rotateZ(Math.PI/2),new T.MeshBasicMaterial(),4,false)
  const f=new Fittings()
  for(const side of [-1,1])f.round(side*.66,1.08,6.933,.088,1).round(side*.7,1.1,-6.899,.066,-1,'red')
  const lenses=pool(f.sideways(),fittingMaterial(),1,false)
  const signs=new Map<string,T.InstancedMesh>()
  const sign=(key:string,make:()=>T.Material)=>{
    if(!signs.has(key))signs.set(key,pool(new T.PlaneGeometry(),make(),3,false))
    return signs.get(key)!
  }
  return (pose:T.Matrix4,ref:string|undefined,night:number,braking:boolean,tier:number,seed=0,door=0,t6=false)=>{
    function box(x:number,y:number,z:number,l:number,h:number,d:number,c:number,angle=0){
      local.makeScale(l,h,d)
      if(angle)local.premultiply(rot.makeRotationX(angle))
      stage(trim,local.setPosition(x,y,z).premultiply(pose),color.setHex(c))
    }
    // Fixed base, insulated pedestals and a double diamond collector over the
    // front bogie.
    box(2.6,3.11,0,1.82,.15,1.46,0x485059)
    for(const side of [-1,1]){
      const z=side*.46
      box(2.6,3.3,z,.86,.12,.10,0x32383e)
      for(const dir of [-1,1]){
        box(2.6+dir*.33,3.21,z,.14,.18,.14,0x8a5640)
        for(const upper of [-1,1]){
          local.makeScale(.061,1.85,.065).premultiply(rot.makeRotationZ(dir*upper*.73))
          stage(trim,local.setPosition(2.6+dir*.72,4.68+upper*.68,z).premultiply(pose),color.setHex(0x9e3927))
        }
      }
      box(2.6+side*1.33,4.68,0,.10,.10,1.07,0x34383b)
      box(2.6+side*.13,6.06,0,.055,.08,1.73,0x302d2b)
      box(2.6,6.015,z,.37,.085,.09,0x47494a)
      box(2.6,5.98,side*.96,.24,.05,.28,0x4d4946,-side*.61)
      if(night>.03)stage(lamps,local.makeTranslation(6.937,1.08,side*.66).premultiply(pose),color.setHex(0xffefc6))
      if(braking||night>.03)stage(lamps,local.makeScale(1,.76,.76).setPosition(-6.903,1.1,side*.7).premultiply(pose),color.setHex(braking?0xff351e:0xd82d1b))
    }
    stage(lenses,pose,white)
    // Open doors: the dark stairwell and its lit upper step, with the leaves
    // folded to both edges. The model keeps its closed leaves behind them.
    const doorPaint=t6?(ref==='16'?0x184379:0xe2d9c6):0xb52c22
    if(door>.02&&tier!==farthest)for(const x of tramDoors){
      box(x,1.66,1.247,1.14*door,1.5,.03,0x14171a)
      box(x,1.02,1.262,1.1*door,.05,.03,0x8c8a82)
      for(const side of [-1,1])for(const leaf of [0,1])
        box(x+side*(.57-leaf*.05),1.66,1.31,.03,1.44,.15*door,leaf?doorPaint:0x6c7f8a)
    }
    if(tier===farthest)return
    if(!ref)return
    // Digits painted on the front and the tail.
    const digits=t6?(ref==='16'?'423':'442'):numbers[Math.floor(seed)%numbers.length]
    const number=sign(digits,()=>fleetNumber(digits)),face=t6?6.916:7.012
    local.makeScale(.58,.25,1).premultiply(rot.makeRotationY(Math.PI/2))
    stage(number,local.setPosition(face,1.13,0).premultiply(pose),white)
    local.makeScale(.58,.25,1).premultiply(rot.makeRotationY(-Math.PI/2))
    stage(number,local.setPosition(-face,1.18,0).premultiply(pose),white)
    const plate=sign('ref '+ref,()=>routePlate(ref))
    // Tilted with the windscreen.
    local.makeRotationY(Math.PI/2).premultiply(rot.makeRotationZ(t6?0:.27)).scale(card)
    stage(plate,local.setPosition(t6?6.913:6.93,t6?1.75:1.7,t6?.255:.42).premultiply(pose),white)
    stage(plate,local.makeScale(.42,.28,1).setPosition(4.1,1.75,1.25).premultiply(pose),white)
  }
}
