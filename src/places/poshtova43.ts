import {Face,type Vertex} from '../masonry.ts'
import {profiles} from '../profiles.ts'
import type {Place} from './place.ts'

// August 2016, docs/places/poshtova-43.md. The cornice is level even
// where the ground drops toward the yard. Heights and bay spacing estimated.
const [,height,cream]=profiles.get(129559733)!
const trim=0xf6e4c2,roof=0x983e35,iron=0x423738

function arch(f:Face,x:number,y:number,r:number){
  const point=(i:number,radius:number):Vertex=>[x+radius*Math.cos(i*Math.PI/12),y+radius*Math.sin(i*Math.PI/12),.13]
  for(let i=0;i<12;i++){
    f.poly([x,y,.13],point(i,r),point(i+1,r),[x,y,.13],iron)
    f.poly(point(i,r),point(i,r+.18),point(i+1,r+.18),point(i+1,r),trim)
  }
  f.panel(x,y-2.25,2*r,2.25,.13,iron)
  for(const side of [-1,1])f.box(x+side*(r+.09),y-2.25,.18,2.25,.16,.18,trim)
  f.box(x,y-2.25,.07,2.25,.16,.04,0x715643)
}

function dormer(f:Face,x:number,y:number){
  const a:Vertex=[x-.98,y,-1],b:Vertex=[x+.98,y,-1],c:Vertex=[x,y+1.28,-1],d:Vertex=[x,y+1.28,-4.55]
  f.poly(a,b,c,c,iron)
  f.poly(a,c,d,d,roof)
  f.poly(c,b,d,d,roof)
  for(const i of [-1,0,1])f.panel(x+i*.32,y+.13,.23,i?.42:.79,-.99,0x969797)
}

export const place:Place={name:'poshtova-43',buildings:[[129559733,{
  replace:({building,b,elevation,lod})=>{
    const p=building.p
    if(p.length!==4)return false
    const grade=p.map(q=>elevation(...q)),y=Math.max(...grade),base=Math.min(...grade)-.4
    const eave=y+4.12,ridge=y+height
    const sides=p.map((a,i)=>new Face(a,p[(i+3)%4],b))
    for(const [i,f] of sides.entries()){
      const w=f.length
      f.panel(w/2,base,w,eave-base,0,cream,b.stucco)
      f.panel(w/2,base,w,y+.48-base,.02,0x6b6060,b.basement)
      f.box(w/2,eave-.2,w,.2,.23,.25,trim)
      if(i===1||i===3){
        f.poly([0,eave,0],[w,eave,0],[w/2,ridge,0],[w/2,ridge,0],cream)
        if(i===3&&lod<2)arch(f,w/2,y+2.2,1.22)
        continue
      }
      // Each roof plane ends on the same two gable midpoints.
      const peak=(j:number):Vertex=>{
        const a=p[j],q=p[(j+3)%4],dx=(a[0]+q[0])/2-f.x,dz=(a[1]+q[1])/2-f.z
        return [dx*f.u+dz*f.v,ridge,dz*f.u-dx*f.v]
      }
      const left=peak((i+1)%4),right=peak((i+3)%4)
      f.poly([0,eave,0],[w,eave,0],right,left,roof)
      if(!lod){
        // The standing seams run down the pitch, not parallel to the street.
        const seams=Math.round(w/.57)
        for(let j=1;j<seams;j++){
          const x=w*j/seams,u=left[0]+(right[0]-left[0])*j/seams,d=left[2]+(right[2]-left[2])*j/seams
          f.poly([x,eave+.02,0],[x+.04,eave+.02,0],[u+.04,ridge+.02,d],[u,ridge+.02,d],0x793028)
        }
      }
      if(i!==2)continue
      for(const t of [.24,.5,.76])dormer(f,t*w,eave+.35)
      if(lod===2)continue
      arch(f,w/2,y+2.25,1.45)
      for(const side of [-1,1])for(let j=0;j<7;j++){
        const x=w/2+side*(3.12+j*2.62)
        f.panel(x,y+.74,1.43,2.39,.045,iron)
        f.pane(x,y+.84,1.23,2.16,.06,4+j%3,0x968a7b)
        if(lod===0){
          f.box(x,y+.64,1.68,.13,.18,.17,trim)
          f.box(x,y+3.13,1.74,.16,.2,.22,trim)
          f.poly([x-.88,y+3.29,.17],[x+.88,y+3.29,.17],[x,y+3.58,.17],[x,y+3.58,.17],trim)
          f.box(x,y+.84,.065,2.16,.08,.035,iron)
          f.box(x,y+2.38,1.3,.075,.08,.035,iron)
          for(const s of [-1,1])f.box(x+s*.81,y+.72,.15,2.41,.11,.13,trim)
        }
      }
    }
    return true
  }
}]]}
