import {damPickup,damContact,axis as damAxis,roadLevel} from './damba.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {uploadOnce} from './uploadOnce.ts'
import type {World} from './geography.ts'
import {wireHeight} from './trolleyStreet.ts'
import type {Pool,Stage} from './busFleet.ts'

// Look below the nominal shoe position, including a preceding span on bends.
// Select a pair together so a junction cannot split the two poles.
export function pickup(w:World,x:number,z:number,u:number,v:number,y:number){
  const dam=damPickup(x,z,u,v,4.5)
  if(dam&&Math.abs(y-roadLevel(dam.s))<.85){
    return [-1,1].map(side=>{
      const [px,pz]=damAxis(dam.s,dam.center+side*dam.sign*damContact.half)
      return new T.Vector3(px,roadLevel(dam.s)+damContact.height,pz)
    })
  }
  let best=1.65**2,pair:T.Vector3[]|undefined
  for(const e of w.near(x,z).edges)for(const span of e.wires??[]){
    const {a,b}=span
    const ax=(a[0][0]+a[1][0])/2,az=(a[0][1]+a[1][1])/2
    const dx=(b[0][0]+b[1][0])/2-ax,dz=(b[0][1]+b[1][1])/2-az
    const len=Math.hypot(dx,dz)
    if(!len||(dx*u+dz*v)*span.side<.65*len)continue
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(len*len)))
    const d=(ax+t*dx-x)**2+(az+t*dz-z)**2
    if(d>=best)continue
    const steps=Math.ceil(e.len/9),i=Math.min(steps-1,Math.floor(t*steps))
    const height=wireHeight(w,e,span)
    const h=T.MathUtils.lerp(height(i/steps),height((i+1)/steps),t*steps-i)
    if(Math.abs(h-y-6.1)>.85)continue
    best=d
    pair=a.map(([px,pz],j)=>new T.Vector3(px+(b[j][0]-px)*t,h,pz+(b[j][1]-pz)*t))
  }
  return pair
}

const axis=new T.Vector3(0,1,0),delta=new T.Vector3(),rotation=new T.Quaternion()
const matrix=new T.Matrix4(),color=new T.Color()
export function trolleyRoof(w:World,pool:Pool,stage:Stage){
  const displays=new Map<string,T.InstancedMesh>()
  function display(label:string){
    let batch=displays.get(label)
    if(batch)return batch
    const c=document.createElement('canvas')
    const scale=Math.min(1,device.textureSize/640)
    c.width=Math.floor(640*scale);c.height=Math.floor(96*scale)
    const ctx=c.getContext('2d')!
    ctx.scale(c.width/640,c.height/96)
    ctx.fillStyle='#172631';ctx.fillRect(0,0,640,96)
    ctx.fillStyle='#ffd478';ctx.font='bold 67px Arial';ctx.textAlign='center'
    ctx.fillText(label,320,72,600)
    const map=uploadOnce(new T.CanvasTexture(c))
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
    batch=pool(new T.PlaneGeometry(1.52,.23),new T.MeshBasicMaterial({map}),2,false)
    displays.set(label,batch)
    return batch
  }
  // A woven red band, drawn once for both sides of the fleet.
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d')!
  g.fillStyle='#fff9f0';g.fillRect(0,0,64,64)
  g.fillStyle='#b93236'
  g.fillRect(0,2,64,4);g.fillRect(0,58,64,4)
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
    const r=Math.abs(i)+Math.abs(j)
    if(r===3||r<=1||r===6)g.fillRect(29+i*7,29+j*7,7,7)
  }
  const band=uploadOnce(new T.CanvasTexture(c))
  band.colorSpace=T.SRGBColorSpace;band.wrapS=T.RepeatWrapping;band.repeat.x=27;band.anisotropy=Math.min(4,device.anisotropy)
  const ribbon=pool(new T.PlaneGeometry(5.13,.19),new T.MeshStandardMaterial({map:band}),2,false,true)
  const front=new T.Matrix4().makeRotationY(Math.PI/2)
  const steel=new T.MeshStandardMaterial({metalness:.32,roughness:.43})
  const boxes=pool(new T.BoxGeometry(),steel,36,true)
  const rods=pool(new T.CylinderGeometry(1,1,1,10),steel,12,true)
  const point=new T.Vector3(),base=new T.Vector3(),end=new T.Vector3()
  function rod(a:T.Vector3,b:T.Vector3,r:number,c:number){
    delta.subVectors(b,a)
    const length=delta.length()
    rotation.setFromUnitVectors(axis,delta.normalize())
    matrix.makeRotationFromQuaternion(rotation).scale(delta.set(r,length,r))
    stage(rods,matrix.setPosition(delta.lerpVectors(a,b,.5)),color.setHex(c))
  }
  return (pose:T.Matrix4,tier:number,line?:{ref:string;to?:string})=>{
    const box=(x:number,y:number,z:number,l:number,h:number,d:number,c:number)=>{
      matrix.makeScale(l,h,d).setPosition(x,y,z).premultiply(pose)
      stage(boxes,matrix,color.setHex(c))
    }
    box(3.345,2.51,0,.145,.268,1.61,0x192e39)
    const board=display(line?.to?line.ref+'  '+line.to.toUpperCase():'У ДЕПО')
    stage(board,matrix.copy(front).setPosition(3.422,2.51,0).premultiply(pose),color.setHex(0xffffff))
    stage(board,matrix.makeScale(.88,.86,1).setPosition(1.69,2.54,1.134).premultiply(pose),color)
    const m=pose.elements
    point.set(-4.15,0,0).applyMatrix4(pose)
    const pair=pickup(w,point.x,point.z,m[0],m[2],point.y)
    box(1.42,2.824,0,2.94,.21,1.55,0x344551)
    box(1.42,2.97,0,2.84,.18,1.48,0xd5dfdc)
    box(-1.86,2.84,0,1.94,.24,1.34,0x52616b)
    box(-1.86,2.973,0,1.99,.06,1.39,0xc6d1cf)
    if(tier<2)for(let i=0;i<12;i++)box(-2.56+i*.126,3.01,0,.078,.018,1.08,0x364750)
    for(const s of [-1,1]){
      const z=s*.30
      box(.43,3.09,z,.64,.13,.21,0x27343d)
      box(.43,3.197,z,.27,.12,.165,0xe5bb52)
      box(1.84,2.963,s*.747,1.46,.102,.02,0x263844)
      box(0,2.432,s*1.117,5.11,.04,.023,0x202933)
      matrix.makeRotationY(s<0?Math.PI:0).setPosition(0,1.222,s*1.145).premultiply(pose)
      stage(ribbon,matrix,color.setHex(0xffffff))
      base.set(.43,3.23,z).applyMatrix4(pose)
      // Battery operation outside the mapped network, shoes stowed aft.
      if(pair)end.copy(pair[s<0?0:1])
      else end.set(-3.94,3.14,z).applyMatrix4(pose)
      rod(base,end,.035,0x28343b)
      point.lerpVectors(base,end,.24)
      rod(base,point,.055,0xf2b632)
      point.set(m[0],m[1],m[2]).multiplyScalar(.16).add(end)
      rod(end,point,.048,0x121b22)
      if(tier<2){
        point.set(-3.62,1.08,z).applyMatrix4(pose)
        box(-3.60,1.08,z,.12,.27,.27,0x293941)
        rod(point,end,.009,0x2f3536)
      }
    }
  }
}
