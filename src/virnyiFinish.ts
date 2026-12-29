import type {Face} from './masonry.ts'
import {bar,boothEdge,cellar,hall,passage,stoolOffset} from './virnyiPlan.ts'

// Bake pools of light into the existing vertex colours when the tile is
// built. No extra lights or passes, and no edits to the OVAL façade.
export function cellarLight(f:Face,base:number){
  const {plain,timber,brick,basement,sign}=f.batches
  const buffers=[plain,timber,brick,basement,sign]
  const offsets=buffers.map(b=>b.positions.length)
  return ()=>{
    for(const [k,b] of buffers.entries()){
      const {positions:p,colors:c}=b
      for(let i=offsets[k];i<p.length;i+=3){
        const x=p[i]-f.x,z=p[i+2]-f.z,h=p[i+1]-base
        const s=x*f.u+z*f.v,d=x*f.v-z*f.u,across=Math.abs(d-bar.d)
        const overhead=Math.min(1,h*.95)
        const aisle=Math.max(0,1-Math.abs(across-2.27)*.65)
        const counter=Math.max(0,1-Math.abs(s-bar.x)/2.8)*Math.max(0,1-across*.64)
        const warm=aisle*(.45+overhead*.64)+Math.max(0,1-Math.abs(s-passage.start-.15))*Math.max(0,1-across)
        const cool=counter*Math.max(0,1-Math.abs(h-1.1))
        const lamp=b===sign?1.85:1
        const ambient=(.64+.4*overhead)*lamp
        c[i]*=ambient+.79*warm+.28*cool
        c[i+1]*=ambient+.48*warm+.71*cool
        c[i+2]*=ambient+.18*warm+1.18*cool
      }
    }
  }
}

// The black diamond inlays sit at the intersections of cream octagonal
// tiles. Shade the corners under stools, against the bar and along the rails.
export function tileFloor(f:Face,y:number){
  const cols=19,rows=10
  const w=(cellar.right-hall)/cols,t=(bar.d-boothEdge+.04)*2/rows
  const h=y+.006,buf=f.batches.plain
  const corner=(x:number,d:number,col:number)=>{
    const offset=Math.abs(d-bar.d),u=Math.abs(x-bar.x)
    const edge=Math.min(1,(bar.d-boothEdge-offset+.08)*2)
    const stool=Math.max(0,1-1.75*Math.abs(offset-stoolOffset))
    const seat=u<bar.width/2+.12?stool:0
    const wall=x>=passage.start&&x<passage.end?Math.max(0,1-Math.abs(offset-passage.r)*2):0
    const shade=.59+.63*edge-.65*seat-.38*wall
    f.vertex(buf,[x,h,-d],col,0,0,shade)
  }
  const front=bar.d-rows*t/2,back=front+rows*t
  f.poly([hall,h-.002,-front],[cellar.right,h-.002,-front],
    [cellar.right,h-.002,-back],[hall,h-.002,-back],0x573721)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=hall+i*w,d=bar.d+(j-rows/2)*t
    const col=[0xecca90,0xffdfa1,0xe7c894,0xf6d69b][(i*7+j*5+i*j)%4]
    corner(x+.004,d+.004,col);corner(x+w-.004,d+.004,col)
    corner(x+w-.004,d+t-.004,col);corner(x+.004,d+t-.004,col)
    buf.quad()
    if(i&&j)f.poly([x-.079,h+.003,-d],[x,h+.003,.079-d],[x+.079,h+.003,-d],[x,h+.003,-d-.079],0x332823)
  }
}
