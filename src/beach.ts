import {waterfront} from './places/shore/fleet.ts'
import * as T from 'three'
import type {World,Cell} from './geography.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {concreteMaps} from './tramStreet.ts'

const pole=new T.CylinderGeometry(.5,.5,1,10)
const panels=new T.ConeGeometry(1,1,8,1,true)
const paint=new T.MeshStandardMaterial({...concreteMaps,normalScale:new T.Vector2(.095,.095),roughness:.73,side:T.DoubleSide,vertexColors:true})
const up=new T.Vector3(0,1,0)
const first=[0xf4cd54,0x4fa1cf,0xf5cf5e,0x55a7ab,0xe79b5b,0x77a26a,0xe5b750,0x4997c2]
const second=[0xb64050,0x985087,0xf04141,0xd5942a,0xdb4940,0x815bb3,0xda4634,0xf1b847]
function canopy(shades:number[]){
  const g=panels.toNonIndexed()
  const colors:number[]=[]
  for(let i=0;i<g.attributes.position.count;i++){
    const tint=new T.Color(shades[Math.floor(i/3)%8])
    colors.push(tint.r*1.56,tint.g*1.54,tint.b*1.53)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
const umbrellas=[canopy(first),canopy(second)]

export function beach(w:World,c:Cell,b:Batch,lod:number){
  waterfront(w,c,b,lod)
  for(const {p:[x,z],kind,angle} of c.beach??[]){
    if(w.near(x,z)!==c)continue
    const at=(a:number,s:number):Point=>[x+a*Math.cos(angle)-s*Math.sin(angle),z+a*Math.sin(angle)+s*Math.cos(angle)]
    const h=w.height(x,z),rot=-angle,choice=Math.abs(Math.floor(x*3.17+z*2.14))
    if(kind==='shade'){
      const color=[0xf0ca46,0x3f89a7,0xb94944,0x5e8982][choice%4]
      const q=new T.Quaternion().setFromAxisAngle(up,rot)
      b.stamp(umbrellas[choice%5===1?1:0],paint,x,h+2.335,z,1.23,.59,1.23,q,0xffffff)
      b.block(x,h+1.24,z,.083,2.62,.083,color,0,pole)
      if(lod<2){
        b.block(x,h+2.65,z,.082,.17,.082,color,0,pole)
        b.block(x,h+1.98,z,.145,.16,.145,color,0,pole)
        b.shadow(x,h,z,1.24,1.24)
        if(lod===0)for(let i=0;i<8;i++){
          const t=angle+i*Math.PI/4
          b.rod(x,h+2.558,z,x+1.20*Math.sin(t),h+2.03,z+1.20*Math.cos(t),.022,0x7d7658)
        }
      }
    }else{
      for(const a of [-1,1]){
        const [u,v]=at(a*.9,-.69)
        b.block(u,h+1.27,v,1.77,1.72,.068,a<0?0x387bbd:0xd7743a,rot)
        const [l,r]=at(a*1.76,0)
        b.block(l,h+1.27,r,.076,1.45+.27,1.38,a<0?0x2e6198:0xbd6237,rot)
        const [m,n]=at(a*1.18,.69)
        b.block(m,h+1.27,n,1.16,1.72,.062,a<0?0x4081bf:0xd57134,rot)
      }
      for(const a of [-1.77,0,1.77])for(const s of [-.71,.71]){
        const [u,v]=at(a,s)
        b.block(u,h+.95,v,.057,2.46,.057,0x425d6d,rot)
      }
      b.block(x,h+1.27,z,.068,1.72,1.37,0x486e94,rot)
      if(lod<2){
        b.shadow(x,h,z,5.5,3.36,rot)
        for(const s of [-.71,.71])b.block(x-s*Math.sin(angle),h+2.14,z+s*Math.cos(angle),3.64,.056,.063,0x405c6f,rot)
        for(const a of [-1.77,1.77]){
          const [u,v]=at(a,0)
          b.block(u,h+2.14,v,.07,.052,1.48,0x4c6d82,rot)
        }
        const [sx,sz]=at(-2.16,.47),level=w.height(sx,sz)
        b.block(sx,level+.345,sz,.47,.69,.47,0x44624b,0,pole)
        b.block(sx,level+.678,sz,.51,.067,.51,0x243f36,0,pole)
        b.block(sx,level+.715,sz,.42,.013,.42,0x26221e,0,pole)
        b.shadow(sx,level,sz,1.14,1.14)
      }
    }
  }
}
