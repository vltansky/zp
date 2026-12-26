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
      g.lineWidth=r.w*(.74+.46*wear);g.strokeStyle='#390020';g.stroke()
      g.lineWidth=r.w*(.39+.42*wear);g.strokeStyle='#210000';g.stroke()
      u=p;v=q
    }
  }
}
