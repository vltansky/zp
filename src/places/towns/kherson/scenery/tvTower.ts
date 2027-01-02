import {CylinderGeometry,MeshStandardMaterial} from 'three'
import type {World} from '../../../../geography.ts'
import type {Site} from '../../../../landmarks.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,type Scene} from '../../scene.ts'

// The television tower, 200 m. Its map node is missing from the town data, so the place comes from
// its published coordinates, fitted to the other landmarks. The width is read from a photograph.
const at:Point=[29274,-23445],top=194
const red=0xc2483d,white=0xe9e9e6,zinc=0xa9adb0,concrete=0x9c9a93
const angle=new CylinderGeometry(.5,.5,1,4,1,true).rotateY(Math.PI/4),drum=new CylinderGeometry(.5,.5,1,12).rotateX(Math.PI/2)
const steel=new MeshStandardMaterial({roughness:.7,metalness:.1}),base=new MeshStandardMaterial({roughness:.95})

/** Half of the side at a height. */
const profile=[[0,8.6],[16,6.9],[46,4.4],[128,2.3],[128.1,1.5],[top,1.1]] as const
function half(y:number){
  const i=Math.max(1,profile.findIndex(([h])=>h>=y)),[a,p]=profile[i-1],[b,q]=profile[i]
  return p+(q-p)*(y-a)/(b-a)
}
const paint=(y:number)=>y<7?red:y<47?white:y<77?red:y<95?white:y<150?red:y<top-3?white:red

function lattice(s:Site){
  const corner=(i:number,y:number)=>{const h=half(y),k=i%4;return [k===0||k===3?-h:h,y,k<2?-h:h] as const}
  for(let y=.8;y<top-.5;){
    const step=Math.min(Math.max(2.9,half(y)*1.25),top-y),next=y<128&&y+step>126?128:y+step
    const c=paint(y+.1),leg=y<46?.55:y<128?.42:.3,web=y<46?.26:y<128?.22:.16
    for(let i=0;i<4;i++){
      const a=corner(i,y<128?y:Math.max(y,128.1)),b=corner(i,next),d=corner(i+1,a[1]),e=corner(i+1,next)
      s.bar(...a,...b,leg,c,angle)
      s.bar(...b,...e,web,c,angle)
      s.bar(...a,...e,web,c,angle);s.bar(...d,...b,web,c,angle)
    }
    y=next
  }
}

function platform(s:Site,y:number,over:number){
  const h=half(y)+over,c=paint(y)
  s.put(0,y,0,2*h,.18,2*h,zinc)
  for(const r of [.55,1.1])for(const k of [-1,1]){
    s.bar(-h,y+r,k*h,h,y+r,k*h,.1,c,angle);s.bar(k*h,y+r,-h,k*h,y+r,h,.1,c,angle)
  }
}

export const scene:Scene={
  name:'kherson-tv-tower',points:[at],margin:60,
  solids:[-1,1].flatMap(i=>[-1,1].map(k=>solidBox(`scene/tv-tower/${i}/${k}`,[at[0]+i*8.6,at[1]+k*8.6],2.4,2.4))),
  draw(w:World,s:Site){
    const y=Math.min(...[-1,1].flatMap(i=>[-1,1].map(k=>w.ground(at[0]+i*8.6,at[1]+k*8.6))))
    s.at(at[0],y,at[1])
    s.coating=base
    for(const i of [-1,1])for(const k of [-1,1])s.put(i*8.6,.1,k*8.6,2.4,1.6,2.4,concrete)
    s.coating=steel
    lattice(s)
    for(const [h,o] of [[46,1.1],[77,.9],[95,1],[112,1.3],[128,1.1],[150,.6],[top-3,.8]])platform(s,h,o)
    // Two dishes and a few panel aerials. Their exact number is not known.
    for(const k of [-1,1]){
      s.put(k*6.4,49,3.2,2.9,2.9,.9,white,drum)
      s.bar(k*4.2,49,3.2,k*6.4,49,3.2,.25,zinc,angle)
    }
    for(const h of [88,106,118,122])for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const q=half(h)+1
      s.put(x*q,h,z*q,x?.25:.9,2.6,x?.9:.25,h<95?white:zinc)
      s.bar(x*half(h),h,z*half(h),x*q,h,z*q,.14,zinc,angle)
    }
    s.bar(0,top,0,0,200,0,.35,red,angle)
  }
}
