import type {Face,Vertex} from '../../../../masonry.ts'

// Small coat of arms as broad strokes on a 6 by 10 grid, right half only.
const strokes:readonly {w:number;at:readonly (readonly [number,number])[]}[]=[
  {w:.72,at:[[2.95,9.6],[2.95,2.6]]},
  {w:.62,at:[[2.95,9.6],[2.25,7.9],[1.95,6.2],[1.6,5],[.9,4.2],[.5,3.2],[0,2.5]]},
  {w:.62,at:[[3.3,2.6],[0,2.6]]},
  {w:.58,at:[[1.95,2.6],[1.7,1.55],[1,.95],[0,.1]]},
  {w:.5,at:[[.5,4.3],[1,3.3],[1,2.4],[.55,1.5],[0,.7]]},
]

/** The trident standing on y, h tall, as one flat figure. */
export function trident(f:Face,x:number,y:number,h:number,d:number,col:number){
  const k=h/10
  f.poly([x,y+4*k,d],[x+.52*k,y+5*k,d],[x+.42*k,y+8.3*k,d],[x,y+10*k,d],col)
  f.poly([x,y+10*k,d],[x-.42*k,y+8.3*k,d],[x-.52*k,y+5*k,d],[x,y+4*k,d],col)
  for(const s of [-1,1])for(const {w,at} of strokes)for(let i=0;i+1<at.length;i++){
    const [[ax,ay],[bx,by]]=[at[i],at[i+1]],l=Math.hypot(bx-ax,by-ay),e=w*.25
    const ux=(bx-ax)/l,uy=(by-ay)/l
    const p=(px:number,py:number,q:number):Vertex=>[x+s*k*(px-uy*q),y+k*(py+ux*q),d]
    const c=[p(ax-ux*e,ay-uy*e,-w/2),p(bx+ux*e,by+uy*e,-w/2),p(bx+ux*e,by+uy*e,w/2),p(ax-ux*e,ay-uy*e,w/2)]
    if(s>0)f.poly(c[0],c[1],c[2],c[3],col)
    else f.poly(c[1],c[0],c[3],c[2],col)
  }
}
