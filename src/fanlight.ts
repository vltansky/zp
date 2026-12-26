import {occupied} from './distantWindows.ts'
import type {Face,Vertex} from './masonry.ts'

// Each selected atlas cell has one central mullion and no horizontal bar.
// Take just its inner left pane to avoid a square frame crossing the curve.
export function fanlight(index:number){
  const cell=occupied.has(index%12)?2:5
  return {u:(cell%4+.1)/4,v:1-((cell>>2)+.89)/4}
}

// Consecutive strips keep the arch in the same reflective glass batch as
// the lower pane. All vertices share one planar projection through the crown.
export function roundPane(f:Face,x:number,y:number,r:number,stem:number,d:number,index:number,steps:number,tint=0xffffff){
  const {u,v}=fanlight(index)
  const glass=f.batches.glass
  const point=(dx:number,h:number)=>{
    f.vertex(glass,[x+dx,y+h,d],tint,u+.0395*(1+dx/r),v+.14*h/(r+stem),.79+.2*h/(r+stem))
  }
  for(let i=0;i<steps;i++){
    const a=Math.PI*i/steps,b=Math.PI*(i+1)/steps
    const l=-r*Math.cos(a),right=-r*Math.cos(b)
    point(l,0);point(right,0)
    point(right,stem+r*Math.sin(b));point(l,stem+r*Math.sin(a))
    glass.quad()
    unlit(f,index,x,y)
  }
}

// Without a code the arch shows the bare atlas picture, a flat blue-grey,
// above a dressed sash. Lit cells keep theirs, so evenings do not change.
function unlit(f:Face,index:number,x:number,y:number){
  const glass=f.batches.glass
  if(!occupied.has(index%12))glass.rooms?.sash(glass.positions.length/3,5,.5,.5,f.x+x*f.u,y,f.z+x*f.v,true)
}

// One unlit slice of a fan whose outline is not a true semicircle.
export function fanSlice(f:Face,centre:Vertex,a:Vertex,b:Vertex,rx:number,ry:number){
  const {u,v}=fanlight(5),glass=f.batches.glass
  for(const p of [centre,a,b,centre])
    f.vertex(glass,p,0xdddde0,u+.0395*(1+(p[0]-centre[0])/rx),v+.14*(p[1]-centre[1])/ry,.85)
  glass.quad()
  unlit(f,5,centre[0],centre[1])
}
