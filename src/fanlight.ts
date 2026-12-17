import {occupied} from './distantWindows.ts'
import type {Face} from './masonry.ts'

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
  }
}
