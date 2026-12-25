import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation} from '../types.ts'
import type {Place} from './place.ts'

// The café at Патріотична 2-Г on the August 2016 panorama, issue #104: white
// walls, a dark red metal roof and pale yellow parasols along the street side.
// Openings and the sign are estimates, the wall behind the parasols is hidden.
const cafeId=312042970
function draw(b:Batches,building:Building,elevation:Elevation,lod:number){
  // Faces look outwards only along this winding.
  const turn=building.p.reduce((s,[x,z],i,q)=>{const [u,v]=q[(i+1)%q.length];return s+x*v-z*u},0)
  const p=turn>0?[...building.p].reverse():building.p,y=Math.max(...p.map(q=>elevation(...q))),low=Math.min(...p.map(q=>elevation(...q)))-.3
  const sides=p.map((q,i)=>new Face(q,p[(i+1)%p.length],b)),white=0xe8e6df,roof=0x7d2a31,h=3.5,rise=2.6
  const front=sides.findIndex(f=>-f.v>.6&&f.u>.4),f=sides[front<0?0:front],D=sides[((front<0?0:front)+1)%4].length,L=f.length
  for(const s of sides){
    s.panel(s.length/2,low,s.length,y+h-low,0,white)
    s.box(s.length/2,low,s.length+.06,y+.45-low,.05,.06,0x8b8580)
  }
  const n=((front<0?0:front)+1)%4
  for(const g of [sides[n],sides[(n+2)%4]])g.poly([0,y+h,0],[D,y+h,0],[D/2,y+h+rise,0],[D/2,y+h+rise,0],white)
  f.poly([-.4,y+h-.15,.5],[L+.4,y+h-.15,.5],[L+.4,y+h+rise+.05,-D/2],[-.4,y+h+rise+.05,-D/2],roof)
  f.poly([L+.4,y+h-.15,-D-.5],[-.4,y+h-.15,-D-.5],[-.4,y+h+rise+.05,-D/2],[L+.4,y+h+rise+.05,-D/2],roof,.85)
  if(lod===2)return
  f.box(L*.5,y,1.5,2.4,.06,.08,0x5a3a2a)
  for(const x of [.16,.33,.67,.84]){f.box(x*L,y+.85,1.7,1.6,.05,.06,0x6b4632);f.pane(x*L,y+.93,1.54,1.44,.08,4,0x8fa0a8)}
  f.box(L*.5,y+2.65,3.6,.6,.09,.06,0x7d2a31);f.text('КАФЕ',L*.5,y+2.74,.42,.13,0xf3e6b8,true)
  // Three square parasols over the summer tables.
  for(const x of [.2,.5,.8]){
    const c=x*L,d=2.7,r=1.5,g=elevation(f.x+f.u*c-f.v*d,f.z+f.v*c+f.u*d)
    f.box(c,g,.05,2.5,d+.025,.05,0xd9d6cc,true)
    const ring=[[-r,r],[r,r],[r,-r],[-r,-r]]
    for(const [i,[u,e]] of ring.entries()){
      const [s,t]=ring[(i+1)%4]
      f.poly([c+u,g+2.2,d+e],[c+s,g+2.2,d+t],[c,g+2.75,d],[c,g+2.75,d],0xe9dc9a)
      f.poly([c+s,g+2.2,d+t],[c+u,g+2.2,d+e],[c,g+2.74,d],[c,g+2.74,d],0xc9bd84,.8)
    }
    if(!lod){f.box(c,g+.68,.8,.05,d+.4,.8,0xeeeeea,true);f.box(c,g,.08,.68,d+.04,.08,0xd2d2cd,true)}
  }
}
export const place:Place={name:'patriotychnaCafe',buildings:[
  [cafeId,{replace:({b,building,elevation,lod})=>{draw(b,building,elevation,lod);return true}}],
]}
