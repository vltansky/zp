import {markDoor} from '../../../doorways.ts'
import {Face,type Vertex} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {tangent,turned} from '../../../turnedForms.ts'

// Dnipro circus from street photos around 2010: a scalloped canopy, a dark
// hollow cone with pale ribs and a pleated white peak.
const white=0xe6e6e2,grey=0xbfc2c4,cone=0x5b5f66,dark=0x2e3236,step=0x9c9a94,gilt=0xc79a3a,red=0xa8322c,blue=0x2f5f9a
const petals=12

type Ring=readonly [r:(t:number)=>number,y:(t:number)=>number]

/** A skin between rings whose radius and height vary with the place t in a petal. */
function pleated(f:Face,rings:readonly Ring[],seg:number,col:(k:number,i:number)=>number,both=false){
  const at=([r,y]:Ring,i:number):Vertex=>{
    const a=2*Math.PI*i/(petals*seg),t=(i%seg)/seg
    return [r(t)*Math.cos(a),y(t),r(t)*Math.sin(a)]
  }
  for(let k=0;k+1<rings.length;k++)for(let i=0;i<petals*seg;i++){
    const q=[at(rings[k],i+1),at(rings[k],i),at(rings[k+1],i),at(rings[k+1],i+1)],c=col(k,i)
    f.poly(q[0],q[1],q[2],q[3],c,1-.1*(i%2))
    if(both)f.poly(q[1],q[0],q[3],q[2],c,.78)
  }
}
const flat=(v:number)=>()=>v
/** 1 where two petals meet, 0 in the middle of one. */
const point=(t:number)=>Math.abs(2*t-1)

export const place:Place={name:'dnipro-circus',buildings:[[81132961,{replace({b,building:{p},elevation,lod}){
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2
  const f=new Face([x,z],[x+1,z],b),axis=[0,0] as const
  const grades=p.map(q=>elevation(...q)),y=Math.max(...grades)+.9,low=Math.min(...grades)-1
  const round=lod===2?24:72,seg=lod===2?2:lod===1?4:8
  for(let i=0;i<3;i++)turned(f,axis,[[35.6-i*.8,i?y-.9+(i-1)*.3:low],[35.6-i*.8,y-.9+i*.3],[30,y-.9+i*.3]],round,step)
  turned(f,axis,[[32,y-.4],[32,y+3.9]],round,dark)
  turned(f,axis,[[31.6,y+3.9],[33.2,y+3.9]],round,grey)
  turned(f,axis,[[33.2,y+3.9],[33.2,y+7.9]],round,white)
  turned(f,axis,[[33.2,y+7.9],[31.4,y+7.9]],round,grey)
  turned(f,axis,[[31.2,y+7.8],[31.2,y+10.6]],round,dark)
  const count=lod===2?0:petals*6
  for(let i=0;i<count;i++){
    const a=2*Math.PI*(i+.5)/count,g=tangent(f,axis,32.05,a)
    for(const s of [-.72,.72])g.pane(s,y+.1,1.36,3.5,.05,(i*5)%12,0xc2cccf)
    g.box(1.42,y-.1,.14,4,.14,.14,white)
    if(lod===0&&i%6===1)markDoor(g,'door',0,y-.3,{name:'Цирк'})
    const h=tangent(f,axis,33.2,a)
    h.panel(0,y+5.5,1.7,.75,.04,dark)
    for(const s of [-1.28,1.28])h.box(s,y+4.3,.16,3,.28,.3,white,true)
  }
  // The eave: each petal sags in the middle and turns up where it meets the next.
  const out=(t:number)=>34.2+2*point(t)**2,rim=(t:number)=>y+10.1+1.5*point(t)**3
  pleated(f,[[flat(31.2),flat(y+10.2)],[out,t=>rim(t)-.5]],seg,()=>grey,true)
  pleated(f,[[out,t=>rim(t)-.5],[t=>out(t)+.1,t=>rim(t)+1.3],[flat(30.4),flat(y+13)]],seg,()=>0xd6d8d8)
  const hollow=(u:number)=>9.6+20.8*(1-u)**1.55,rise=(u:number)=>y+12.9+9.6*u,steps=lod===2?3:8
  turned(f,axis,Array.from({length:steps+1},(_,k)=>[hollow(k/steps),rise(k/steps)] as const),round,cone)
  // Paired pale ribs run up the cone.
  for(let i=0;i<petals*2;i++){
    const a=2*Math.PI*(i+.5)/(petals*2)
    for(const s of lod===2?[0]:[-1,1])for(let k=0;k<steps;k++){
      const q=(u:number,side:number):Vertex=>{
        const r=hollow(u)+.14,c=a+s*(.022+.02*(1-u)),w=side*(lod===2?.3:.16)
        return [r*Math.cos(c)-w*Math.sin(c),rise(u)+.14,r*Math.sin(c)+w*Math.cos(c)]
      }
      f.poly(q(k/steps,1),q(k/steps,-1),q((k+1)/steps,-1),q((k+1)/steps,1),white)
    }
  }
  const pleat=(r:number,depth:number)=>(t:number)=>r+depth*(point(t)-.5)
  const peak=(tip:number)=>(t:number)=>y+29.6+tip*point(t)
  pleated(f,[[pleat(10.1,.3),flat(y+22.1)],[pleat(8.7,.7),flat(y+24.6)],[pleat(7.7,1),flat(y+27.5)],[pleat(7.4,1.2),peak(1.9)]],lod===2?2:4,()=>white,true)
  turned(f,axis,[[7.4,y+28.9],[0,y+29.3]],24,grey)
  if(lod<2)for(let i=0;i<petals;i++){
    const g=tangent(f,axis,8.35,2*Math.PI*(i+.5)/petals),c=y+26.3
    for(let k=0;k<8;k++){
      const at=(j:number):Vertex=>[.42*Math.cos(j*Math.PI/4),c+.42*Math.sin(j*Math.PI/4),.1]
      g.poly([0,c,.1],at(k),at(k+1),[0,c,.1],dark)
    }
  }
  // Diamond signs on poles; the animal figures inside them stay plain.
  for(const [i,[px,pz,h]] of ([[-4.4,2,4.4],[0,3.4,6.6],[4.4,1.6,5.6],[-1.7,-3,3.8],[2,-3.2,4.6]] as const).entries()){
    f.box(px,y+28.6,.16,h,pz,.16,gilt,true)
    if(lod===2)continue
    const c=y+28.6+h,r=1.15,ring=(q:number):Vertex[]=>[[px,c-q,pz],[px+q,c,pz],[px,c+q,pz],[px-q,c,pz]]
    const outer=ring(r),inner=ring(r*.74),tint=i%2?blue:red
    for(let k=0;k<4;k++){
      const m=(k+1)%4
      f.poly(outer[k],outer[m],inner[m],inner[k],tint);f.poly(outer[m],outer[k],inner[k],inner[m],tint)
    }
    turned(f,[px,pz],[[0,c-.5],[.35,c-.1],[.22,c+.35],[0,c+.55]],6,i===1?gilt:dark)
  }
  return true
}}]]}
