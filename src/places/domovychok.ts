import {domovychok,domovychokId,pavilionPoint} from './scenery/panoramaCorners.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation,Point} from '../types.ts'
import type {Place} from './place.ts'

const render=0xd9d6cf,blue=0x3f86ad,pale=0xb9d3de,brick=0x8a4232

function draw(b:Batches,building:Building,elevation:Elevation,lod:number){
  const ring=building.p,y=Math.max(...ring.map(p=>elevation(...p))),low=Math.min(...ring.map(p=>elevation(...p)))
  const c=ring.reduce(([x,z],p)=>[x+p[0]/ring.length,z+p[1]/ring.length],[0,0] as Point)
  const out=(p:Point,k:number):Point=>{const dx=p[0]-c[0],dz=p[1]-c[1],l=Math.hypot(dx,dz);return [p[0]+dx/l*k,p[1]+dz/l*k]}
  for(const [i,p] of ring.entries()){
    const q=ring[(i+1)%ring.length],f=new Face(p,q,b),L=f.length
    f.panel(L/2,low-.3,L,y+3.55-low+.3,0,render)
    f.box(L/2,low-.3,L+.05,y+.5-low+.3,.14,.16,brick)
    // The canopy slopes out a metre over the wall, striped blue and white.
    const a=out(p,1.05),e=out(q,1.05),g=new Face(a,e,b),n=lod?2:Math.max(3,Math.round(g.length/.32))
    const local=(point:Point):[number,number]=>[(point[0]-g.x)*g.u+(point[1]-g.z)*g.v,-(point[0]-g.x)*g.v+(point[1]-g.z)*g.u]
    const [pa,da]=local(p),[pb,db]=local(q)
    for(let k=0;k<n;k++){
      const s=k/n,t=(k+1)/n
      g.poly([g.length*s,y+3.5,0],[g.length*t,y+3.5,0],[pa+(pb-pa)*t,y+4.1,da+(db-da)*t],[pa+(pb-pa)*s,y+4.1,da+(db-da)*s],k%2?blue:pale)
    }
    g.poly([g.length,y+3.48,0],[0,y+3.48,0],[pa,y+3.5,da],[pb,y+3.5,db],0x8a9aa0,.7)
    f.box(L/2,y+4.08,L+.1,.62,.06,.12,blue)
    // The photographed end is blank. Windows and the door are on the long sides.
    if(L>6){
      f.box(L*.36,y+.62,3.6,2.1,.05,.08,0xe6e8e6)
      for(let k=0;k<3;k++)f.pane(L*.36+(k-1)*1.16,y+.7,1.06,1.94,.07,3+k,0x93a6ad)
      f.box(L*.76,y,1.3,2.5,.06,.1,0xe6e8e6);f.pane(L*.76,y+.08,1.1,2.32,.08,5,0x7f9199)
      f.text('Домовичок',L*.5,y+4.14,.5,.08,0xf4f1e6,true)
    }
    // Flat roof, fanned from the middle.
    f.poly([L,y+4.62,0],[0,y+4.62,0],[(c[0]-f.x)*f.u+(c[1]-f.z)*f.v,y+4.62,-(c[0]-f.x)*f.v+(c[1]-f.z)*f.u],
      [(c[0]-f.x)*f.u+(c[1]-f.z)*f.v,y+4.62,-(c[0]-f.x)*f.v+(c[1]-f.z)*f.u],0x77797a)
  }
  if(lod===2)return
  // The brick terrace at the round end and three six-sided brick flower tubs.
  const {half}=domovychok,t=new Face(pavilionPoint(-half-.5,-1),pavilionPoint(half+.3,-1),b)
  const g=elevation(...pavilionPoint(0,-1))
  t.box(t.length/2,g-.3,t.length,.72,0,1.3,brick,true)
  for(const [i,u] of [-1.3,-.2,1].entries()){
    const [x,z]=pavilionPoint(u,-1.75),h=elevation(x,z)
    for(let k=0;k<6;k++){
      const a=-k*Math.PI/3,e=-(k+1)*Math.PI/3,r=.52
      const f=new Face([x+r*Math.cos(a),z+r*Math.sin(a)],[x+r*Math.cos(e),z+r*Math.sin(e)],b)
      f.panel(f.length/2,h-.1,f.length,.55,0,brick)
      if(!lod)for(let j=0;j<3;j++)f.box(f.length*(j+.5)/3,h+.36,.2,.16+.05*((i+j+k)%3),-.04,.2,
        [0x5b7a3a,0x7b3f8c,0x4f7a36,0xc9577a][(i+j+k)%4],true)
    }
  }
}

export const place:Place={name:'domovychok',buildings:[
  [domovychokId,{replace:({b,building,elevation,lod})=>{draw(b,building,elevation,lod);return true}}],
]}
