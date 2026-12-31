// Minimap text. Setting a canvas font makes the browser resolve styles again,
// so repeated labels are drawn once and copied. A sprite belongs to one screen
// density; a new density starts the cache over.
export interface MapLabel{image:HTMLCanvasElement;left:number;top:number;w:number;h:number}
export interface LabelStyle{font:string;size:number;fill:string;stroke?:string}
const pad=3
export class MapLabels{
  private readonly held=new Map<string,MapLabel>()
  private readonly widths=new Map<string,number>()
  private ratio=0
  private readonly create:()=>HTMLCanvasElement
  constructor(create=()=>document.createElement('canvas')){this.create=create}
  // Most names are rejected for lack of room, so measuring makes no sprite.
  width(g:CanvasRenderingContext2D,text:string,font:string){
    const id=font+'|'+text
    let width=this.widths.get(id)
    if(width===undefined){
      g.save();g.font=font;width=g.measureText(text).width;g.restore()
      this.widths.set(id,width)
    }
    return width
  }
  get(text:string,style:LabelStyle,ratio:number){
    if(ratio!==this.ratio){this.held.clear();this.ratio=ratio}
    const id=`${style.font}|${style.fill}|${style.stroke??''}|${text}`
    let label=this.held.get(id)
    if(label)return label
    // Languages and discoveries change slowly. The cap only guards a leak.
    if(this.held.size>=256)this.held.clear()
    const image=this.create(),g=image.getContext('2d')!
    g.font=style.font
    // The baseline sits one font size below the padding; descenders fit in half of it.
    const w=Math.ceil(g.measureText(text).width)+2*pad,h=Math.ceil(style.size*1.5)+2*pad
    // Resizing the canvas resets its state, so the font is set again.
    image.width=Math.ceil(w*ratio);image.height=Math.ceil(h*ratio)
    g.scale(ratio,ratio)
    g.font=style.font;g.textAlign='center';g.lineJoin='round';g.lineCap='round'
    if(style.stroke){g.lineWidth=3;g.strokeStyle=style.stroke;g.strokeText(text,w/2,pad+style.size)}
    g.fillStyle=style.fill;g.fillText(text,w/2,pad+style.size)
    label={image,left:-w/2,top:-pad-style.size,w:image.width/ratio,h:image.height/ratio}
    this.held.set(id,label)
    return label
  }
  // Same anchor as centred fillText: the middle of the baseline.
  draw(g:CanvasRenderingContext2D,text:string,x:number,y:number,style:LabelStyle,ratio:number){
    const {image,left,top,w,h}=this.get(text,style,ratio)
    g.drawImage(image,x+left,y+top,w,h)
  }
}
