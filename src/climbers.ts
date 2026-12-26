import {untilSpring} from './snowCover.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {type Face,hash,type Vertex} from './masonry.ts'

// A single cutout with a branching vein structure gives the azimuth and pitch
// of each individual leaf a readable silhouette near the lower window.
export function leafMaterial(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const c=canvas.getContext('2d')!
  c.moveTo(96,184)
  for(const sign of [1,-1]){
    c.save()
    c.translate(96,0);c.scale(sign,1)
    c.moveTo(0,184)
    c.bezierCurveTo(3,173,43,148,58,123)
    c.lineTo(52,121); c.lineTo(67,108);c.lineTo(61,110)
    c.bezierCurveTo(77,88,78,53,66,40)
    c.bezierCurveTo(48,15,20,18,0,29)
    const tone=c.createLinearGradient(0,0,79,139)
    tone.addColorStop(0,sign===1?'#a7ad82':'#828d76')
    tone.addColorStop(.57,sign===1?'#f9fbd9':'#d3d7bb')
    tone.addColorStop(1,'#adb48f')
    c.fillStyle=tone;c.fill()
    c.strokeStyle='#e1e6be';c.lineWidth=1.65;c.stroke()
    c.clip()
    for(let i=0;i<26;i++){
      const base=16+i*5.77
      c.beginPath();c.moveTo(0,base)
      c.bezierCurveTo(20,base+19,50,base,88,base+38)
      c.strokeStyle=i%4?'#676c5325':'#ffffff92'
      c.lineWidth=i%4?1.84:1.6;c.stroke()
    }
    for(let i=0;i<1000;i++){
      c.fillStyle=i%2?'#ffffff25':'#0000002b'
      c.fillRect(81*hash(i+237),185*hash(811+i),1+hash(354+i)*3,2)
    }
    c.restore()
  }
  c.fillStyle='#f5f4cf';c.fillRect(95,12,2.1,158)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=Math.min(4,device.anisotropy);map.colorSpace=T.SRGBColorSpace
  return untilSpring(new T.MeshLambertMaterial({map,alphaTest:.42,vertexColors:true,side:T.DoubleSide}))
}
export function leaf(f:Face,center:Vertex,w:number,h:number,angle:number,yaw:number,color:number,wind:number){
  const [x,y,z]=center, c=Math.cos(angle),s=Math.sin(angle),a=Math.cos(yaw),b=Math.sin(yaw)
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const dx=(u-.5)*w,dy=(v-.5)*h,d=dx*c+dy*s
    f.vertex(f.batches.leaves,[x+a*d,y+dy*c-dx*s,z+b*d+wind*dy],color,u,v)
  }
  f.batches.leaves.quad()
}
export function leafyArch(f:Face,x:number,y:number){
  // Outer leaves drape over the arch and break up the edge of the inner hedge.
  for(let i=0;i<3360;i++){
    const t=hash(i*53+9),a=hash(i+481)
    // Irregular lobes leave the right springing visible. Their locations
    // follow the July 2015 silhouette rather than the camera direction.
    const dx=(a-.585)*(2.71-.39*t)+Math.sin(t*13)*.082-(i>=1950?.13:0)-.169*t
    const dy=2.79+t*(1.94+.17*Math.cos(dx*2.4))-.06*dx+.073*Math.cos(a*12)-.07*dx*dx*t+.105*Math.sin(a*22+t*4)
    const d=.406+.196*hash(526+i)+Math.sin(dx*10+dy*5)*.067+.05*Math.sin(3.5*dx+dy)
    const colors=[0x406c50,0x50854f,0x324e40,0x7ea65c,0x5d915c,0x214435,0x77a067]
    const h=.103+hash(i+542)*.115
    leaf(f,[x+dx,y+dy,d],h*.97,h,hash(i+66)*2.2-1.1,hash(320+i)*1.8-.95,colors[i%7],hash(i+8)*.76-.69)
  }
}
