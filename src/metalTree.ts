import * as T from 'three'
import type {Site} from './landmarks.ts'

const chime=new T.CylinderGeometry(.35,.5,1,7)
const iron=0x54443a
const brass=0xb59052

// Nine metres is the reported height. The repeated branch pattern estimates
// the silhouette only. The number of pendants does not count individuals.
export function metalTree(s:Site){
  const pipe=new T.CylinderGeometry(.5,.5,1,7)
  for(let i=0;i<13;i++){
    const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a)
    const r=.46+.44*(i%3)/2
    const x=r*dx,z=r*dz,h=8.96-i*.34
    const reach=1.59+.26*i
    s.put(x,.08,z,.46,.19,.46,iron)
    s.bar(x,0,z,x,h-.17,z,.136,iron,pipe)
    s.put(x,h-.1,z,.088,.2,.088,brass)
    for(const side of [-1,1]){
      const u=Math.cos(a+side*.37),v=Math.sin(a+side*.37)
      let px=x,pz=z,y=h-1.3+side*.3
      for(let j=0;j<4;j++){
        const d=reach/4,nx=px+u*d,nz=pz+v*d
        const rise=j===1?.36:.09
        s.bar(px,y,pz,nx,y+rise,nz,.085-j*.009,iron,pipe)
        for(let k=1;k<=3;k++){
          const l=.14+.26*((i*13+j*3+k)%7)/6
          const bx=px+u*d*k/3,bz=pz+v*d*k/3,by=y+rise*k/3
          s.put(bx,by-l/2,bz,.012,l,.012,iron)
          s.put(bx,by-l-.07,bz,.07,.17,.07,(i+j)%3?brass:0xc9c1ad,chime)
        }
        px=nx;pz=nz;y+=rise
      }
    }
  }
}

// The source shows stacked frames. Keep neutral silhouettes instead of
// fabricating faces, personal names or a casualty count.
export function memoryFrames(s:Site){
  const face=new T.SphereGeometry(.5,8,5)
  for(let i=-2;i<=2;i++){
    const x=i*.54
    s.put(x,1.12,0,.067,2.39,.076,iron)
    for(let j=0;j<4;j++){
      const y=.54+j*.5
      s.put(x,y,0,.51,.49,.19,(i+j)%3?0x286da2:0xd9a522)
      for(const side of [-1,1]){
        s.put(x,y,side*.1,.28,.39,.013,0xe9e3d7)
        s.put(x,y+.032,side*.11,.24,.28,.012,0x81919a)
        s.put(x,y+.077,side*.117,.106,.133,.03,0x444547,face)
        s.put(x,y-.044,side*.117,.217,.124,.03,0x444547,face)
      }
    }
  }
}
