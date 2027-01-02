import {MeshStandardMaterial,SphereGeometry} from 'three'
import type {World} from '../../../../geography.ts'
import type {Site} from '../../../../landmarks.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,solidRound,type Scene} from '../../scene.ts'
import {paving,spot,type Plot} from '../parts/paving.ts'
import {statue} from '../parts/statue.ts'

// A bronze in armour in the park by the theatre. It stays nameless and its plaque is blank on purpose.
// It looks along the street that starts at the park, as the shadows in the photograph suggest.
const plot:Plot={x:28281.44,z:-22750.5,u:-.929,v:-.371}
const along=Math.atan2(-plot.v,plot.u)
const rough=new MeshStandardMaterial({roughness:.9}),glow=new SphereGeometry(.5,12,8)
const granite=0x978a83,pale=0xaaa098,step=0x8e8f8c,bronze=0x4e4a3c,black=0x1f2021,kerb=0xc2beb2,bed=0x6f7a45,globe=0xf4f2ea
const lamps=[[-7.6,-5.6],[7.6,-5.6],[-7.6,7.6],[7.6,7.6]] as const

function corner(s:Site,x:number,z:number){
  const a=Math.sign(x),b=Math.sign(z),cx=x-a*2.1,cz=z-b*1.5
  s.put(cx,.06,cz,5,.3,3.9,bed)
  for(const k of [-1,1]){s.put(cx,.08,cz+k*1.95,5.2,.36,.2,kerb);s.put(cx+k*2.5,.08,cz,.2,.36,3.9,kerb)}
  const posts=[[cx-a*2.1,z],[x,z],[x,cz-b*1.5]] as const
  for(const [i,[px,pz]] of posts.entries()){
    if(i!==1){s.bar(px,.1,pz,px,.85,pz,.42,black);s.put(px,.88,pz,.5,.1,.5,black);s.put(px,.98,pz,.3,.2,.3,black,glow)}
    if(!i)continue
    const [qx,qz]=posts[i-1],at=(t:number)=>[qx+(px-qx)*t,.78-1.5*t*(1-t),qz+(pz-qz)*t] as const
    for(let k=0;k<5;k++)s.bar(...at(k/5),...at((k+1)/5),.05,black)
  }
  s.bar(x,.1,z,x,.55,z,.75,black);s.bar(x,.5,z,x,1.3,z,.42,black);s.bar(x,1.2,z,x,4.5,z,.17,black)
  s.put(x,4.55,z,.3,.2,.3,black)
  for(const k of [-1,1]){
    s.bar(x,4.35,z,x+k*.75,4.5,z,.07,black);s.bar(x,4.35,z,x,4.5,z+k*.75,.07,black)
    s.put(x+k*.75,4.78,z,.46,.46,.46,globe,glow);s.put(x,4.78,z+k*.75,.46,.46,.46,globe,glow)
  }
}

export const scene:Scene={
  name:'kherson-park-figure',points:[[plot.x,plot.z] as Point],margin:16,
  solids:[solidBox('scene/park-figure',[plot.x,plot.z],7.4,7.4,plot.u,plot.v),...lamps.flatMap(([x,z],i)=>solidRound(`scene/park-figure/lamp-${i}`,[...spot(plot,x,z)],.4))],
  draw(w:World,s:Site,out){
    paving(w,out,plot,[-15,15,-15,15],1,(x,d)=>Math.hypot(x,d)>15?undefined:(Math.round(x)+Math.round(d))%2?0x74726f:0x7d7a77)
    s.at(plot.x,w.ground(plot.x,plot.z),plot.z,along)
    s.coating=rough
    for(const [x,z] of lamps)corner(s,x,z)
    for(let i=0;i<4;i++)s.put(0,-.02+i*.2,0,7.4-i*.8,.4,7.4-i*.8,step)
    s.put(0,1.1,0,2.9,.7,2.9,pale)
    s.put(0,1.52,0,2.6,.2,2.6,pale)
    s.put(0,3,0,2.1,2.9,2.1,granite)
    for(const [y,size] of [[4.5,2.35],[4.65,2.6],[4.78,2.45]])s.put(0,y,0,size,.16,size,pale)
    s.put(0,3.05,1.07,1.55,1.95,.06,bronze)
    s.put(0,3.05,1.1,1.35,1.75,.04,0x5a5546)
    s.put(0,4.93,0,1.5,.16,1.4,bronze)
    statue(s,[0,5,0],{h:4,tint:bronze,dress:'armour'})
  }
}
