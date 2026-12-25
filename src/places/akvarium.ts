import {akvariumId,pavilionPoint} from './scenery/coastPlan.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation} from '../types.ts'
import type {Place} from './place.ts'

// A flat café with a white metal band, blue film on the windows and a low wall
// of pink posts in front. The panorama shows the road side only.
function draw(b:Batches,building:Building,elevation:Elevation,lod:number){
  const p=building.p,y=Math.max(...p.map(q=>elevation(...q))),low=Math.min(...p.map(q=>elevation(...q)))-.3
  const sides=p.map((q,i)=>new Face(q,p[(i+1)%4],b)),[f,g]=sides,L=f.length,pink=0xc79a86,white=0xe6e7e6,h=3.05
  for(const s of sides){
    s.panel(s.length/2,low,s.length,y+h-low,0,pink)
    s.box(s.length/2,y+h,s.length+.8,1.15,.4,.45,white)
    if(lod<2)for(let x=0;x<s.length;x+=1.25)s.box(x,y+h+.05,.025,1.05,.415,.02,0xc4c7c8)
  }
  f.poly([-.3,y+h+1.13,.3],[L+.3,y+h+1.13,.3],[L+.3,y+h+1.13,-g.length-.3],[-.3,y+h+1.13,-g.length-.3],0x8b8c8b)
  if(lod===2)return
  f.text('Акваріум',L*.36,y+h+.3,.72,.44,0x2b5f9e,true)
  for(let i=0;i<8;i++){
    const x=1.6+i*2.4
    if(i===2){f.box(x,y,1.3,2.6,.05,.08,0xe9eae8);f.pane(x,y+.1,1.1,2.4,.08,4,0x6f7f88);continue}
    f.box(x,y+.65,2.05,2,.05,.06,0xe9eae8);f.pane(x,y+.74,1.9,1.82,.07,3+i%4,0x7f95a0)
    if(i>2){f.box(x,y+.8,1.8,1.7,.085,.02,[0x2a6fb5,0x3f8fc9,0x2f7dbd][i%3]);if(!lod)f.box(x+(i%2?.35:-.35),y+1,.7,.6,.1,.02,i%2?0xe0b23f:0x8fd0e0)}
  }
  const n=8,gap=(L-1)/n
  for(let i=0;i<=n;i++){
    const s=.5+i*gap,[x,z]=pavilionPoint(s,-1.35),at=elevation(x,z),q=new Face(pavilionPoint(s+.25,-1.35),pavilionPoint(s-.25,-1.35),b)
    q.box(.25,at-.2,.5,1.35,.2,.4,pink,true);q.box(.25,at+1.15,.6,.08,.25,.5,0xd9d2c8,true)
    // The gap at the door stays open.
    if(i<n&&i!==n-2){const w=new Face(pavilionPoint(s+gap-.25,-1.35),pavilionPoint(s+.25,-1.35),b);w.box(w.length/2,at-.2,w.length,.75,.08,.16,0x7fa3b8,true)}
  }
}
export const place:Place={name:'akvarium',buildings:[
  [akvariumId,{replace:({b,building,elevation,lod})=>{draw(b,building,elevation,lod);return true}}],
]}
