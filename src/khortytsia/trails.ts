import survey from '../../data/islandPaths.json' with {type:'json'}
import type {Road} from '../types.ts'

const trails=new Set(survey.paths)
export const islandTrail=(r:Road)=>r.type==='path'&&!r.surface&&trails.has(r.id)

// Keep the survey centreline and the clear walking width. Sample the
// shoulder in world metres so the same bends meet across texture pages.
export function paintTrail(g:CanvasRenderingContext2D,r:Road){
  for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],[a,b]=r.p[i]
    const n=Math.ceil(Math.hypot(a-x,b-z)/2.4)
    let u=x,v=z
    for(let j=1;j<=n;j++){
      const t=j/n,p=x+(a-x)*t,q=z+(b-z)*t
      const wear=.5+.26*Math.sin(p*.64+q*.48)+.24*Math.cos(q*1.74-p*.27)
      g.beginPath();g.moveTo(u,v);g.lineTo(p,q)
      g.lineWidth=r.w*(.61+.38*wear);g.strokeStyle='#390020';g.stroke()
      g.lineWidth=r.w*(.31+.36*wear);g.strokeStyle='#210000';g.stroke()
      u=p;v=q
    }
  }
}

// Clip to the strand before drawing the discontinuous drift line. The
// cyan channel difference records dampness independently of asphalt.
export function paintStrand(g:CanvasRenderingContext2D,points:[number,number][],
  x:number,z:number,wet:(a:number,b:number)=>boolean){
  g.save()
  g.clip('evenodd')
  for(let i=0;i<points.length;i++){
    const [a,b]=points[i],[c,d]=points[(i+1)%points.length]
    if(Math.max(a,c)<x-5||Math.max(b,d)<z-5||Math.min(a,c)>x+133||Math.min(b,d)>z+133)continue
    const length=Math.hypot(c-a,d-b),n=Math.ceil(length/.6),angle=Math.atan2(d-b,c-a)
    for(let j=0;j<n;j++){
      const u=a+(c-a)*j/n,v=b+(d-b)*j/n
      if(!wet(u+.48,v)&&!wet(u-.48,v)&&!wet(u,v+.48)&&!wet(u,v-.48))continue
      const band=1.21+.58*Math.sin(u*.84+v*.3)+.33*Math.sin(v*2.3-u)
      g.beginPath();g.ellipse(u,v,1.25,band,angle,0,Math.PI*2)
      g.fillStyle='#00ffd8';g.fill()
      for(let k=1;k<=6;k++){
        const f=Math.sin(u*98.7+k*7.5+v*12.1)
        g.beginPath();g.ellipse(u+f*band*1.3,v+Math.cos(u*24+k)*band*1.24,.08+.08*f,.07,angle+f,0,Math.PI*2)
        g.fillStyle='#00ffc5';g.fill()
      }
    }
  }
  g.restore()
}
