export type CityView={x:number;z:number;k:number;width:number;height:number;ratio:number;look:string}
export type CityArea={left:number;top:number;right:number;bottom:number}
type Kept={p:readonly (readonly [number,number])[]}

// Screen pixels drawn beyond each edge, so that a drag mostly slides the picture.
const margin=160
// A zoom stretches the kept picture and draws it sharp once the wheel rests.
const rest=110

// The ground of the city map: tens of thousands of houses and streets. Drawing
// them for every move of the mouse made the map stutter, so the picture is kept
// and only slid or stretched. Everything that changes is drawn above it.
export class CityLayer{
  private canvas=document.createElement('canvas')
  private held?:CityView
  private timer=0
  private boxes=new WeakMap<object,Float32Array>()
  /** How many times the ground was drawn anew. */
  painted=0
  private paint:(g:CanvasRenderingContext2D,view:CityView,area:CityArea)=>void
  private again:()=>void
  constructor(paint:CityLayer['paint'],again:()=>void){this.paint=paint;this.again=again}

  /** Gives the memory back while the map is closed. */
  drop(){
    clearTimeout(this.timer)
    this.timer=0
    this.held=undefined
    this.canvas.width=this.canvas.height=0
  }

  /** Those of a fixed list that reach into the area. */
  within<T extends Kept>(list:readonly T[],{left,top,right,bottom}:CityArea):T[]{
    let boxes=this.boxes.get(list)
    if(!boxes||boxes.length!==list.length*4){
      boxes=new Float32Array(list.length*4)
      for(let i=0;i<list.length;i++){
        let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
        for(const [x,z] of list[i].p){if(x<l)l=x;if(x>r)r=x;if(z<t)t=z;if(z>b)b=z}
        boxes.set([l,t,r,b],i*4)
      }
      this.boxes.set(list,boxes)
    }
    const found:T[]=[]
    for(let i=0,j=0;i<list.length;i++,j+=4)
      if(boxes[j]<=right&&boxes[j+2]>=left&&boxes[j+1]<=bottom&&boxes[j+3]>=top)found.push(list[i])
    return found
  }

  /** Draws in canvas pixels, with no transform set. */
  draw(g:CanvasRenderingContext2D,v:CityView){
    const h=this.held,same=!!h&&h.look===v.look&&h.width===v.width&&h.height===v.height&&h.ratio===v.ratio
    const slides=same&&h.k===v.k&&Math.abs(h.x-v.x)*v.k<=margin&&Math.abs(h.z-v.z)*v.k<=margin
    clearTimeout(this.timer)
    this.timer=0
    // A zoom in progress. A first look, or another kind of map, has nothing to stretch.
    if(same&&h.k!==v.k)this.timer=window.setTimeout(()=>{this.held=undefined;this.again()},rest)
    else if(!slides)this.repaint(v)
    const {canvas}=this,{x,z,k}=this.held!,grow=v.k/k,scale=v.k*v.ratio
    const wide=canvas.width*grow,high=canvas.height*grow
    const left=(x-v.x)*scale+(v.width*v.ratio-wide)/2,top=(z-v.z)*scale+(v.height*v.ratio-high)/2
    // Whole pixels keep thin streets sharp while the picture slides.
    if(grow===1)g.drawImage(canvas,Math.round(left),Math.round(top))
    else g.drawImage(canvas,left,top,wide,high)
  }

  private repaint(v:CityView){
    const {canvas}=this,scale=v.k*v.ratio
    const wide=Math.ceil((v.width+2*margin)*v.ratio),high=Math.ceil((v.height+2*margin)*v.ratio)
    if(canvas.width!==wide)canvas.width=wide
    if(canvas.height!==high)canvas.height=high
    const g=canvas.getContext('2d',{alpha:false})!
    g.setTransform(1,0,0,1,0,0)
    g.fillStyle='#222d2b';g.fillRect(0,0,wide,high)
    g.setTransform(scale,0,0,scale,wide/2-v.x*scale,high/2-v.z*scale)
    const across=wide/2/scale,down=high/2/scale
    this.paint(g,v,{left:v.x-across,top:v.z-down,right:v.x+across,bottom:v.z+down})
    this.held={...v}
    this.painted++
  }
}
