import {dkYard} from './dkCourt.ts'
import {kiosk,boothDepth,boothWidth} from './blockLayout.ts'
import * as T from 'three'
import {materialVariant} from './materialVariant.ts'
import {device} from './deviceProfile.ts'
import {bins,frontages} from './enclosure-data.ts'
import {random,size,type Cell,type World} from './geography.ts'
import type {Blocker} from './street.ts'
import {uploadOnce} from './uploadOnce.ts'

// Endpoints shared across OSM ways use the starting bay's upright. Only
// drawing is deduplicated. Collision samples must still cover both pages.
const starts=new Set(frontages.map(r=>r.p[0].join(',')))

// District.release owns the instance buffers. These templates and material
// outlive tile eviction and must not be disposed when a page goes away.
const steel=new T.MeshStandardMaterial({metalness:.19,roughness:.73})
const box=new T.BoxGeometry()
// Orthogonal strips preserve a wire silhouette in grazing and frontal views.
// Keep thick rails and corner posts solid. A four-triangle cross section
// replaces twelve faces only on the thin mesh and its small paint chips.
const enamel=new T.MeshStandardMaterial({metalness:.19,roughness:.73,side:T.DoubleSide})
function strips(vertical:boolean){
  const front=new T.PlaneGeometry()
  const rim=new T.PlaneGeometry()
  if(vertical)rim.rotateY(Math.PI/2)
  else rim.rotateX(Math.PI/2)
  const geom=new T.BufferGeometry()
  for(const attr of ['position','normal','uv']){
    const a=front.getAttribute(attr),b=rim.getAttribute(attr)
    geom.setAttribute(attr,new T.Float32BufferAttribute([...a.array,...b.array],a.itemSize))
  }
  geom.setIndex([0,2,1,2,3,1,4,6,5,6,7,5])
  return geom
}
const upright=strips(true),wire=strips(false)
const drum=new T.CylinderGeometry(.5,.5,1,14)
const wheel=new T.CylinderGeometry(.5,.5,1,12).rotateZ(Math.PI/2)
const bin=new T.CylinderGeometry(.675,.53,1,4,1,false,Math.PI/4)
type Part=[T.Matrix4,T.Color]
type Paint=number|T.Color
const oxide=0x765241
const triangle=new T.CylinderGeometry(.5,.5,1,3,1,false,Math.PI).rotateX(Math.PI/2)
const plate=new T.PlaneGeometry()
let face:T.MeshStandardMaterial|undefined

// Draw the pictogram once, independently of tile lifetime. Node collision
// tests omit this canvas layer and use the same solid geometry as the browser.
function crossingNotice(){
  if(face)return face
  const c=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/645)
  c.width=Math.round(512*scale);c.height=Math.round(645*scale)
  const g=c.getContext('2d')!
  if(scale<1)g.scale(scale,scale)
  g.fillStyle='#f1eee1'
  g.beginPath();g.moveTo(256,10);g.lineTo(502,437);g.lineTo(10,437);g.closePath();g.fill()
  g.strokeStyle='#b32922';g.lineWidth=34;g.lineJoin='round'
  g.beginPath();g.moveTo(256,38);g.lineTo(476,421);g.lineTo(36,421);g.closePath();g.stroke()
  g.fillStyle=g.strokeStyle='#1c1e20'
  const runner=(x:number,y:number,scale:number)=>{
    g.save();g.translate(x,y);g.scale(scale,scale)
    g.beginPath();g.arc(-13,-63,15,0,2*Math.PI);g.fill()
    g.lineWidth=18;g.lineCap='round'
    g.beginPath();g.moveTo(-7,-37);g.lineTo(12,5);g.stroke()
    g.lineWidth=13
    for(const path of [[-53,-36,-42,-12,-9,-36,25,-38,49,-14],[-46,65,-30,18,11,4,37,47,69,46]]){
      g.beginPath();g.moveTo(path[0],path[1])
      for(let i=2;i<path.length;i+=2)g.lineTo(path[i],path[i+1])
      g.stroke()
    }
    g.restore()
  }
  runner(191,315,.9);runner(296,292,1.13)
  g.fillStyle='#f8f6ee'
  g.fillRect(42,490,428,148)
  g.strokeStyle=g.fillStyle='#141719'
  g.lineWidth=7;g.strokeRect(48,496,416,136)
  g.font='bold 88px Arial,sans-serif';g.textAlign='center'
  g.fillText('100 м',256,594,253)
  for(const x of [88,424]){
    g.beginPath();g.moveTo(x,521);g.lineTo(x,607)
    for(const dir of [-1,1]){
      g.moveTo(x-12,564+dir*26);g.lineTo(x,564+dir*43);g.lineTo(x+12,564+dir*26)
    }
    g.stroke()
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  face=new T.MeshStandardMaterial({map,roughness:.68,alphaTest:.45})
  return face
}

export function enclosures(world:World,cell:Cell,lod:number,blocks:Blocker[]):T.Group{
  const group=new T.Group()
  const dk=cell.i===3&&(cell.j===0||cell.j===1)
  if(!dk&&(lod>1||cell.i< -1||cell.i>0||cell.j< -3||cell.j>0))return group
  const fine=lod===0
  const x0=cell.i*size,z0=cell.j*size
  const local=(x:number,z:number,pad=0)=>x>=x0-pad&&x<x0+size+pad&&z>=z0-pad&&z<z0+size+pad
  const batch=new Map<T.BufferGeometry,Part[]>()
  const part=(x:number,y:number,z:number,w:number,h:number,d:number,color:Paint,angle:number,pitch=0,shape:T.BufferGeometry=box)=>{
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,angle,pitch,'YXZ'))
    const m=new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d))
    if(!batch.has(shape))batch.set(shape,[])
    batch.get(shape)!.push([m,new T.Color(color)])
  }
  if(dk)dkYard(world.height,local,part,blocks,lod)
  for(const {way,p,paint,height:h} of frontages){
    const red=way===138219149
    for(let j=1;j<p.length;j++){
      const [x,z]=p[j-1],[endX,endZ]=p[j]
      const len=Math.hypot(endX-x,endZ-z),dx=(endX-x)/len,dz=(endZ-z)/len
      if(!local((x+endX)/2,(z+endZ)/2,len/2+2))continue
      const a=-Math.atan2(dz,dx)
      // Each collision query reads only its current tile. Copy samples near
      // seams to both neighbours, while only one page draws the corresponding bay.
      const samples=Math.ceil(len/.45)
      for(let k=0;k<=samples;k++){
        const u=k*len/samples,s=x+u*dx,t=z+u*dz
        if(local(s,t,1.5))blocks.push([s,t,.082,undefined,undefined,h+.12])
      }
      const bays=Math.ceil(len/2.68),width=len/bays
      for(let i=0;i<=bays;i++){
        const u=i*width,s=x+dx*u,t=z+dz*u
        if(!local(s,t,3))continue
        const base=world.height(s,t)
        // Derive paint variation from the physical bay, independent of which
        // neighbouring page happened to be streamed first.
        const seed=random(way+Math.round(s*1709+t*873))
        const shade=new T.Color(red?0x762f34:paint).multiplyScalar(.84+seed()*.31)
        if(local(s,t)&&(i<bays||j===p.length-1&&!starts.has(p[j].join(',')))){
          const end=i===0||i===bays,pw=end?.144:.097
          part(s,base+h/2,t,pw,h+.18,pw,shade,a)
          part(s,base+.073,t,pw+.074,.235,pw+.074,red?0x742e2f:0x908a7f,a)
          if(fine){
            part(s,base+h+.1,t,pw+.035,.04,pw+.035,red?0x894649:0x5b6b62,a)
            part(s,base+.215,t,pw+.003,.082,pw+.003,seed()<.39?oxide:0x384440,a)
          }
        }
        if(i===bays||!local(s+dx*width*.5,t+dz*width*.5))continue
        const dy=world.height(s+dx*width,t+dz*width)-base
        const rail=(y:number,w:number,d:number,c:Paint)=>{
          part(s+dx*width*.5,base+dy*.5+y,t+dz*width*.5,Math.hypot(width,dy),w,d,c,a,Math.atan2(dy,width),w<=.03?wire:box)
        }
        rail(.23,.054,.047,shade)
        rail(h-.155,.05,.045,shade)
        if(red){
          rail(.088,.266,.18,0x682f32)
          rail(.234,.053,.21,0x844240)
          if(fine)for(let r=0;r<7;r++)rail(.4+r*.158,.012,.017,shade)
        }
        if(fine){
          rail(h-.33,.03,.034,shade)
          if(!red)rail(.082,.18,.106,0x948e82)
        }
        const n=Math.max(2,Math.round(width/(fine?.155:.31)))
        for(let k=1;k<n;k++){
          const fx=k/n,xp=s+dx*width*fx,zp=t+dz*width*fx,yp=base+dy*fx
          const radius=fine?.023:.038
          part(xp,yp+h*.5+.068,zp,radius*1.16,h-.29,radius*1.16,shade,a,0,upright)
          if(fine&&seed()<.18){
            part(xp,yp+.277+seed()*.054,zp,.028,.04+seed()*.08,.028,oxide,a,0,upright)
          }
        }
      }
    }
  }

  for(const [,point,kind] of bins){
    const [x,z]=point
    if(!local(x,z))continue
    const y=world.height(x,z),large=kind==='container'
    const a=large?.89:-.67,cos=Math.cos(a),sin=Math.sin(a)
    const piece=(u:number,v:number,t:number,w:number,h:number,d:number,c:number,shape:T.BufferGeometry=box)=>
      part(x+u*cos+t*sin,y+v,z-u*sin+t*cos,w,h,d,c,a,0,shape)
    if(large){
      for(const u of [-.38,0,.38])blocks.push([x+cos*u,z-sin*u,.43])
      piece(0,.565,0,1.34,.82,.94,0x496355,bin)
      piece(0,.973,0,1.38,.095,.967,0x294336)
      piece(0,1.041,0,1.35,.068,.94,0x37533e)
      piece(0,1.082,0,1.25,.048,.86,0x465f4b)
      for(const side of [-1,1]){
        for(const d of [-.31,.31]){
          piece(side*.493,.084,d,.075,.168,.168,0x232626,wheel)
          piece(side*.493,.155,d,.079,.093,.062,0x675e51)
        }
        if(fine){
          piece(side*.68,.814,0,.08,.086,.32,0x67736b)
          piece(side*.5,.806,.433,.12,.14,.023,0xcfcbc0)
          piece(side*.5,.806,.447,.11,.067,.012,0x9a4634)
          piece(side*.45,1.074,-.448,.19,.084,.112,0x2b4138)
          piece(side*.49,1.096,.417,.2,.038,.093,0x25382d)
        }
      }
    }else{
      blocks.push([x,z,.24])
      piece(0,.06,0,.59,.18,.49,0x918e83)
      piece(0,.508,0,.411,.556,.411,0x395b5f,drum)
      piece(0,.77,0,.446,.055,.446,0x647675,drum)
      piece(0,.797,0,.393,.008,.393,0x222822,drum)
      for(const u of [-.244,.244])piece(u,.447,0,.042,.74,.057,0x324340)
    }
  }
  // The shutter detail follows the July 2015 panorama. Keep the original
  // metalwork layout proportional to the registered footprint.
  if(cell.j===-2){
    const [x,z]=kiosk,a=2.469,cos=Math.cos(a),sin=Math.sin(a)
    for(const u of [-1.09,-.545,0,.545,1.09])for(const t of [-.58,0,.58]){
      const bx=x+u*cos+t*sin,bz=z-u*sin+t*cos
      if(local(bx,bz,1.55))blocks.push([bx,bz,.43])
    }
    if(local(x,z)){
      const y=world.height(x,z)
      const piece=(u:number,v:number,t:number,w:number,h:number,d:number,c:number)=>
        part(x+u*cos*boothWidth/3.52+t*sin*boothDepth/2.44,y+v,z-u*sin*boothWidth/3.52+t*cos*boothDepth/2.44,
          w*boothWidth/3.52,h,d*boothDepth/2.44,c,a)
      const blue=0x2e5982,trim=0x477ca9
      piece(0,.073,0,3.67,.25,2.64,0x868179)
      piece(0,1.405,0,3.52,2.46,2.44,0xb2b7b4)
      piece(0,.313,0,3.58,.225,2.51,0x284f71)
      piece(0,2.609,.075,3.87,.275,2.815,blue)
      piece(0,2.763,.075,3.93,.055,2.88,trim)
      piece(0,2.488,.075,3.93,.048,2.88,0xbfc6c2)
      for(const side of [-1,1]){
        for(const t of [-1.19,1.19])piece(1.729*side,1.389,t,.119,2.23,.133,blue)
        piece(side*.786,1.551,1.235,1.48,1.736,.041,0xd6d6d1)
        piece(side*.786,.744,1.267,1.57,.085,.153,0x637788)
        if(fine){
          for(let k=0;k<29;k++)piece(side*.786,.803+k*.055,1.259,1.48,.011,.015,0x919899)
          for(let k=0;k<16;k++)piece(1.768*side,1.42,-1.032+k*.138,.025,1.982,.015,0x9ba5ac)
          piece(side*.786,.82,1.272,.248,.038,.037,0x444c53)
        }
      }
      for(const u of [-1.567,0,1.567])piece(u,1.423,1.263,.083,2.1,.09,blue)
      piece(0,2.39,1.284,3.24,.119,.128,trim)
      if(fine){
        for(const side of [-1,1]){
          piece(side*.822,1.45,-1.228,1.568,2.11,.041,0xc6c8c3)
          for(let j=0;j<11;j++)piece(side*(.115+j*.139),1.45,-1.27,.026,2.09,.047,0xb9bbb3)
          for(const h of [.48,2.426])piece(side*1.77,h,0,.081,.078,2.37,blue)
          for(const h of [.66,1.22,1.95])piece(side*1.101,h,-1.305,.144,.073,.057,0x746e68)
        }
        piece(0,1.44,-1.298,.09,2.14,.071,blue)
        piece(0,2.224,1.36,3.46,.051,.244,0x808688)
        piece(0,2.225,1.49,3.52,.063,.045,trim)
      }
    }
    if(cell.i===0){
      const sx=14.59,sz=-171.09,h=world.height(sx,sz)
      const angle=-2.243,dx=Math.sin(angle),dz=Math.cos(angle)
      blocks.push([sx,sz,.074])
      part(sx,h+1.44,sz,.069,2.98,.069,0x898c88,0,0,drum)
      part(sx,h+.2,sz,.116,.47,.116,0xb3afa3,0,0,drum)
      part(sx+dx*.05,h+2.674,sz+dz*.05,1.017,1.017,.029,0x8a908f,angle,0,triangle)
      part(sx+dx*.05,h+2.191,sz+dz*.05,.76,.272,.029,0x8a908f,angle)
      if(typeof document!=='undefined'){
        const notice=new T.InstancedMesh(plate,crossingNotice(),1)
        notice.setMatrixAt(0,new T.Matrix4().compose(
          new T.Vector3(sx+dx*.067,h+2.612,sz+dz*.067),
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle),new T.Vector3(.9,1.134,1)))
        notice.receiveShadow=fine
        group.add(notice)
      }
    }
  }
  for(const [geometry,stamps] of batch){
    const base=geometry===upright||geometry===wire?enamel:steel
    const mesh=new T.InstancedMesh(geometry,fine?base:materialVariant(base,'noShadow'),stamps.length)
    stamps.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
    mesh.castShadow=fine;mesh.receiveShadow=fine
    group.add(mesh)
  }
  return group
}
