import type {World} from './geography.ts'

export type MiniView={world:World;x:number;z:number;width:number;height:number;k:number;ratio:number}
export type LayerBounds={x:number;z:number;across:number;down:number}

// How far the player moves, in metres, before the streets are drawn again.
export const layerMargin=48

// Streets, houses and water of the minimap, kept between HUD updates.
// The picture is wider than the minimap, so most updates only copy it.
// Everything that moves is drawn above it by the atlas.
export class MiniLayer{
  private readonly canvas:HTMLCanvasElement
  private readonly paint:(g:CanvasRenderingContext2D,view:MiniView,area:LayerBounds)=>void
  private held?:MiniView
  constructor(canvas:HTMLCanvasElement,paint:MiniLayer['paint']){
    this.canvas=canvas;this.paint=paint
  }
  // World cells never change after loading. A resized minimap, another screen
  // density or a new world must drop the kept picture.
  private fits(v:MiniView){
    const h=this.held
    return !!h&&h.world===v.world&&h.width===v.width&&h.height===v.height&&h.ratio===v.ratio&&
      Math.abs(h.x-v.x)<=layerMargin&&Math.abs(h.z-v.z)<=layerMargin
  }
  draw(g:CanvasRenderingContext2D,v:MiniView){
    const {canvas}=this,scale=v.k*v.ratio
    if(!this.fits(v)){
      const wide=Math.ceil(v.width*v.ratio+2*layerMargin*scale)+2,high=Math.ceil(v.height*v.ratio+2*layerMargin*scale)+2
      if(canvas.width!==wide)canvas.width=wide
      if(canvas.height!==high)canvas.height=high
      const layer=canvas.getContext('2d',{alpha:false})!
      layer.setTransform(scale,0,0,scale,wide/2-v.x*scale,high/2-v.z*scale)
      this.paint(layer,v,{x:v.x,z:v.z,across:wide/2/scale,down:high/2/scale})
      this.held={...v}
    }
    const {x,z}=this.held!
    // Whole pixels keep thin streets sharp while the picture slides.
    g.drawImage(canvas,Math.round((x-v.x)*scale+(v.width*v.ratio-canvas.width)/2),
      Math.round((z-v.z)*scale+(v.height*v.ratio-canvas.height)/2))
  }
}
