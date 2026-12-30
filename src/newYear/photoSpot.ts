import * as T from 'three'
import {Kit} from './kit.ts'
import {figure} from './figures.ts'
import {Bulbs,festive} from './bulbs.ts'
import {atSleigh,photoYaw} from './gifts.ts'
import {garland,rail} from './garland.ts'
import {hostsAt} from './hosts.ts'

export function parcel(k:Kit,x:number,y:number,z:number,w:number,colour:number){
  const gold=0xffcf65
  k.box(w,w*.86,w,colour,x,y+w*.43,z)
  k.box(w*1.04,w*.16,w*1.04,colour,x,y+w*.84,z)
  for(const a of [0,Math.PI/2])k.box(w*.14,w*.94,w*1.06,gold,x,y+w*.47,z,a)
  for(const s of [-1,1])k.put(new T.TorusGeometry(w*.13,w*.035,6,12),gold,x+s*w*.125,y+w,z,0,0,s*.3)
}
export function photoSpot(g:T.Group,h:number,solid:(x:number,z:number,r:number)=>void){
  const kit=new Kit(),lights=new Bulbs(),red=0xa91327,gold=0xf4b940,pine=0x104937
  g.rotation.y=photoYaw
  const block=(x:number,z:number,r:number)=>solid(...atSleigh(x,z),r)
  garland(g,h,kit,lights)
  for(const sign of [-1,1]){
    const x=sign*4.95
    block(x,0,.25)
    const end=sign*3.5
    kit.rod(.038,.038,3.16,pine,x,h+1.58,2.8)
    block(x,2.8,.13)
    kit.box(1.55,.065,.07,gold,sign*4.22,h+3.18,2.8)
    kit.rod(.2,.12,.22,red,end,h+3.28,2.8)
    lights.add(end,h+3.13,2.8,festive.gold,.85)
    for(let j=0;j<4;j++)parcel(kit,sign*(4.4-j*.48),h,.2+j%2*.38,.42,[red,pine,0x1459ae,gold][j])
  }
  const fallback=new Kit()
  figure(fallback,-4.26,h,.88,.23,red,true)
  figure(fallback,-2.96,h,.88,-.14,0x248bdd,false)
  const standins=fallback.mesh('Holiday hosts')
  g.add(standins)
  for(const x of [-4.26,-2.96])block(x,.88,.45)
  // Gilded runners curl up around the red wooden sleigh.
  for(const side of [-1,1]){
    const z=.85+side*.42
    rail(kit,gold,.045,[[3.99,h+.34,z],[3.69,h+.13,z],[3.2,h+.1,z],[1.7,h+.1,z],[1.18,h+.23,z],[.99,h+.53,z],[1.14,h+.78,z],[1.36,h+.66,z],[1.24,h+.55,z]])
    const sidePanel=new T.Shape()
    sidePanel.moveTo(1.5,.43)
    sidePanel.bezierCurveTo(1.6,.8,1.32,.99,1.44,1.18)
    sidePanel.bezierCurveTo(1.96,.61,2.88,.65,3.62,1.54)
    sidePanel.lineTo(3.77,1.49)
    sidePanel.quadraticCurveTo(3.54,1.01,3.65,.43)
    sidePanel.closePath()
    kit.put(new T.ExtrudeGeometry(sidePanel,{depth:.06,bevelThickness:.018,bevelSize:.022,bevelSegments:2}),0x95142a,0,h,z)
    const rim=new T.CubicBezierCurve3(new T.Vector3(1.44,h+1.18,z+.04),new T.Vector3(1.96,h+.61,z+.04),new T.Vector3(2.88,h+.65,z+.04),new T.Vector3(3.62,h+1.54,z+.04))
    kit.put(new T.TubeGeometry(rim,24,.043,9,false),gold,0,0,0)
    for(const p of rim.getPoints(24))lights.add(p.x,p.y,p.z+.05,festive.gold,.11)
    for(const x of [1.84,3.41])kit.rod(.037,.06,.36,gold,x,h+.29,z)
    kit.box(2.12,.042,.1,gold,2.59,h+.47,z+.03)
    for(let i=0;i<12;i++)kit.put(new T.IcosahedronGeometry(.018),gold,1.66+i*.165,h+.569,z+.085)
  }
  kit.box(2,.14,.88,red,2.61,h+.44,.85)
  kit.box(.14,1.2,.9,red,3.55,h+.98,.85,0,0,-.19)
  parcel(kit,3,h+.51,.85,.65,pine)
  parcel(kit,2.27,h+.51,.85,.54,0x185eab)
  for(const x of [1.52,2.53,3.5])block(x,.85,.6)
  const furnishings=kit.mesh('New Year sleigh')
  g.add(furnishings,lights.points('Photo lights'))
  // Soft contact shadows also ground the props with shadow maps disabled.
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#000d');gradient.addColorStop(.4,'#0008');gradient.addColorStop(1,'#0000')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2})
  for(const [x,z,w,d] of [[-4.26,.88,1.51,1.02],[-2.96,.88,1.43,.95],[2.62,.83,4.52,2.13],[-3.5,.14,4,1.2]]){
    const shadow=new T.Mesh(new T.PlaneGeometry(w,d),shade)
    shadow.position.set(x,h+.03,z);shadow.rotation.x=-Math.PI/2
    g.add(shadow)
  }
  let dressed:T.Group|undefined
  return (seconds:number)=>{
    if(!dressed){
      dressed=hostsAt(g,h)
      standins.visible=!dressed
    }
    // Small independent breathing cycles, keeping boots and staff planted.
    for(let i=0;i<dressed.children.length;i++){
      const actor=dressed.children[i]
      const breath=Math.sin(seconds*(i?1.59:1.32)+i*2)
      actor.scale.y=actor.scale.x*(1+.0018*breath)
    }
  }
}
