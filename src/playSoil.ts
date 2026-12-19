import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'
import {random,distance,type World} from './geography.ts'

// A short desire line to a nearby courtyard lane. Cover cells only extend
// 9 m past a plot, so leave room for the soft edge and the tile gutter.
export function playApproach(w:World,r:MapDetail){
  if(!r.estimated||r.play?.[0]?.kind==='rope')return
  const [a,b,c]=r.p,x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
  const {edge,d,q}=w.street(x,z)
  if(!edge||!['service','footway','path','living_street'].includes(edge.r.type))return
  const reach=d-edge.r.w/2
  const inner=Math.min(distance(a,b),distance(b,c))/2
  if(reach<inner||reach>inner+6)return
  const dx=(q[0]-x)/d,dz=(q[1]-z)/d
  for(const bend of [0,1.44,-1.44,2.54,-2.54]){
    const path:Point[]=[]
    for(let i=0;i<=24;i++){
      const t=i/24,u=(reach+.14)*t,v=bend*Math.sin(t*Math.PI*.67)
      const px=x+dx*u-dz*v,pz=z+dz*u+dx*v
      if(w.wall(px,pz,.46)||w.wet(px,pz))break
      path.push([px,pz])
    }
    if(path.length===25)return path
  }
}

function track(g:CanvasRenderingContext2D,path:Point[]){
  g.save()
  g.lineCap='round'
  g.lineJoin='round'
  g.beginPath()
  g.moveTo(...path[0])
  for(const p of path.slice(1))g.lineTo(...p)
  for(const [width,alpha] of [[1.68,.1],[1.29,.17],[.94,.25],[.64,.28],[.31,.17]]){
    g.strokeStyle='#140000'
    g.globalAlpha=alpha
    g.lineWidth=width
    g.stroke()
  }
  g.restore()
}

// Paint the same worn paths on either side of the texture gutter.
// Keep the area between items grassed where only a point was surveyed.
export function playSoil(g:CanvasRenderingContext2D,plot:MapDetail,w:World){
  if(!plot.play)return
  const access=playApproach(w,plot)
  if(access)track(g,access)
  g.beginPath()
  g.moveTo(...plot.p[0])
  for(const p of plot.p.slice(1))g.lineTo(...p)
  g.closePath()
  g.save()
  g.clip()
  if(plot.estimated&&plot.play[0]?.kind!=='rope'){
    const [a,b,c]=plot.p
    const width=Math.hypot(b[0]-a[0],b[1]-a[1]),depth=Math.hypot(c[0]-b[0],c[1]-b[1])
    g.save()
    g.translate((a[0]+c[0])/2,(a[1]+c[1])/2)
    g.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]))
    g.scale(width*.55,depth*.57)
    const edge=g.createRadialGradient(0,0,0,0,0,1)
    edge.addColorStop(0,'#090000f9')
    edge.addColorStop(.65,'#240000e7')
    edge.addColorStop(1,'#35000000')
    g.fillStyle=edge
    g.fillRect(-1,-1,2,2)
    g.restore()
  }
  const sand=plot.surface==='sand'
  for(const p of plot.play){
    if(p.kind==='rope'||p.kind==='tyres')continue
    const rnd=random(Math.floor(p.x*391+p.z*153))
    g.save()
    g.translate(p.x,p.z)
    g.rotate(p.angle)
    const r=p.kind==='roundabout'
    g.scale(r?2.01:p.length*.61+.72,r?2.01:p.width*.72+(p.kind==='swing'?1.75:.68))
    const gradient=g.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,'#050000')
    gradient.addColorStop(.58,'#100000f0')
    gradient.addColorStop(1,'#27000000')
    g.fillStyle=gradient
    g.fillRect(-1,-1,2,2)
    for(let i=0;i<18;i++){
      const t=rnd()*Math.PI*2,u=.52+rnd()*.41
      g.fillStyle=sand||i%4?'#09000062':'#88000038'
      g.beginPath()
      g.ellipse(Math.cos(t)*u,Math.sin(t)*u,.055+rnd()*.16,.06+rnd()*.133,t+.45,0,2*Math.PI)
      g.fill()
    }
    g.restore()
  }
  g.restore()
}
